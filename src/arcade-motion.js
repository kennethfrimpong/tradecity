// World distances in metres. Small fixed steps keep contacts independent of display refresh.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const approach=(x,to,d)=>x+clamp(to-x,-d,d);
export const dartNumbers=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
export function dartBed(x,y){
  const r=Math.hypot(x,y)*256/.81;
  const n=dartNumbers[(Math.round(Math.atan2(-x,y)*10/Math.PI)+20)%20];
  const double=r<8||r>=194&&r<=205;
  return {double,value:r<8?50:r<18?25:r>205?0:n*(double?2:r>=120&&r<=131?3:1)};
}
export function visitResult(start,left,bed,number){
  const next=left-bed.value,bust=next<0||next===1||next===0&&!bed.double;
  return {left:bust?start:next,bust,end:bust||number===3||next===0};
}
export const hoopPath=power=>({vz:1.75+power*1.14,vy:3.42+power*2.2});
function contact(p,x,y,z,r,restitution,vx=0,vz=0){
  const dx=p.x-x,dy=p.y-y,dz=p.z-z,dist=Math.hypot(dx,dy,dz);
  if(dist>=r||dist===0)return false;
  const n=dx/dist,m=dy/dist,k=dz/dist;
  p.x+=n*(r-dist);p.y+=m*(r-dist);p.z+=k*(r-dist);
  const closing=(vx-p.vx)*n-p.vy*m+(vz-p.vz)*k;
  if(closing<=0)return false;
  const impulse=(1+restitution)*closing;
  p.vx+=n*impulse;p.vy+=m*impulse;p.vz+=k*impulse;
  return true;
}
// Move the visual rim and the contact frame together. The first two shots are stationary.
export function basketAt(turn,time){
  const stage=clamp(turn-1,0,3);
  const phase=time*(1.14+.37*stage),extent=.135*stage;
  return {x:extent*Math.sin(phase),vx:extent*(1.14+.37*stage)*Math.cos(phase)};
}
export function hoopStep(p,dt,{x=0,vx=0}={}){
  const old=p.y;
  p.vy-=dt*9.81;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
  let hit=false;
  if(p.z>1.11&&p.vz>0&&p.y>1.4){p.z=1.11;p.vz*=-.66;p.vy*=.91;hit=true;}
  if(Math.abs(p.x)>.754){p.x=Math.sign(p.x)*.754;p.vx*=-.7;hit=true;}
  const angle=Math.atan2(p.z-.98,p.x-x);
  if(contact(p,x+.245*Math.cos(angle),1.99,.98+.245*Math.sin(angle),.139,.62,vx))hit=true;
  if(old>1.99&&p.y<=1.99&&Math.hypot(p.x-x,p.z-.98)<.13){p.made=true;p.vz*=.27;p.vx*=.27;}
  if(p.y<1.16){p.y=1.16;p.vy*=-.55;p.vz-=.5;hit=true;}
  return hit;
}
export function arcadeMotion(kind,sound=()=>{},versus=false){
  const hockey=kind==='hockey',football=kind==='football',tennis=kind==='tennis';
  const table=hockey||football||tennis,darts=kind==='darts',basket=kind==='hoops';
  const p={x:0,y:1,z:0,vx:0,vy:0,vz:0};
  const pads=[-1,1].map(side=>({side,x:0,z:side*1.12,y:1.08}));
  const rods=[1,2,3,5,5,3,2,1].map((count,i)=>({
    z:(i-3.5)*.331,cpu:[2,4,6,7].includes(i),x:0,kick:0,angle:0,
    feet:Array.from({length:count},(_,j)=>(j-(count-1)*.5)*(count===5?.28:count===3?.43:.6))
  }));
  const s={rim:basketAt(0,0),p,pads,rods,score:0,cpu:0,turn:0,left:101,visit:1,marks:[],power:0,clock:0,delay:0,
    strike:0,wind:0,done:false,won:false,feedback:'',remaining:0,shot:false,fire,step};
  const guest={side:0,depth:0,strike:0};s.guest=guest;
  let exchanges=0,bounce=0,receiver=-1,spin=0,shotAge=0,start=101,sub=0,idle=0,pinned=0;
  function say(text,good){s.feedback=text;s.remaining=.9;sound(good?'point':'miss');}
  function finish(won){s.done=true;s.won=won;}
  function serve(){
    p.topspin=0;exchanges=0;s.delay=tennis?.9:.8;receiver=s.turn%2?1:-1;bounce=0;spin=0;idle=0;pinned=0;
    Object.assign(p,{x:0,y:tennis?1.32:hockey?.913:.939,z:tennis?-receiver*1.08:0,
      vx:(tennis?.32:.63)*Math.sin(3+s.turn*1.8),vy:tennis?2.12:0,vz:receiver*(tennis?2.71:1.62)});
  }
  if(table)serve();
  function point(won,reason){
    if(won)s.score++;else s.cpu++;
    s.turn++;say(reason,won);
    if(Math.max(s.score,s.cpu)>=5)finish(won);else serve();
  }
  const nearest=cpu=>rods.reduce((a,r)=>r.cpu===cpu&&(!a||Math.abs(r.z-p.z)<Math.abs(a.z-p.z))?r:a,null);
  function fire(power=.55,flick=0,opponent=false){
    if(s.done||s.shot||s.delay>0)return;
    if(table){
      if(opponent&&versus){
        if(guest.strike>0)return;
        guest.strike=.39;
        if(football)nearest(true).kick=.24;
        return;
      }
      if(s.strike>0)return;
      s.strike=.39;
      if(football)nearest(false).kick=.24;
      return;
    }
    if(kind==='beat'){
      const pts=Math.abs(p.x)<.077?10:Math.abs(p.x)<.19?3:0;
      s.score+=pts;s.delay=.42;say(pts?'+'+pts:'Off beat',pts);
      if(++s.turn>=5)finish(s.score>=30);return;
    }
    s.shot=true;shotAge=0;sound('launch');
    if(basket)Object.assign(p,hoopPath(power),{made:false,vx:flick*.39});
    else{
      const t=.32,x=p.x,y=p.y;
      if(darts&&sub===0)s.marks=[];
      Object.assign(p,{x:0,y:1.18,z:-1,vx:x/t+flick*.21,vy:(y-1.18)/t+4.905*t,vz:(1.78)/t});
    }
  }
  function target(dt){
    p.vx+=s.wind*dt;p.vy-=9.81*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
    if(shotAge<(.32)-1e-6)return;
    s.shot=false;s.delay=.88;s.turn++;
{
      const bed=dartBed(p.x,p.y-1.65);
      const result=visitResult(start,s.left,bed,++sub);
      s.left=result.left;s.marks.push({x:p.x,y:p.y});
      say(result.bust?'Bust':s.left===0?'Checkout':String(bed.value),!result.bust&&bed.value);
      if(result.end){
        if(!s.left||s.visit===4)finish(!s.left);
        else {s.visit++;sub=0;start=s.left;}
      }
    }
  }
  function rally(dt,side,depth){
    const [me,bot]=pads;
    // The player chooses a lane. Footwork covers the final half-step and
    // lifts the paddle to bounce height. Drive extends the interception window.
    for(const pad of pads){
      const local=pad===me,control=local?s:guest;
      const manual=local||versus,tilt=local?depth:guest.depth;
      const input=local?side:-guest.side;
      const incoming=receiver===pad.side&&pad.side*p.z>-.16;
      const lead=clamp((1.19-pad.side*p.z)/Math.abs(p.vz),0,.25);
      const intercept=clamp(p.x+p.vx*lead,-.81,.81);
      const reach=control.strike>.04?.29:.19;
      const assist=incoming?clamp(intercept-input*.84,-reach,reach):0;
      const target=manual?input*.84+assist:intercept+.074*Math.sin(4*s.clock);
      pad.x=approach(pad.x,clamp(target,-.86,.86),dt*(manual?4.4:1.43));
      pad.z=pad.side*(1.22-tilt*.06);
      pad.y=approach(pad.y,incoming&&bounce?clamp(p.y,1,1.53):1.13,dt*3.8);
    }
    p.vx+=spin*dt;p.vy-=dt*(9.81+(p.topspin||0));p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;
    if(Math.abs(p.z)<.025&&p.y<1.085)return point(receiver<0,'Net');
    if(p.y<=.911&&p.vy<0&&Math.abs(p.x)<.77&&Math.abs(p.z)<1.36){
      if(Math.sign(p.z)!==receiver)return point(receiver<0,'Short');
      if(++bounce===2)return point(receiver>0,'Double bounce');
      p.y=.911;p.vy*=-.83;p.vz*=.96+p.topspin*.045;p.topspin=0;sound('wood');
    }
    const pad=receiver>0?bot:me,offset=p.x-pad.x;
    const live=receiver<0||versus,angle=receiver<0?depth:guest.depth;
    const quick=live&&(receiver<0?s:guest).strike>.04;
    if(bounce&&Math.abs(p.z-pad.z)<(quick?.21:.105)&&Math.hypot(offset,p.y-pad.y)<(quick?.245:.195)){
      const speed=live?(quick?3.95:3.14)+angle*.2:2.8+Math.min(.75,exchanges*.1);
      const t=(Math.abs(p.z)+(quick?.84:.68))/speed;
      // Aim at a legal landing point instead of amplifying a tiny rim
      // contact into a wild exit velocity. The CPU opens up the angles gradually.
      const target=live?clamp(-p.x*.44+offset*2.35+(quick?.18*Math.sign(offset):0),-.65,.65):
        Math.sin(1.87*exchanges+s.turn)*Math.min(.62,.23+.072*exchanges);
      p.topspin=live?angle*1.28:0;
      p.vz=-receiver*speed;p.vy=(.911-p.y)/t+(9.81+p.topspin)*.5*t;
      spin=offset*angle*4;p.vx=(target-p.x)/t-spin*t*.5;
      exchanges++;
      receiver*=-1;bounce=0;sound('hit');
    }else if(p.y<.73||Math.abs(p.z)>1.6)point(bounce?receiver>0:receiver<0,bounce?'Past the paddle':'Out');
  }
  function rails(dt,side,depth){
    const r=hockey?.079:.052;
    p.x+=p.vx*dt;p.z+=p.vz*dt;
    const drag=Math.exp(-dt*(hockey?.115:.46));
    p.vx*=drag;p.vz*=drag;
    if(Math.abs(p.x)>.77-r){p.x=Math.sign(p.x)*(.77-r);p.vx*=-.91;sound('rail');}
    for(const end of [-1,1])for(const post of [-1,1])
      if(contact(p,post*.36,p.y,end*1.33,r+.034,.79))sound('rail');
    if(Math.abs(p.z)>1.31-r&&Math.abs(p.x)>.337){p.z=Math.sign(p.z)*(1.31-r);p.vz*=-.88;sound('rail');}
    if(Math.abs(p.z)>1.42)return point(p.z>0,'Goal');
    if(hockey){
      // Retreat rather than continually pushing a puck into the end cushions.
      const corner=Math.abs(p.x)>.425&&Math.abs(p.z)>.985;
      pinned=corner?pinned+dt:0;
      if(pinned>.85){
        p.vx=-Math.sign(p.x)*1.12;p.vz=-Math.sign(p.z)*1.98;
        pinned=0;sound('rail');
      }
      for(const pad of pads){
        const bot=pad.side>0,rate=bot&&!versus?1.43:5.65;
        const x=approach(pad.x,bot&&versus?-guest.side*.64:bot?corner&&p.z>0?0:clamp(p.x+.095*Math.sin(s.clock*5),-.64,.64):side*.64,rate*dt);
        const z=approach(pad.z,bot&&versus?clamp(.73-.44*guest.depth-(guest.strike>.25?.45:0),.14,1.16):bot?(corner&&p.z>0?.64:p.z>0&&p.vz>0?.79:1.1):clamp(-.73+.44*depth+(s.strike>.25?.45:0),-1.16,-.14),dt*rate);
        if(contact(p,x,p.y,z,r+.125,.88,(x-pad.x)/dt,(z-pad.z)/dt))sound('hit');
        pad.x=x;pad.z=z;
      }
    }else{
      const auto=nearest(true);s.active=nearest(false);
      for(const row of rods){
        const reach=.69-row.feet.at(-1),old=row.x;
        const target=row.feet.reduce((a,x)=>Math.abs(x-p.x)<Math.abs(a-p.x)?x:a);
        row.x=approach(old,row.cpu&&versus?-guest.side*reach:row.cpu?clamp(p.x-target+.055*Math.cos(4*s.clock),-reach,reach):side*reach,dt*(row.cpu&&!versus?.92:2.5));
        if(!versus&&auto===row&&!row.kick&&Math.abs(row.z-p.z)<.16)row.kick=.24;
        row.kick=Math.max(0,row.kick-dt);
        const dir=row.cpu?-1:1,arc=row.kick/.24;
        row.angle=arc?Math.sin(arc*2*Math.PI)*.95*dir:0;
        for(const foot of row.feet){
          const x=row.x+foot,z=row.z+.093*Math.sin(row.angle);
          if(Math.abs(x-p.x)<.118&&Math.abs(p.z-z)<.14&&arc>.22&&arc<.68&&dir*(p.z-row.z)>-.058){
            p.vz=dir*4.3;p.vx=clamp((p.x-x)*15+(row.x-old)/dt*.6,-2.5,2.5);p.z=row.z+dir*.16;sound('hit');
          }else if(contact(p,x,p.y,z,.101,.69,(row.x-old)/dt,0))sound('wood');
        }
      }
    }
    const speed=Math.hypot(p.vx,p.vz);
    if(speed>5.1){p.vx*=5.1/speed;p.vz*=5.1/speed;}
    idle=speed<.38||Math.abs(p.vz)<.075?idle+dt:0;
    if(idle>1.4){serve();s.feedback='New serve';s.remaining=.7;}
  }
  function step(dt,side=0,depth=0){
    if(s.done)return;
    guest.strike=Math.max(0,guest.strike-dt);
    s.clock+=dt;if(basket)s.rim=basketAt(s.turn,s.clock);s.remaining-=dt;s.strike=Math.max(0,s.strike-dt);
    if(s.delay>0){s.delay-=dt;if(!tennis)return;}
    if(table){
      if(tennis){if(s.delay<=0)rally(dt,side,depth);else {pads[0].x=side*.87;if(versus)pads[1].x=-guest.side*.87;}}
      else rails(dt,side,depth);
    }else if(s.shot){
      if(!basket){const d=Math.min(dt,(.32)-shotAge);shotAge+=d;target(d);return;}
      shotAge+=dt;
      const was=p.made;
      if(hoopStep(p,dt,s.rim))sound('rail');
      if(!was&&p.made){s.score+=2;say('Basket',true);}
      if(shotAge>1.68||p.z< -1.3){
        if(!p.made)say('Miss',false);
        s.shot=false;s.delay=.35;if(++s.turn>=5)finish(s.score>=6);
      }
    }else if(basket){p.x=side*.65;p.y=1.36;p.z=-.91;}
    else if(darts){
      const held=s.hold??0;
      // Steady briefly, then fatigue. The reticle is the actual landing estimate.
      const sway=.052+.016*s.visit+.061*Math.min(1,Math.abs(held-.72))+.08*Math.min(1,Math.max(0,held-1.5));
      p.x=side*(.81)+sway*(.7*Math.sin(3.4*s.clock)+.3*Math.sin(6.9*s.clock));
      p.y=1.65+depth*(.81)+sway*Math.cos(4.3*s.clock);p.z=.742;
    }else {p.x=Math.sin(s.clock*(3.2+s.turn*.56))*.46;p.y=1.76;p.z=-.62;}
  }
  return s;
}
