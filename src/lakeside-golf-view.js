import * as THREE from 'three';
import { golfSwing } from './lakeside-course-life.js';
import { h } from './business/kit.js';
import { golfClubs,golfClubFor,golfHeight,golfSurface,golfStrokeLimit,golfWorldPoint,lakesideBounds,lakesideHoles,simulateGolfShot } from './lakeside-golf-rules.js';
import './lakeside-golf.css';

const ballColors=['#fff9ea','#ffcc47','#e6a9fd','#7ce9f8'];
const radians=Math.PI/180;
function ballPoint(hole,x,z,y=golfHeight(hole,x,z)){
  const [wx,wz]=golfWorldPoint(hole,x,z);
  return new THREE.Vector3(wx,y+.047,wz);
}

export function createLakesideGolfView(scene,player,goTo,leave,golfer){
  const holeLabel=h('strong'),phase=h('span',{role:'status'});
  const overview=h('button',{type:'button','aria-pressed':'false',onclick:()=>{
    aerial=!aerial;
    overview.textContent=aerial?'Back to player':'Course view';
    overview.setAttribute('aria-pressed',String(aerial));
  }},'Course view');
  const next=h('button',{type:'button',onclick:()=>{
    const hole=lakesideHoles[view.hole],ball=view.positions[seat];
    const [x,z]=golfWorldPoint(hole,ball[0]-1.25,ball[1]+.50);
    goTo(x,z,golfHeight(hole,ball[0]-1.25,ball[1]+.50),Math.atan2(hole.direction,0));
    if(aerial)overview.click();
  }},'Go to ball');
  const club=h('select',Object.entries(golfClubs).map(([id,info])=>h('option',{value:id},info.name)));
  const aim=h('input',{type:'range',min:-180,max:180,step:1,value:0});
  const power=h('input',{type:'range',min:1,max:100,value:80});
  const aimLabel=h('output'),powerLabel=h('output'),scorecard=h('ul');
  const liveAim=()=>{aimLabel.textContent=aim.value+'°';powerLabel.textContent=power.value+'%';};
  aim.oninput=power.oninput=liveAim;
  const swing=h('button.lakeside-swing',{type:'button',onclick:()=>{
    aerial&&overview.click();
    if(windup||swing.disabled)return;
    const shot={kind:'swing',club:club.value,angle:Number(aim.value),power:Number(power.value)};
    const hole=lakesideHoles[view.hole],ball=view.positions[seat];
    const [wx,wz]=golfWorldPoint(hole,...ball),angle=shot.angle*radians;
    const dx=Math.cos(angle)*hole.direction,dz=Math.sin(angle);
    if(!goTo(wx-dz*.68,wz+dx*.68,golfHeight(hole,...ball),Math.atan2(dz,dx)))return;
    const start=performance.now(),duration=reduced.matches?80:shot.club==='putter'?420:740;
    windup={start,duration,putt:shot.club==='putter',key,sent:false};
    timer=setTimeout(()=>{
      if(windup?.key!==key||locked||view.turn!==seat){windup=null;return;}
      windup.sent=true;move(shot);
    },duration);
  }},'Swing');
  const element=h('section.lakeside-golf',{'aria-label':'Lakeside Golf controls'},
    h('div.lakeside-top',h('div.lakeside-hole',holeLabel,phase),
      h('div.lakeside-actions',overview,h('button',{type:'button',onclick:leave},'Leave round'))),
    h('div.lakeside-panel',
      h('div.lakeside-controls',h('label','Club',club),h('label',h('span','Aim ',aimLabel),aim),h('label',h('span','Power ',powerLabel),power)),
      h('div.lakeside-actions',next,swing,h('details.lakeside-card',h('summary','Scorecard'),scorecard))));
  document.body.append(element);
  document.body.dataset.lakesideRound='true';

  const group=new THREE.Group();scene.add(group);
  const geometry=new THREE.SphereGeometry(.046,18,12);
  const balls=ballColors.map(color=>{
    const ball=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,roughness:.31,emissive:color,emissiveIntensity:.18}));
    group.add(ball);return ball;
  });
  const direction=new THREE.Vector3(1,0,0);
  const guide=new THREE.ArrowHelper(direction,new THREE.Vector3(),7,0xffe2a6,1,.55);
  group.add(guide);
  const target=new THREE.Vector3(), position=new THREE.Vector3(), up=new THREE.Vector3(0,1,0);
  const rig={position,target,up,fov:58,far:310};
  let view,seat,move,replay,aerial=false,locked,playerNames,key,lastRevision,statusText='';
  let windup,timer,clubRig,wearer;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');

  function update(state,options){
    view=state;({seat,move,locked,names:playerNames}=options);
    const hole=lakesideHoles[state.hole], ball=state.positions[state.turn];
    const nextKey=state.hole+':'+state.turn+':'+state.revision;
    if(key!==nextKey){
      key=nextKey;
      const [dx,dz]=[hole.cup[0]-ball[0],hole.cup[1]-ball[1]];
      const distance=Math.hypot(dx,dz);
      aim.value=Math.round(Math.atan2(dz,dx)/radians);
      club.value=golfClubFor(distance);
      const {carry,roll}=golfClubs[club.value];
      power.value=String(Math.max(3,Math.min(100,Math.round(distance/(carry+roll)*100))));
      holeLabel.textContent=hole.name+' · Hole '+(state.hole+1)+' of '+lakesideHoles.length+' · Par '+hole.par;
      scorecard.replaceChildren(...state.cards.map((card,i)=>h('li',h('b',i===seat?'You':playerNames[i]),h('span',
        (card.length?card.join(' · ')+' | ':'')+state.score[i]+' total'))));
    }
    if(state.last&&lastRevision!==state.revision&&options.animate&&!reduced.matches){
      const courseHole=lakesideHoles[state.last.hole];
      const result=simulateGolfShot(courseHole,state.last.start,state.last,true);
      replay={...state.last,holeInfo:courseHole,frames:result.frames,started:performance.now()};
    }
    lastRevision=state.revision;
    club.onchange=()=>{swing.textContent=club.value==='putter'?'Putt':'Swing';};
    club.onchange();
    liveAim();
    frame();
  }

  function frame(){
    if(!view)return null;
    const hole=lakesideHoles[view.hole], activeBall=view.positions[view.turn];
    const now=performance.now(), elapsed=replay?(now-replay.started)/replay.duration:1;
    const inFlight=elapsed<1;
    const ownBall=ballPoint(hole,...view.positions[seat]);
    const distance=Math.hypot(ownBall.x-player.x,ownBall.z-player.z);
    const ready=seat===view.turn&&view.winner===null&&!locked&&!inFlight;
    const canSwing=ready&&distance<=3.1;
    for(const control of [club,aim,power]) control.disabled=!ready;
    swing.disabled=!canSwing||Boolean(windup);
    next.disabled=!ready||Boolean(windup);
    const remaining=Math.round(Math.hypot(hole.cup[0]-activeBall[0],hole.cup[1]-activeBall[1]));
    const penalty=view.last?.penalty?(view.last.surface==='water'?'Water':'Out of bounds')+' · +1 stroke. ':'';
    const status=windup&&!windup.sent?'Addressing the ball':inFlight||locked?'Shot in flight':
      ready?(distance>3.1?'Your ball is '+Math.round(distance)+' m away':golfSurface(hole,...activeBall)+' · '+remaining+' m to pin')+' · '+view.strokes[seat]+'/'+golfStrokeLimit+' strokes':
      (playerNames[view.turn]??'Another golfer')+' is up';
    const message=(inFlight||locked?'':penalty)+status;
    if(message!==statusText){phase.textContent=statusText=message;}
    for(const [index,ball] of balls.entries()){
      const sameHole=!inFlight||replay.hole===view.hole;
      ball.visible=sameHole?index<view.positions.length&&(!view.done[index]||inFlight&&index===replay.seat):index===replay.seat;
      if(ball.visible&&sameHole)ball.position.copy(ballPoint(hole,...view.positions[index]));
    }
    const angle=Number(aim.value)*radians;
    guide.visible=canSwing&&!aerial;
    guide.position.copy(ownBall).y+=.17;
    guide.setDirection(direction.set(Math.cos(angle)*hole.direction,0,Math.sin(angle)));
    guide.setLength(4+Number(power.value)*.06,.68,.38);
    if(inFlight){
      const frames=replay.frames,time=elapsed*frames.at(-1)[3];
      let i=replay.frameIndex??0;
      while(i+1<frames.length&&frames[i+1][3]<time)i++;
      replay.frameIndex=i;
      const a=frames[i],b=frames[i+1]??a,f=(time-a[3])/(b[3]-a[3]||1);
      const sample=[0,1,2].map(j=>a[j]+(b[j]-a[j])*f);
      const ball=balls[replay.seat];
      ball.position.copy(ballPoint(replay.holeInfo,sample[0],sample[2],sample[1]));
    }
    if(aerial){
      const {left,right,front,back}=lakesideBounds;
      const x=(left+right)/2,z=(front+back)/2;
      const margin=Math.max(105,110*innerHeight/innerWidth);
      position.set(x,margin,z+28);target.set(x,0,z);
      rig.far=Math.max(310,margin+150);
      return rig;
    }
    if(!inFlight)return null;
    const ball=balls[replay.seat];
    const heading=replay.angle*radians;
    const dx=Math.cos(heading)*replay.holeInfo.direction,dz=Math.sin(heading);
    position.copy(ball.position).add(new THREE.Vector3(-dx*9,5.6,-dz*9));
    target.copy(ball.position).add(new THREE.Vector3(dx*8,.25,dz*8));
    rig.far=310;
    return rig;
  }

  function pose(){
    const avatar=golfer?.();
    if(!avatar||!windup){clubRig?.dispose();clubRig=null;return;}
    if(avatar!==wearer||!clubRig){clubRig?.dispose();clubRig=golfSwing(avatar);wearer=avatar;}
    const t=(performance.now()-windup.start)/windup.duration;
    if(t>1.55){windup=null;clubRig.dispose();clubRig=null;return;}
    const amplitude=windup.putt?.43:1.90;
    const angle=t<.7?amplitude*Math.sin(t/.7*Math.PI/2):
      t<1?amplitude*Math.cos((t-.7)/.3*Math.PI/2):-amplitude*Math.sin(Math.min(1,(t-1)/.45)*Math.PI/2);
    clubRig.pose(angle);
  }

  function dispose(){
    clearTimeout(timer);windup=null;clubRig?.dispose();
    element.remove();delete document.body.dataset.lakesideRound;
    group.removeFromParent();geometry.dispose();
    for(const ball of balls)ball.material.dispose();
    guide.line.material.dispose();guide.cone.material.dispose();
  }
  return {update,frame,pose,dispose};
}
