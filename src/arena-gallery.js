import {arcadeGames} from './game-directory.js';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const deck=5.4;
const pulse=arcadeGames.find(game=>game.kind==='beat');
const stations=[...arcadeGames,...[109,112,115].map(x=>({...pulse,x}))];
export function stationNear({x,y,z}){
  if(Math.abs(y-deck)>.46)return;
  return stations.find(s=>Math.abs(s.x-x)<(s.kind==='beat'?1.02:1.85)&&s.z-z<3.3&&s.z-z>-.3);
}
const lit=color=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.3});
const dark=new T.MeshStandardMaterial({color:0x142234,roughness:.36});
const red=new T.MeshStandardMaterial({color:0xc53326});
const rim=lit(0xff612b),mint=lit(0x65eeed);
const sports=['hockey','tennis','football'];
const range=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
function target(){
  const cv=document.createElement('canvas');cv.width=cv.height=512;
  const c=cv.getContext('2d');c.translate(256,256);
  c.fillStyle='#13191e';c.beginPath();c.arc(0,0,256,0,Math.PI*2);c.fill();
  c.font='700 24px system-ui';c.textAlign='center';c.lineWidth=1;c.strokeStyle='#b6ad9a';
  for(const [i,v] of range.entries()){
    c.fillStyle='white';c.fillText(v,0,-220);
    for(const r of [205,194,131,120]){
      c.fillStyle=[205,131].includes(r)?i%2?'#178564':'#c3291a':i%2?'#f2ddb7':'#19212a';
      c.beginPath();c.moveTo(0,0);c.arc(0,0,r,-Math.PI*.55,-Math.PI*.45);c.closePath();c.fill();c.stroke();
    }
    c.rotate(Math.PI/10);
  }
  for(const r of [18,8]){c.fillStyle=r===8?'#c3291a':'#178564';c.beginPath();c.arc(0,0,r,0,7);c.fill();}
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map});
}
export function buildGallery(b,m,sign){
  for(const {kind:k,name,x,z} of stations){
    const box=(a,h,d,w,y,l,mat,r=0)=>{
      if(r)b.mesh(new RoundedBoxGeometry(w,y,l,2,r),mat,x+a,deck+h,z+d);
      else b.box(x+a,deck+h,z+d,w,y,l,mat);
    };
    const rod=(a,h,d,A,H,D,r,mat=m.silver)=>b.line([x+a,deck+h,z+d],[x+A,deck+H,z+D],r,mat);
    let width=1.72,depth=2.8;
    if(k!=='beat'){
      const rug=new T.MeshStandardMaterial({color:k==='darts'||k==='hoops'?0x582b29:0x183738,roughness:.96});
      box(0,.006,0,4.43,.012,5.94,rug);
      for(const a of [-1,1]){
        box(a*2.14,.014,0,.035,.005,5.81,m.paper);
        box(0,.015,2.88*a,4.3,.005,.032,m.paper);
      }
    }
    if(sports.includes(k)){
      const tennis=k==='tennis',soccer=k==='football';
      for(const i of [-1,1])for(const j of [-1,1]){
        box(.62*i,.42,1.06*j,.114,.84,.114,dark);
        box(.62*i,.06,1.06*j,.18,.12,.18,m.zinc,.04);
      }
      box(0,.75,0,1.7,.22,2.8,soccer?m.oak:dark,.053);
      box(0,.86,0,1.57,.028,2.72,tennis?teal:soccer?m.green:m.paint);
      for(const side of [-1,1]){
        box(.77*side,.882,0,.018,.007,2.72,tennis||soccer?m.paint:red);
        box(0,.882,1.343*side,1.54,.007,.02,tennis||soccer?m.paint:red);
        if(!tennis){
          box(.824*side,.927,0,.105,.15,2.8,dark,.035);
          box(.828*side,1.005,0,.042,.015,2.68,mint);
          for(const a of [-1,1])box(.59*a,.928,1.36*side,.49,.14,.106,red,.025);
        }
        if(tennis)rod(.84*side,.84,0,.84*side,1.07,0,.026);
      }
      if(tennis){
        box(0,.886,0,.014,.005,2.71,m.paint);
        for(let j=0;j<9;j++)box(0,.89+j*.021,0,1.68,.009,.007,j===8?m.paint:dark);
      }else{
        box(0,.881,0,1.55,.009,.024,soccer?m.paint:red);
        b.mesh(new T.RingGeometry(.25,.26,48),soccer?m.paint:red,x,deck+.888,z,{rotation:[-Math.PI/2,0,0]});
        if(soccer)for(let j=0;j<4;j++){
          const d=j*.6-.9;
          rod(-1.18,1.01,d,1.18,1.01,d,.014);
          rod(j%2?-1.2:.99,1.01,d,j%2?-.99:1.2,1.01,d,.037,dark);
          for(const i of [-1,0,1])box(.43*i,.992,d,.103,.187,.08,j%2?red:teal,.029);
        }
      }
    }else if(k==='hoops'){
      box(0,.45,0,1.78,.83,2.89,dark,.07);
      box(0,.99,0,1.69,.11,2.82,m.oak);
      box(0,2.18,1.35,1.8,1.36,.11,m.paint,.04);
      box(0,2.18,1.28,.65,.42,.051,red);box(0,2.18,1.25,.58,.36,.05,m.paint);
      b.mesh(new T.TorusGeometry(.245,.023,10,48),rim,x,deck+1.99,z+.98,{rotation:[Math.PI/2,0,0]});
      for(let j=0;j<14;j++){
        const a=j*Math.PI/7;
        for(const side of [-1,1])rod(.24*Math.cos(a),1.99,.98+.24*Math.sin(a),.14*Math.cos(a+side*.8),1.61,.98+.14*Math.sin(a+side*.8),.005,m.paint);
      }
      for(const side of [-1,1]){
        for(let j=0;j<14;j++)rod(.87*side,1,-1.3+j*.2,.87*side,1.42+j*.112,-1.3+j*.2,.013);
        rod(.87*side,1.42,-1.3,.87*side,2.95,1.4,.036,mint);
      }
    }else if(k==='darts'){
      box(0,1.39,.94,2.21,2.78,.26,m.oak,.08);
      b.mesh(new T.CircleGeometry(.81,64),target(),x,deck+1.65,z+.798,{rotation:[0,Math.PI,0]});
      box(0,2.58,.69,1.86,.04,.16,m.lamp);
      box(0,.012,-1.42,1.8,.02,.068,rim);
      b.block(x,z+.94,2.21,.29,deck,deck+2.8);
    }else if(k==='claw'){
      width=1.97;depth=1.43;
      box(0,.37,0,width,.74,depth,teal,.073);
      box(0,2.29,0,width,.25,depth,dark,.08);
      box(0,1.42,.675,1.92,1.52,.06,m.window);
      for(const a of [-1,1]){
        box(.934*a,1.44,0,.028,1.48,1.36,m.glass);
        for(const d of [-.67,.67])rod(.91*a,.71,d,.91*a,2.22,d,.033,mint);
      }
      box(0,.83,-.77,1.42,.16,.29,dark,.05);
      for(let i=0;i<12;i++){
        const a=(i%4-1.5)*.408,d=Math.floor(i/4)*.38-.35;
        const color=[m.paint,red,teal,m.oak,orange][i%5];
        for(const j of [-1,1])b.mesh(new T.SphereGeometry(.064,14,10),color,x+a+j*.104,deck+1,z+d);
        b.mesh(new T.SphereGeometry(.155,24,16),color,x+a,deck+.88,z+d);
        for(const j of [-1,1])b.mesh(new T.SphereGeometry(.021,10,8),dark,x+a+j*.059,deck+.9,z+d-.14);
      }
    }else{
      width=1.3;depth=1.02;
      box(0,1,0,1.29,2,1,dark,.08);
      box(0,1.48,-.51,1.07,.81,.08,m.window,.039);
      box(0,1,-.63,1.31,.13,.44,teal,.03);
      box(0,1.98,-.56,1.22,.056,.19,mint);
      for(let j=-3;j<=3;j++)box(j*.14,1.46,-.56,.086,.18+.32*Math.abs(Math.cos(j)),.02,j===0?mint:red);
      for(const a of [-1,1])b.cylinder(x+.35*a,deck+1.086,z-.69,.088,.088,.053,rim,{},24);
    }
    if(k!=='darts')b.block(x,z,width,depth,deck,deck+(sports.includes(k)?1.05:2.46),true);
    const h=k==='beat'?2.3:3.43;
    const w=k==='beat'?1.3:3.27;
    box(0,h,0,w,.51,.13,dark,.05);
    for(const a of [-1,1])rod(.38*w*a,h,0,.38*w*a,6.94,0,.015);
    sign(b,name.toUpperCase(),x,deck+h,z-.071,w*.93,.415,'#142234','#fff4bf');
  }
  for(const x of [51,111]){
    for(let j=0;j<5;j++)b.box(x,11.6,245+j*6.86,14,.05,.062,j%2?mint:rim);
    const outer=x===51?41.53:120.47;
    for(let i=0;i<65;i++){
      const z=226+i*.8;
      b.box(outer,8.29,z,.26,5.71,.66,i%6===0?m.iron:m.oak);
      if(i%6===0)b.box(outer+(x===51?.15:-.15),8.64,z,.06,4.33,.06,mint);
    }
    for(const h of [5.63,6.74,10.65])b.box(outer, h,251.5,.62,.13,53,m.silver);
    for(const j of [-1,1]){
      for(let i=0;i<7;i++)b.box(x+j*4.6+i*.47,8.41,278.34,.19,5.47,.14,i%2?orange:teal,{rotation:[0,0,-.31]});
    }
    for(const z of [252,262,272]){
      const bx=x===51?42.63:119.35;
      b.mesh(new RoundedBoxGeometry(.89,.44,3.84,2,.13),teal,bx,5.66,z);
      b.mesh(new RoundedBoxGeometry(.28,1.05,3.95,2,.1),dark,bx+(x===51?-.4:.4),5.99,z);
      b.block(bx,z,.95,3.84,deck,6.53);
    }
    sign(b,x===51?'TABLE SPORTS':'PULSE    /    LOUNGE',x,10.7,240,7.4,.84);
    sign(b,x===51?'SUNSET    /    SOCIAL':'UPPER    LOUNGE',x,9.9,278.1,10.4,1.25);
    for(const z of [247,257,267])for(const a of [-1,1]){
      const xx=x+a*4.48;
      b.cylinder(xx,9.9,z,.29,.74,.47,m.iron,{},32);
      b.cylinder(xx,9.69,z,.64,.65,.062,m.lamp,{},32);
      b.cylinder(xx,11.51,z,.024,.024,2.87,dark);
    }
    for(const z of [254,263,272])if(x>90){
      b.cylinder(x,5.94,z,1,1,.14,m.oak,{},36);
      b.cylinder(x,5.66,z,.13,.41,.52,m.silver);
      b.block(x,z,2,2,deck,6);
      for(const dx of [-2,2]){
        b.mesh(new RoundedBoxGeometry(1,.45,3.5,3,.16),teal,x+dx,5.64,z);
        b.mesh(new RoundedBoxGeometry(.34,.96,3.6,3,.16),dark,x+dx*1.2,5.91,z);
        b.block(x+dx,z,1.06,3.52,deck,6.41);b.seat(x+dx,deck,z,Math.sign(dx)*Math.PI/2,'Upper lounge');
      }
    }
  }
}
const teal=new T.MeshStandardMaterial({color:0x086466}),orange=new T.MeshStandardMaterial({color:0xff8525});

