import {seatFacing} from './seat-fit.js';
import { stationContact } from './arcade-contact.js';
import { pulse } from './game-touch.js';
import {arcadeMotion,dartNumbers} from './arcade-motion.js';
import {flourish} from './finish-flourish.js';
import {eastField} from './east-field-view.js';
import {regatta} from './regatta.js';

import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

import {deck,stations,pulsePosition,pulseInterval} from './arena-stations.js';
export {stationNear} from './arena-stations.js';
const lit=color=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.3});
const dark=new T.MeshStandardMaterial({color:0x142234,roughness:.36});
const red=new T.MeshStandardMaterial({color:0xc53326});
const rim=lit(0xff612b),mint=lit(0x65eeed);
const sports=['hockey','tennis','football'];
const range=dartNumbers;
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
        for(const side of [-1,1]){
          for(const a of [-1,1])box(a*.43,.886,side*1.155,.012,.004,.36,soccer?m.paint:mint);
          box(0,.887,side*.98,.87,.005,.014,soccer?m.paint:mint);
          if(soccer)for(let j=0;j<3;j++)box(0,.876,side*(.108+j*.44),1.51,.002,.216,teal);
        }
      }
    }else if(k==='hoops'){
      box(0,.45,0,1.78,.83,2.89,dark,.07);
      box(0,.99,0,1.69,.11,2.82,m.oak);
      box(0,2.18,1.35,1.8,1.36,.11,m.paint,.04);
      const carriage=new T.Group();
      carriage.name='hoop-'+x+'-'+z;carriage.position.set(x,deck,z);
      b.scene.add(carriage);
      const mount=(geometry,material,y,d)=>{
        const mesh=new T.Mesh(geometry,material);
        mesh.position.set(0,y,d);carriage.add(mesh);return mesh;
      };
      mount(new T.BoxGeometry(.65,.42,.051),red,2.18,1.28);
      mount(new T.BoxGeometry(.58,.36,.05),m.paint,2.18,1.25);
      mount(new T.TorusGeometry(.245,.023,10,48),rim,1.99,.98).rotation.x=Math.PI/2;
      const net=[];
      for(let j=0;j<14;j++)for(const side of [-1,1]){
        const a=j*Math.PI/7;
        net.push(.24*Math.cos(a),1.99,.98+.24*Math.sin(a),.14*Math.cos(a+side*.8),1.61,.98+.14*Math.sin(a+side*.8));
      }
      const threads=new T.BufferGeometry();
      threads.setAttribute('position',new T.Float32BufferAttribute(net,3));
      carriage.add(new T.LineSegments(threads,new T.LineBasicMaterial({color:0xfff9df})));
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
        b.block(x+dx,z,1.06,3.52,deck,6.41);b.seat(x+dx,deck,z,seatFacing(x+dx,z,x,z),'Upper lounge');
      }
    }
  }
}
const teal=new T.MeshStandardMaterial({color:0x086466}),orange=new T.MeshStandardMaterial({color:0xff8525});

