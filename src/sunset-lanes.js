import RAPIER from '@dimforge/rapier3d-compat';

export const delivery=2.55;
export const rack=1023, deck=18.29;
export const pinSpots=Array.from({length:4},(_,row)=>Array.from({length:row+1},(_,i)=>
  [(i-row/2)*.3048,-deck-row*.264])).flat();
const count=mask=>mask.toString(2).replaceAll('0','').length;
export const bowling=seats=>({cards:Array.from({length:seats},()=>Array.from({length:10},()=>[])),mask:rack,frame:0});

export function totalScore(card){
  const rolls=card.flat();
  let score=0,i=0;
  for(const [index,frame] of card.entries()){
    if(!frame.length)break;
    const size=index===9?frame.length:frame[0]===10||frame[0]+frame[1]===10?3:2;
    if(i+size>rolls.length)break;
    for(let n=0;n<size;n++)score+=rolls[i+n];
    i+=frame.length;
  }
  return score;
}

// Also used when the current bowler leaves and the next seat shifts up.
export function nextBowler(s){
  s.mask=rack;
  if(s.turn<s.cards.length)return;
  s.turn=0;
  if(s.frame<9){s.frame++;return;}
  const best=Math.max(...s.score);
  s.winner=s.score.indexOf(best)===s.score.lastIndexOf(best)?s.score.indexOf(best):-1;
}

export function scoreRoll(s,standing){
  const {turn,frame,cards}=s,rolls=cards[turn][frame];
  const knocked=count(s.mask)-count(standing);
  rolls.push(knocked);
  const secondBall=rolls.length===2&&rolls[0]<10||rolls.length===3&&rolls[0]===10&&rolls[1]<10;
  const strike=knocked===10&&!secondBall, spare=!standing&&!strike;
  s.mask=standing||rack;
  s.score[turn]=totalScore(cards[turn]);
  const done=frame===9?rolls.length===3||(rolls.length===2&&rolls[0]+rolls[1]<10):strike||rolls.length===2;
  if(done){
    s.turn++;
    nextBowler(s);
  }
  return strike?'Strike!':spare?'Spare!':knocked===0?'No pins':knocked+' down';
}

// The approach is analytic. Only simulate rigid bodies near the pin deck.
// The browser replays from the release parameters, never sending pin counts.
export const lineX=({aim,hook},t)=>(aim*t-4*hook*t*(1-t))/100;
export function simulateRoll(shot,replay=false){
  const speed=5+shot.power*.055,approach=(deck-.45)/speed;
  let gutter=0;
  for(let i=1;i<=100;i++)if(Math.abs(lineX(shot,i/100))>.53){gutter=i/100;break;}
  const frames=[];
  if(gutter)return {standing:shot.mask,gutter,approach,frames,duration:Math.round((approach+.8)*1000)};
  const world=new RAPIER.World({x:0,y:-9.81,z:0});
  try{
    world.timestep=1/90;
    const box=(x,y,z,w,h,d)=>world.createCollider(RAPIER.ColliderDesc.cuboid(w,h,d).setTranslation(x,y,z).setFriction(.42));
    box(0,-.1,-deck,.535,.1,2);
    for(const x of [-.8,.8])box(x,.15,-deck,.04,.35,1.5);
    const t=1-.45/deck;
    const ball=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(lineX(shot,t),.109,-deck+.45)
      .setLinvel((shot.aim+4*shot.hook)*speed/100/deck,0,-speed).setAngvel({x:-speed/.108,y:0,z:0}).setCcdEnabled(true));
    world.createCollider(RAPIER.ColliderDesc.ball(.108).setMass(6.5).setRestitution(.41),ball);
    const pins=pinSpots.map(([x,z],i)=>{
      if(!(shot.mask&(1<<i)))return null;
      const body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x,.001,z).setAngularDamping(.38).setLinearDamping(.17));
      for(const [shape,y,mass] of [[RAPIER.ColliderDesc.cylinder(.022,.04),.022,.18],
        [RAPIER.ColliderDesc.capsule(.033,.061),.111,.97],[RAPIER.ColliderDesc.capsule(.058,.029),.24,.21],
        [RAPIER.ColliderDesc.ball(.044),.335,.19]]){
        world.createCollider(shape.setMass(mass).setTranslation(0,y,0).setFriction(.45).setRestitution(.46),body);
      }
      return body;
    });
    for(let i=0;i<153;i++){
      if(replay&&i%3===0)frames.push([ball,...pins].map(p=>p&&[p.translation(),p.rotation()]));
      world.step();
    }
    const standing=pins.reduce((mask,p,i)=>{
      if(!p)return mask;
      const q=p.rotation(),pos=p.translation();
      return q.x*q.x+q.z*q.z<.055&&Math.abs(pos.x)<.535&&pos.z>-deck-1.25&&pos.y>-.04?mask|(1<<i):mask;
    },0);
    return {standing,approach,frames,duration:Math.round((approach+1.95)*1000)};
  }finally{world.free();}
}

export function bowl(s,seat,{kind,aim,hook,power}){
  if(kind!=='bowl'||s.turn!==seat||![aim,hook,power].every(Number.isInteger)||
    Math.abs(aim)>70||Math.abs(hook)>40||power<1||power>100)return false;
  const shot={seat,frame:s.frame,aim,hook,power,mask:s.mask};
  const {standing,duration,gutter}=simulateRoll(shot);
  const label=scoreRoll(s,standing);
  s.last={...shot,label:gutter?'Gutter':label,duration:duration+delivery*1000};
  return true;
}
export function bowlingBot(s,random,level){
  const xs=pinSpots.filter((_,i)=>s.mask&(1<<i)).map(p=>p[0]);
  const x=s.mask===rack?.055:xs.reduce((a,b)=>a+b,0)/xs.length;
  const aim=Math.round(100*x+(random()-.5)*({easy:73,medium:39,advanced:16}[level]??39));
  return {kind:'bowl',aim:Math.max(-56,Math.min(56,aim)),power:Math.round(54+random()*40),hook:Math.round(random()*18)};
}