const limit=n=>Math.max(-1,Math.min(1,n));
export function playStation(scene,dialog,station,audio){
  const {kind:k,name,x,z}=station;
  const table=sports.includes(k),tennis=k==='tennis',soccer=k==='football',crane=k==='claw',darts=k==='darts',beat=k==='beat';
  const root=new T.Group();
  root.position.set(x,deck,z);scene.add(root);
  const part=(geo,mat,parent=root)=>{const obj=new T.Mesh(geo,mat);parent.add(obj);return obj;};
  const radius=table?tennis?.042:soccer?.059:.079:darts?.019:beat?.034:.116;
  const ball=part(k==='hockey'?new T.CylinderGeometry(radius,radius,.042,32):new T.SphereGeometry(radius,28,20),table||beat?rim:orange);
  if(k==='hoops')for(const a of [0,Math.PI/2])part(new T.TorusGeometry(radius,.003,6,36),dark,ball).rotation.y=a;
  if(crane){
    const cable=part(new T.CylinderGeometry(.009,.009,1,12),dark,ball);cable.position.y=.61;
    for(let i=-1;i<=1;i++){
      const arc=part(new T.TorusGeometry(.128,.016,8,24,Math.PI*.78),mint,ball);
      arc.rotation.order='YXZ';arc.rotation.y=i*Math.PI*2/3;arc.rotation.z=-1.02;
    }
  }
  if(darts){
    const shaft=part(new T.CylinderGeometry(.006,.011,.19,14),dark,ball);
    shaft.rotation.x=Math.PI/2;shaft.position.z=-.094;
    for(const twist of [0,Math.PI/2]){
      const fin=part(new T.BoxGeometry(.054,.004,.058),rim,ball);fin.position.z=-.179;fin.rotation.z=twist;
    }
  }
  const paddles=table?[mint,red].map((mat,i)=>{
    const pad=part(tennis?new T.CylinderGeometry(.146,.146,.045,28):soccer?new RoundedBoxGeometry(.36,.13,.08,2,.023):new T.CylinderGeometry(.128,.128,.073,28),mat);
    if(tennis)pad.rotation.x=1.22;
    else if(!soccer)part(new T.CylinderGeometry(.041,.065,.107,20),mat,pad).position.y=.07;
    pad.position.set(0,tennis?1.085:.95,i?1.14:-1.14);return pad;
  }):[];
  const held=new Set(),abort=new AbortController();
  let side=0,depth=0,elapsed=0,vx=.83,vz=1.79,shot=null,score=0,cpu=0,turn=0,done=false,delay=.56;
  const help=table?'Drag or steer with ← → · Boost just before contact':crane?'Aim with drag or arrows · Drop over a prize':beat?'Tap when the light crosses the middle':darts?'Drag or use arrows to aim · Hit the bull':'Line up the shot · Release near the top';
  dialog.dataset.sport='gallery';
  dialog.innerHTML='<section class="sport-scene"><div class="sport-top"><div><strong id="park-event-title"></strong><span></span></div><button>Leave</button></div><div class="sport-bottom"><div class="sport-help"></div><div class="sport-keys"><button>‹</button><button class="go"></button><button>›</button></div></div></section>';
  dialog.querySelector('strong').textContent=name;
  const [exit,left,action,right]=dialog.querySelectorAll('button');
  const info=dialog.querySelector('span'),hint=dialog.querySelector('.sport-help');
  hint.textContent=help;
  exit.onclick=()=>dialog.close();
  action.textContent=table?'Boost':crane?'Drop':beat?'Tap':darts?'Throw':'Shoot';
  const cue=ok=>audio()?.play(ok?'game-activity-found':'game-pool-cushion',{gain:.45});
  function reset(){
    shot=null;delay=.65;
    ball.position.set(0,.94,0);vz=(turn%2?-1:1)*1.87;vx=Math.sin(turn*2.3+.42)*1.34;
    if(table?Math.max(score,cpu)>=5:turn>=5){
      done=true;action.textContent='Play again';hint.textContent=table?(score>cpu?'You won':'Opponent won'):'Round complete';
    }
  }
  let boost=0;
  function trigger(){
    if(done){
      done=false;turn=score=cpu=0;hint.textContent=help;action.textContent=table?'Boost':crane?'Drop':beat?'Tap':darts?'Throw':'Shoot';reset();return;
    }
    if(table){if(boost<=0)boost=.94;return;}
    if(shot)return;
    let points=0;
    const p=ball.position;
    if(darts){
      const a=Math.atan2(-p.x,p.y-1.65),r=Math.hypot(p.x,p.y-1.65)*256/.81;
      const n=range[(Math.round(a*10/Math.PI)+20)%20];
      points=r<8?50:r<18?25:r>205?0:n*(r>=194?2:r>=120&&r<=131?3:1);
    }else if(crane){
      const dx=Math.abs(p.x)-.204;
      points=Number(Math.hypot(dx-Math.round(dx/.408)*.408,p.z-.03-Math.round((p.z-.03)/.38)*.38)<.112);
    }else if(beat)points=Math.abs(p.x)<.077?10:Math.abs(p.x)<.19?3:0;
    else points=Math.hypot(p.x,(p.y-1.54)*1.4)<.134?2:0;
    shot={t:0,from:p.clone(),points};
  }
  action.onclick=trigger;
  for(const [el,code] of [[left,'ArrowLeft'],[right,'ArrowRight']]){
    el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);held.add(code);};
    el.onlostpointercapture=el.onpointerup=el.onpointercancel=()=>held.delete(code);
  }
  const key=e=>{
    if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Space'].includes(e.code))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.type==='keyup')held.delete(e.code);
    else if(e.code==='Space'){if(!e.repeat)trigger();}else held.add(e.code);
  };
  for(const event of ['keydown','keyup'])window.addEventListener(event,key,{capture:true,signal:abort.signal});
  const surface=dialog.firstChild;
  function aim(e){
    side=limit((.5-e.clientX/innerWidth)*2.6);
    depth=limit((.5-e.clientY/innerHeight)*3.7);
  }
  surface.onpointerdown=e=>{if(e.target.closest('button'))return;surface.setPointerCapture(e.pointerId);aim(e);};
  surface.onpointermove=e=>{if(surface.hasPointerCapture(e.pointerId))aim(e);};
  function step(dt){
    if(done)return;
    elapsed+=dt;
    const p=ball.position;
    side=limit(side+dt*1.64*(held.has('ArrowLeft')-held.has('ArrowRight')));
    depth=limit(depth+dt*1.64*(held.has('ArrowUp')-held.has('ArrowDown')));
    if(table){
      boost-=dt;delay-=dt;
      paddles[0].position.x=side*.642;
      paddles[1].position.x+=limit((p.x-paddles[1].position.x+.14*Math.cos(4*elapsed))*9)*1.08*dt;
      if(delay>0)return;
      p.x+=vx*dt;p.z+=vz*dt;
      p.y=tennis?.927+.258*Math.abs(Math.sin((p.z+.59)*Math.PI/1.18)):.89+radius;
      if(Math.abs(p.x)>.77-radius){p.x=Math.sign(p.x)*(.77-radius);vx*=-1;}
      const pad=paddles[Number(vz>0)],offset=p.x-pad.position.x;
      if(Math.abs(p.z)>1.016&&Math.abs(p.z)<1.166&&Math.abs(offset)<(soccer?.24:.195)){
        const smash=vz<0&&boost>.62;
        vz=-Math.sign(vz)*Math.min(3.5,Math.abs(vz)*(smash?1.5:1.036));
        vx=offset*9.4;audio()?.play('game-pool-ball',{gain:.28});
      }
      if(Math.abs(p.z)>1.32){
        if(!tennis&&Math.abs(p.x)>.33){vz*=-1;p.z=Math.sign(p.z)*1.31;}
        else{if(p.z>0)score++;else cpu++;turn++;cue(p.z>0);reset();}
      }
    }else if(shot){
      const t=shot.t+=dt,u=Math.min(1,t/.72),start=shot.from;
      if(crane)p.y=1.72-.67*Math.sin(Math.PI*u);
      else if(darts)p.z=-.44+u*1.22;
      else if(!beat){
        p.z=-.91+u*(1.89+(start.y-1.54)*1.4);
        p.y=start.y+(1.99-start.y)*u+3.25*u*(1-u)-Math.max(0,t-.72)*3;
        if(!shot.points&&t>.72)p.z-=(t-.72)*1.67;
        ball.rotation.x+=dt*7;
      }
      if(!shot.counted&&t>=(beat?.04:.72)){
        shot.counted=true;score+=shot.points;turn++;cue(shot.points);
        hint.textContent=shot.points?'+'+shot.points:'Miss';
      }
      if(t>(beat?.46:1.2)){hint.textContent=help;reset();}
    }else if(crane)p.set(side*.75,1.72,depth*.53);
    else if(darts)p.set(side*.82+.031*Math.sin(elapsed*4),1.65+depth*.82+.031*Math.cos(elapsed*5),.75);
    else if(beat)p.set(Math.sin(elapsed*(3.2+turn*.56))*.46,1.76,-.62);
    else p.set(side*.64,1.32+.22*Math.sin(elapsed*3.2),-.91);
  }
  reset();
  return {
    render(camera,dt){
      for(let t=Math.min(.1,dt);t>0;t-=1/120)step(Math.min(t,1/120));
      info.textContent=table?'You '+score+'   ·   CPU '+cpu+'   ·   First to 5':score+' pts   ·   '+Math.min(5,turn+1)+' / 5';
      const portrait=camera.aspect<.8;
      camera.clearViewOffset();camera.fov=portrait?70:table?60:53;
      camera.position.set(x,deck+(table?3.6:beat?1.69:2.08),z-(table?2.26:beat?1.84:3.08)-(portrait?1.18:0));
      camera.lookAt(x,deck+(table?.67:beat?1.5:1.55),z);camera.updateProjectionMatrix();
    },
    dispose(){
      abort.abort();scene.remove(root);root.traverse(o=>o.geometry?.dispose());delete dialog.dataset.sport;dialog.replaceChildren();
    }
  };
}