const limit=n=>Math.max(-1,Math.min(1,n));
export function playStation(scene,dialog,station,audio,resultMusic,match){
  const {kind:k,name,x,z}=station;
  if(k==='archery')return eastField(scene,dialog,audio,resultMusic,match);
  if(k==='boat')return regatta(scene,dialog,audio,resultMusic,match);
  const table=sports.includes(k),tennis=k==='tennis',soccer=k==='football',darts=k==='darts',beat=k==='beat',basket=k==='hoops';
  const base=deck,carriage=basket?scene.getObjectByName('hoop-'+x+'-'+z):null;
  const root=new T.Group();
  root.position.set(x,base,z);scene.add(root);
  const part=(geo,mat,parent=root)=>{const obj=new T.Mesh(geo,mat);parent.add(obj);return obj;};
  const radius=table?tennis?.033:soccer?.052:.079:darts?.019:beat?.034:.116;
  const ball=part(k==='hockey'?new T.CylinderGeometry(radius,radius,.042,32):new T.SphereGeometry(radius,28,20),k==='hockey'?dark:tennis?orange:soccer?mint:beat?rim:orange);
  if(k==='hoops')for(const a of [0,Math.PI/2])part(new T.TorusGeometry(radius,.003,6,36),dark,ball).rotation.y=a;
  if(darts){
    const shaft=part(new T.CylinderGeometry(.006,.011,.19,14),dark,ball);
    shaft.rotation.x=Math.PI/2;shaft.position.z=-.094;
    for(const twist of [0,Math.PI/2]){
      const fin=part(new T.BoxGeometry(.054,.004,.058),rim,ball);fin.position.z=-.179;fin.rotation.z=twist;
    }
  }
  const paddles=table&&!soccer?[teal,red].map((mat,i)=>{
    const pad=part(new T.CylinderGeometry(tennis?.152:.125,tennis?.152:.125,tennis?.018:.052,32),mat);
    if(tennis){
      part(new T.CylinderGeometry(.153,.153,.009,32),dark,pad).position.y=.014;
      const handle=part(new RoundedBoxGeometry(.052,.041,.185,2,.01),dark,pad);
      handle.position.z=.21;
    }else{
      part(new T.CylinderGeometry(.041,.065,.107,20),mat,pad).position.y=.07;
      part(new T.CylinderGeometry(.127,.127,.017,32),dark,pad).position.y=-.025;
    }
    return pad;
  }):[];
  const held=new Set(),abort=new AbortController();
  let side=0,depth=0;
  const help={hockey:'Drag around your half · Rush into the puck',tennis:'Slide to line up · Auto return · Drive for speed',
    football:'Slide your rows · Kick with the highlighted row',hoops:'Swipe up or hold Shoot · Moving hoop from shot 3',beat:'Tap on the centre beat',
    darts:'Hold, steady and release · Finish on a double'}[k];
  dialog.dataset.sport='gallery';
  dialog.innerHTML='<section class="sport-scene"><div class="sport-top"><div><strong id="park-event-title"></strong><span></span></div><button>Leave</button></div><div class="sport-bottom"><div class="sport-help"></div><div class="sport-keys"><button>‹</button><button class="go"></button><button>›</button></div></div></section>';
  dialog.querySelector('strong').textContent=name;
  const [exit,left,action,right]=dialog.querySelectorAll('button');
  left.setAttribute('aria-label','Move left');right.setAttribute('aria-label','Move right');
  left.dataset.drive='left';right.dataset.drive='right';
  dialog.firstChild.dataset.activity=k;
  const info=dialog.querySelector('span'),hint=dialog.querySelector('.sport-help');
  const keyboard=matchMedia('(pointer:fine)').matches;
  hint.textContent=help+(keyboard?(beat?' · Space':' · WASD / arrows + Space'):'');
  exit.onclick=()=>dialog.close();
  const label={hockey:'Rush',tennis:'Drive',football:'Kick',hoops:'Hold to shoot',darts:'Hold to aim',beat:'Tap'}[k];
  const call=document.createElement('div');call.className='sport-call';dialog.firstChild.append(call);
  const meter=document.createElement('progress');meter.max=1;meter.hidden=!(basket);
  meter.style.cssText='width:140px;accent-color:#42f0ac;vertical-align:middle';info.after(meter);
  let streak=0,rally=0,lastBeatScore=-1,contactAt=-Infinity,shooter=-1;
  const chain=document.createElement('span');
  chain.className='sport-chain';info.after(chain);
  function score(good){
    if(match&&match.mine<0)return;
    const a=audio();
    const long=tennis&&rally>=6;
    streak=good?streak+1:0;
    if(good){
      pulse('score');
      if(basket)stationContact(a,k,'point');
      a?.feedback('streak',{step:streak,finish:streak===5,
        call:long?'tennis-rally':!tennis&&streak===3?k+'-streak':null});
    }else a?.feedback('foul',{call:long?'tennis-rally':null});
    chain.textContent=long?rally+' returns':streak>1?'× '+streak+' streak':'';
    if(chain.textContent&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
      chain.animate([{opacity:.25,transform:'scale(.92)'},{opacity:1,transform:'scale(1.07)',offset:.54},{transform:'scale(1)'}],{duration:310});
    rally=0;
  }
  function sound(id){
    const a=audio();
    if(id==='point'||id==='miss'){
      if(darts)stationContact(a,k,'board');
      if(match&&(basket||darts)){
        const e=match.state.last;
        if(shooter===match.mine)score(basket?e?.made:!e?.bust&&e?.value>0);
        return;
      }
      score(id==='point');return;
    }
    if(tennis&&id==='hit')rally++;
    const now=performance.now();
    if(id==='rail'&&now-contactAt<65)return;
    contactAt=now;
    stationContact(a,k,id,Math.min(.65,Math.max(-.65,s.p.x*.62)));
  }
  let s=arcadeMotion(k,sound),pressed=null,finger,finished=false,bank=0;
  const rods=soccer?s.rods.map(row=>{
    const group=new T.Group();root.add(group);
    const shaft=part(new T.CylinderGeometry(.012,.012,2.53,12),dark,group);shaft.rotation.z=Math.PI/2;
    const handle=part(new T.CylinderGeometry(.038,.036,.22,16),row.cpu?red:teal,group);
    handle.rotation.z=Math.PI/2;handle.position.x=row.cpu?-1.12:1.12;
    for(const x of row.feet){
      const shirt=part(new RoundedBoxGeometry(.106,.13,.08,2,.014),row.cpu?red:teal,group);shirt.position.x=x;
      part(new T.SphereGeometry(.042,14,10),orange,shirt).position.y=.098;
      part(new RoundedBoxGeometry(.08,.085,.065,2,.011),dark,shirt).position.y=-.095;
    }
    return {group,shaft};
  }):[];
  const ring=darts?part(new T.TorusGeometry(.035,.006,8,36),mint):null;
  const stuck=darts?Array.from({length:3},()=>{const copy=ball.clone();root.add(copy);return copy;}):[];
  const dots=basket?Array.from({length:13},()=>part(new T.SphereGeometry(.012,8,6),mint)):[];
  const shadow=table||basket?part(new T.CircleGeometry(basket?.09:.055,24),new T.MeshBasicMaterial({transparent:true,opacity:.42,color:0x101522})):null;
  if(shadow)shadow.rotation.x=-Math.PI/2;
  const second=table&&match?.mine===1;
  let hitPending=false,lastHit=0,lastEvent=-1,lastBeat=-1;
  function play(power,flick=0){
    if(!match){s.fire(power,flick);return;}
    if(!match.ready)return;
    if(table){hitPending=true;return;}
    if(beat){
      const index=Math.floor((match.now()-match.state.start)/pulseInterval);
      if(index<5&&index!==lastBeat){
        lastBeat=index;match.tap(index);sound('wood');
        s.feedback='Tap';s.remaining=.32;
      }
    }else if(basket)match.play({x:side,power,flick});
    else match.play({x:s.p.x,y:s.p.y-1.65});
  }
  function online(dt){
    const frame=match.state,elapsed=match.now()-frame.start;
    if(table){
      match.drive(side,depth,hitPending);hitPending=false;
      const view=frame.table;
      if(!view)return;
      const blend=1-Math.exp(-dt*24);
      const age=Math.max(0,Math.min(.09,(match.now()-frame.time)/1000));
      for(const axis of ['x','y','z']){
        const target=view.ball[axis]+(view.delay?0:age*view.ball['v'+axis]);
        s.p[axis]+=(target-s.p[axis])*(view.delay?1:blend);
      }
      for(const [i,pad] of s.pads.entries()){
        const remote=view.pads[i];
        for(const axis of ['x','y','z'])pad[axis]+=(remote[axis]-pad[axis])*blend;
        if(i===frame.seat){
          if(!tennis)pad.x+=(side*(i?-1:1)*.64-pad.x)*.78;
          if(!tennis)pad.z+=((i?-1:1)*Math.max(-1.16,Math.min(-.14,-.73+.44*depth+(view.strike[i]>.25?.45:0)))-pad.z)*.78;
        }
      }
      if(soccer){
        for(const [i,[to,a]] of view.rods.entries()){
          const row=s.rods[i];
          row.x+=(to-row.x)*blend;row.angle=(row.angle||0)+(a-(row.angle||0))*blend;
        }
        s.active=s.rods.filter(r=>r.cpu===second).sort((a,b)=>Math.abs(a.z-s.p.z)-Math.abs(b.z-s.p.z))[0];
      }
      if(view.hit!==lastHit){
        lastHit=view.hit;
        if(frame.scores[match.mine]!==s.score||frame.scores[1-match.mine]!==s.cpu)
          score(frame.scores[match.mine]>s.score);
        else if(!view.delay)sound(view.contact||'hit');
      }
      s.score=frame.scores[match.mine];s.cpu=frame.scores[1-match.mine];
      s.strike=view.strike[match.mine];return;
    }
    if(beat){
      s.turn=Math.max(0,Math.min(4,Math.floor(elapsed/pulseInterval)));
      s.p.x=pulsePosition(s.turn,Math.max(0,elapsed)%pulseInterval);
      s.p.y=1.76;s.p.z=-.62;s.remaining-=dt;
      if(s.score!==frame.scores[match.mine]){
        if(lastBeatScore+1!==lastBeat)streak=0;
        lastBeatScore=lastBeat;
        sound('point');
      }else if(s.turn>lastBeatScore+1&&streak){streak=0;chain.textContent='';}
      s.score=frame.scores[match.mine];return;
    }
    const e=frame.last;
    if(e&&lastEvent!==e.id){
      lastEvent=e.id;pressed=null;shooter=e.seat;
      if(e.miss&&e.seat===match.mine){streak=0;chain.textContent='';}
      s=arcadeMotion(k,sound);s.turn=e.number;
      if(basket&&!e.miss){
        s.clock=e.elapsed;s.p.x=e.x*.65;s.p.y=1.36;s.p.z=-.91;s.fire(e.power,e.flick);
      }else if(darts){
        s.p.x=e.x;s.p.y=e.y+1.65;s.visit=e.visit;s.fire();
      }
    }
    const who=frame.current,attempt=frame.attempt;
    if(match.now()>=frame.ready){
      if(s.shot||s.done||s.delay>0)s=arcadeMotion(k,sound);
      s.turn=attempt;s.clock=Math.max(0,(match.now()-frame.ready)/1000);
      s.step(0,side,depth);
      if(darts){s.left=101-frame.scores[who];s.visit=Math.min(4,Math.floor(attempt/3)+1);}
      if(basket)s.score=frame.scores[who];
    }
    action.disabled=!match.ready;
  }
  function down(){
    if(match&&!match.ready)return;
    if(s.done){streak=rally=0;chain.textContent='';s=arcadeMotion(k,sound);finished=false;return;}
    if(basket||darts){if(!s.shot&&s.delay<=0)pressed=s.clock;return;}
    play();
  }
  function up(){
    if(pressed===null)return;
    if(!darts||s.clock-pressed>=.2)play(s.clock-pressed<.14?.55:s.power);
    pressed=null;s.hold=0;
  }
  action.onpointerdown=e=>{action.setPointerCapture(e.pointerId);down();};
  action.onpointerup=up;action.onpointercancel=()=>pressed=null;
  action.onclick=e=>{if(!e.detail){down();up();}};
  for(const [el,code] of [[left,'ArrowLeft'],[right,'ArrowRight']]){
    el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);held.add(code);};
    el.onlostpointercapture=el.onpointerup=el.onpointercancel=()=>held.delete(code);
    el.hidden=beat;
  }
  const key=e=>{
    const code=({KeyA:'ArrowLeft',KeyD:'ArrowRight',KeyW:'ArrowUp',KeyS:'ArrowDown'})[e.code]??e.code;
    if(document.querySelector('.coach[open],.pad-guide[open]')||!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Space'].includes(code))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.type==='keyup'){held.delete(code);if(code==='Space')up();}
    else if(code==='Space'){if(!e.repeat)down();}else held.add(code);
  };
  for(const event of ['keydown','keyup'])window.addEventListener(event,key,{capture:true,signal:abort.signal});
  window.addEventListener('blur',()=>{held.clear();pressed=null;finger=null;},{signal:abort.signal});
  const surface=dialog.firstChild;
  surface.onpointerdown=e=>{
    if(e.target.closest('button'))return;
    surface.setPointerCapture(e.pointerId);
    finger={id:e.pointerId,x:e.clientX,y:e.clientY,side,depth,at:s.clock};
    if(beat||darts)down();
  };
  surface.onpointermove=e=>{
    if(finger?.id!==e.pointerId)return;
    side=limit(finger.side+(finger.x-e.clientX)*(k==='hockey'?3.12:darts?1.85:2.6)/Math.min(innerWidth,innerHeight));
    depth=limit(finger.depth+(finger.y-e.clientY)*(k==='hockey'?3.68:darts?2.15:3.2)/innerHeight);
  };
  surface.onpointerup=e=>{
    if(finger?.id!==e.pointerId)return;
    const lift=(finger.y-e.clientY)/innerHeight,delta=s.clock-finger.at;
    if(darts)up();
    if(basket&&lift>.14&&delta<.52){
      play(Math.min(1,.18+lift*1.14+Math.max(0,.3-delta)),limit((finger.x-e.clientX)/80));
    }
    finger=null;
  };
  surface.onpointercancel=e=>{if(e.pointerId===finger?.id){finger=null;pressed=null;}};
  function update(){
    const p=s.p;
    if(carriage)carriage.position.x=x+s.rim.x;
    if(ring){ring.scale.setScalar(pressed===null?1.65:1+Math.min(1,Math.abs(s.hold-.72))*.4);}
    ball.position.set(p.x,p.y,p.z);
    ball.visible=!ring||s.shot;
    if(basket&&s.shot)ball.rotation.x=-s.clock*9;
    if(ring){ring.visible=(!match||match.ready)&&!s.shot&&s.delay<=0;ring.position.copy(ball.position);}
    stuck.forEach((o,i)=>{const mark=s.marks[i];o.visible=!!mark;if(mark)o.position.set(mark.x,mark.y,.78);});
    if(shadow)shadow.position.set(p.x,basket?1.048:.893,p.z);
    rods.forEach(({group,shaft},i)=>{
      const row=s.rods[i];group.position.set(row.x,1.03,row.z);group.rotation.x=-row.angle;
      shaft.material=row===s.active?mint:dark;
    });
    paddles.forEach((o,i)=>{
      const pad=s.pads[i];o.position.set(pad.x,tennis?pad.y:.948,pad.z);
      if(tennis)o.rotation.set(1.49+(i?0:depth*.17),0,(i?Math.PI:0)+.36+(!i?s.strike*2:0));
    });
    dots.forEach((o,i)=>{
      const t=(i+1)*.047;
      o.visible=(!match||match.ready)&&!s.shot&&!s.done&&s.delay<=0;
      o.position.set(p.x,1.36+(3.42+2.2*s.power)*t-4.905*t*t,-.91+(1.75+1.14*s.power)*t);
    });
    const tally=match&&table?(second?'Red':'Teal')+' · First to 5':match&&darts?(101-match.state.scores[match.state.current])+' left':table?'You  '+s.score+'   ·   CPU  '+s.cpu:darts?s.left+' left   ·   Visit '+s.visit+'/4   ·   Dart '+(s.marks.length%3+1):
      s.score+' pts   ·   '+Math.min(s.turn+1,5)+' / '+(5);
    if(tally!==info.textContent)info.textContent=tally;
    const status=match&&darts&&match.state.last&&match.now()<match.state.ready-250?(match.state.last.bust?'Bust':match.state.last.value?'Hit':'Miss'):!match&&s.done?(s.won?'Victory':'Try again'):s.remaining>0?s.feedback:'';
    if(call.textContent!==status)call.textContent=status;
    if(!match&&!finished&&s.done){finished=true;flourish(dialog,s.won?'win':'loss');resultMusic?.(s.won?'win':'loss');}
    const text=!match&&s.done?'Play again':label;
    if(action.textContent!==text)action.textContent=text;
  }
  const originalHint=hint.textContent;
  return {
    clearPad(){pressed=null;s.hold=0;hint.textContent=originalHint;},
    gamepad(p){
      const text=(beat?'':'Left stick · ')+(basket||darts?'Hold '+p.glyph(7)+' and release':p.glyph(7)+' '+label);
      if(hint.textContent!==text)hint.textContent=text;
      const gain=darts?1.23:k==='hockey'?4.8:2.9;
      side=limit(side-p.x*p.dt*gain);depth=limit(depth-p.y*p.dt*gain);
      if(p.press)down();
      if(p.release)up();
      return true;
    },
    render(camera,dt){
      if(!document.querySelector('.coach[open],.pad-guide[open]')){
        bank+=Math.min(dt,.1);
        while(bank>=1/120){
          bank-=1/120;
          if(darts)s.hold=pressed===null?0:s.clock-pressed;
          const rate=tennis?44:k==='hockey'?61:darts?122:74;
          side=limit(side+(held.has('ArrowLeft')-held.has('ArrowRight'))/rate);
          depth=limit(depth+(held.has('ArrowUp')-held.has('ArrowDown'))/rate);
          s.power=pressed===null?0:1-Math.abs((s.clock-pressed)*1.23%2-1);
          if(!match||(!table&&!beat&&match.now()<match.state.ready))s.step(1/120,side,depth);
        }
        if(match)online(dt);
        if(!meter.hidden)meter.value=s.power;
      }
      update();
      const portrait=camera.aspect<.8;
      camera.clearViewOffset();
      camera.fov=portrait?68:table?60:basket?56:49;
      if(darts)camera.fov-=Math.min(1,(s.hold||0)*2.5)*(portrait?8:10);
      camera.position.set(x,base+(table?3.75:beat?1.69:basket?2.54:1.86),z+((second?1:-1)*((table?2.26:beat?1.84:darts?2.2:3.24)+(portrait?.83:0))));
      camera.lookAt(x,base+(table?.71:beat?1.5:basket?1.88:1.58),z);
      camera.updateProjectionMatrix();
    },
    dispose(){
      if(carriage)carriage.position.x=x;abort.abort();scene.remove(root);shadow?.material.dispose();root.traverse(o=>o.geometry?.dispose());delete dialog.dataset.sport;dialog.replaceChildren();
    }
  };
}
