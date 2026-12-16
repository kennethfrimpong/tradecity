import {pulse} from './game-touch.js';
import {craft} from './marina-craft.js';
import * as T from 'three';
import {seascape} from './sea-world.js';
import {floatHull,newRun,gates,boatStep,waterY,gateRadius,gateAngle,rivalPath} from './regatta-motion.js';
import {flourish} from './finish-flourish.js';
const tau=Math.PI*2;
export function regatta(scene,dialog,audio,resultMusic,match){
  function passGate(n){
    pulse('step');
    audio()?.feedback?.('streak',{step:1+(n-1)%5,finish:n===gates.length,call:n===gates.length?'boat-finish':null});
  }
  const sea=seascape(),root=new T.Group(),path=rivalPath();sea.scene.add(root);
  const paint=c=>new T.MeshStandardMaterial({color:c,roughness:.36,metalness:.13});
  const pearl=paint(0xfbf4de),ink=paint(0x111a2c),red=paint(0xe94918),blue=paint(0x05b5c2);
  const gold=new T.MeshBasicMaterial({color:0xffd637});
  function add(parent,geo,mat,x,y,z){
    const mesh=new T.Mesh(geo,mat);parent.add(mesh);mesh.position.set(x,y,z);return mesh;
  }
  const box=(o,m,x,y,z,a,b,c)=>add(o,new T.BoxGeometry(a,b,c),m,x,y,z);
  const oval=(o,m,x,y,z,a,b,c)=>{const g=add(o,new T.SphereGeometry(1,16,10),m,x,y,z);g.scale.set(a,b,c);return g;};
  const me=craft(root,blue,pearl,ink,red),bot=craft(root,red,pearl,ink,red);
  const others=match?.state.names.map((_,i)=>i===match.mine?null:craft(root,[red,gold,pearl,ink,blue,red][i],pearl,ink,red));
  if(match)bot.vessel.visible=false;
  const markers=gates.map((g,i)=>[-1,1].map(side=>{
    const a=gateAngle(i);
    const x=g.x+side*Math.sin(a)*gateRadius,z=g.z-side*Math.cos(a)*gateRadius;
    const o=new T.Group();root.add(o);o.position.set(x,0,z);
    add(o,new T.CylinderGeometry(.54,1.24,3.4,16),side<0?blue:red,0,1,0);
    o.cap=add(o,new T.CylinderGeometry(.42,.54,.88,16),pearl,0,3.1,0);
    return o;
  }));
  const marker=add(root,new T.ConeGeometry(1.64,2.65,5),gold,0,3,0);marker.rotation.z=Math.PI;
  const foam=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 f;void main(){
      f=uv-.5;vec4 eye=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
      eye.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[2].z);
      gl_Position=projectionMatrix*eye;
    }`,
    fragmentShader:`varying vec2 f;void main(){
      float a=fract(sin(dot(floor(f*32.),vec2(11.8,47.1)))*4823.72);
      gl_FragColor=vec4(.94,1.,1.,(1.-smoothstep(.02,.48,length(f)))*(.25+.6*a));
    }`
  }),112);foam.renderOrder=3;root.add(foam);
  const shark=new T.Group();root.add(shark);
  const slate=paint(0x384956);
  oval(shark,slate,0,-.29,.11,.61,.47,2.65);
  oval(shark,pearl,0,-.50,.32,.56,.36,2.37);
  const fin=new T.Shape();
  fin.moveTo(-.58,0);fin.quadraticCurveTo(-.38,.6,-.61,1.28);
  fin.quadraticCurveTo(.24,.92,.6,0);fin.closePath();
  const blade=new T.ExtrudeGeometry(fin,{depth:.047,bevelSize:.035,bevelThickness:.02,bevelSegments:3});
  add(shark,blade,slate,-.02,.016,0).rotation.y=-Math.PI/2;
  const tail=add(shark,blade,slate,0,-.46,-2.24);tail.scale.set(.67,.85,.63);
  const ripple=add(shark,new T.RingGeometry(.91,1,50),new T.MeshBasicMaterial({color:0xf6ffff,transparent:true,opacity:.6,side:T.DoubleSide}),0,.07,0);
  ripple.rotation.x=-Math.PI/2;
  let warned=false,hit=false;
  const tmp=new T.Object3D(),wake=[];
  function spray(s,splash){
    for(let i=0;i<(splash?64:2);i++){
      const side=i%2?1:-1,angle=s.heading+Math.PI+side*(.63+Math.random()*.94);
      wake.push({x:s.x-1.12*Math.cos(s.heading)-side*.78*Math.sin(s.heading),z:s.z-1.12*Math.sin(s.heading)+side*.78*Math.cos(s.heading),a:splash?i*2.4:angle,t:0,v:splash?4+i%5:1.2+Math.random()*Math.min(4.4,.21*s.v)});
    }
  }
  const abort=new AbortController(),held=new Set();
  dialog.dataset.sport='gallery';
  dialog.innerHTML='<section class="sport-scene"><div class="sport-top"><div><strong id="park-event-title">East Beach</strong><span></span><label>Grip <progress max="1"></progress></label></div><button class="mode">Free ride</button><button>Leave</button></div><div class="sport-call"></div><div class="sport-bottom"><div class="sport-help"></div><div class="sport-keys"><button>‹</button><button>›</button><button>Brake</button><button class="go">Gas</button></div></div></section>';
  const [mode,exit,...buttons]=dialog.querySelectorAll('button'),find=q=>dialog.querySelector(q);
  exit.onclick=()=>dialog.close();
  dialog.firstChild.dataset.activity='boat';
  buttons[0].setAttribute('aria-label','Steer left');buttons[1].setAttribute('aria-label','Steer right');
  buttons.forEach((button,i)=>button.dataset.drive=['left','right','brake','gas'][i]);
  const codes=['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'];
  let s=newRun(),running=false,delay=0,ending=false,padX=0,padGas=false,padBrake=false,padGlyph=false;
  const change=free=>{
    s=newRun(free);delay=0;running=free;warned=hit=false;ending=false;first=true;wake.length=0;held.clear();buttons[3].textContent='Gas';
    mode.textContent=free?'Race':'Free ride';
  };
  mode.hidden=!!match;
  mode.onclick=()=>{if(!match)change(!s.free);};
  let motor;
  function engine(){
    const a=audio();
    if(!a||s.end||!running){
      if(motor){motor.g.disconnect();motor.o.stop();motor=null;}
      return;
    }
    const {context:c,bus}=a,t=c.currentTime;
    if(!motor){
      const g=c.createGain(),filter=c.createBiquadFilter(),o=c.createOscillator();
      o.type='sawtooth';filter.type='lowpass';g.gain.value=0;
      o.connect(filter).connect(g).connect(bus);o.start();motor={g,o,filter};
    }
    motor.g.gain.setTargetAtTime(.044+.046*s.rpm,t,.068);
    motor.o.frequency.setTargetAtTime(42+44*s.rpm+2.5*s.v+3*s.heave,t,.048);
    motor.filter.frequency.setTargetAtTime(148+8*s.v+95*s.rpm,t,.066);
  }
  function press(code){
    if(!match&&code==='ArrowUp'&&s.end&&s.coast>2)change(s.free);
    if(code==='ArrowUp')running=true;
    held.add(code);
  }
  buttons.forEach((b,i)=>{
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press(codes[i]);};
    b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>held.delete(codes[i]);
  });
  function key(e){
    const code=({KeyW:'ArrowUp',KeyS:'ArrowDown',KeyA:'ArrowLeft',KeyD:'ArrowRight',Space:'ArrowDown'})[e.code]??e.code;
    if(!codes.includes(code)||document.querySelector('.coach[open],.pad-guide[open]'))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.type==='keyup')held.delete(code);else if(!e.repeat)press(code);
  }
  for(const name of ['keydown','keyup'])window.addEventListener(name,key,{capture:true,signal:abort.signal});
  window.addEventListener('blur',()=>held.clear(),{signal:abort.signal});
  const chase=new T.Vector3(),eye=new T.Vector3(),focus=new T.Vector3();
  let first=true,tick=0,pan=0;
  const set=(q,v)=>{const el=find(q);if(el.textContent!==v)el.textContent=v;};
  return {ocean:sea.scene,
    clearPad(){padX=0;padGas=padBrake=padGlyph=false;},
    gamepad(p){
      padGlyph=p.glyph;padX=p.x;padBrake=p.brake;padGas=p.held;
      if(!match&&p.down(3))mode.click();
      if(p.press){press('ArrowUp');held.delete('ArrowUp');}
      return true;
    },
    render(camera,dt){
    dt=Math.min(.075,dt);tick+=dt;
    if(match){
      const boats=match.state.boats,local=boats[match.mine];
      match.drive(padX||held.has('ArrowRight')-held.has('ArrowLeft'),0,false,!!(padGas||held.has('ArrowUp')),!!(padBrake||held.has('ArrowDown')));
      running=match.now()>=match.state.start;
      if(s.gate<local.gate)passGate(local.gate);
      const blend=first?1:1-Math.exp(-dt*16),age=Math.min(.1,Math.max(0,(match.now()-match.state.time)/1000));
      const smooth={};
      for(const key of ['x','y','z','heading','pitch','roll','v','turn','rpm']){
        const lead=key==='x'?local.v*Math.cos(local.heading)*age:key==='z'?local.v*Math.sin(local.heading)*age:0;
        smooth[key]=s[key]+(local[key]+lead-s[key])*blend;
      }
      Object.assign(s,local,smooth);
      others.forEach((entry,i)=>{
        if(!entry)return;
        const peer=boats[i],mesh=entry.vessel;
        mesh.visible=!match.state.offline[i];
        mesh.position.lerp(focus.set(peer.x+peer.v*age*Math.cos(peer.heading),peer.y,peer.z+peer.v*age*Math.sin(peer.heading)),blend);
        mesh.rotation.set(-peer.pitch,Math.PI/2-peer.heading,peer.roll,'YXZ');
        entry.rider.visible=peer.end!=='fall';
      });
    }else if(running&&!document.querySelector('.coach[open],.pad-guide[open]'))delay+=dt;
    while(delay>=1/90){
      delay-=1/90;const n=s.gate;
      boatStep(s,1/90,padX||held.has('ArrowRight')-held.has('ArrowLeft'),padGas||held.has('ArrowUp'),padBrake||held.has('ArrowDown'));
      if(s.gate>n)passGate(s.gate);
    }
    const fall=s.end==='fall',u=Math.min(1,s.coast);
    if(s.end&&!ending){
      ending=true;
      if(fall){spray(s,true);audio()?.play('game-pool-break',{gain:.36,rate:.61});}
      if(!match){flourish(dialog,s.end==='win'?'win':'loss');resultMusic?.(s.end==='win'?'win':'loss');}
    }
    const c=Math.cos(s.heading),d=Math.sin(s.heading);
    if(!match&&!running){s.waveOffset+=dt;floatHull(s,dt,s.waveOffset);}
    const t=s.time+s.coast+s.waveOffset,waterClock=t;
    engine();sea.update(s,waterClock);
    const a=s.hunter;
    shark.visible=a.active&&!s.end;
    if(shark.visible){
      const age=t-s.waveOffset-a.since;
      const dive=a.phase==='stalk'?Math.max(0,1-age*2):Math.max(0,age-1.46);
      shark.position.set(a.x,waterY(a.x,a.z,t)-dive*1.48,a.z);
      shark.rotation.y=Math.PI/2-a.heading+.057*Math.sin(t*8);
      tail.rotation.y=-Math.PI/2+.53*Math.sin(t*8);
      ripple.scale.set(.53+age%1,1.57+age%1,1);
      ripple.material.opacity=(1-age%1)*.67;
      if(!warned){warned=true;audio()?.play('game-pool-cushion',{rate:.61,gain:.7});}
      if(a.hit&&!hit){hit=true;spray(s,true);audio()?.play('game-pool-break',{rate:.7,gain:.45});}
    }else warned=hit=false;
    const rival=path(s.time+s.coast);
    bot.vessel.visible=!match&&!s.free;
    bot.vessel.position.set(rival.x,waterY(rival.x,rival.z+7,t)+.12,rival.z+7);
    bot.vessel.rotation.set(.082*Math.sin(t*3),Math.PI/2-rival.heading,.078*Math.cos(t*2),'YXZ');
    me.vessel.position.set(s.x,s.y,s.z);
    me.vessel.rotation.set(-s.pitch,Math.PI/2-s.heading,s.roll,'YXZ');
    if(fall){
      const X=s.fallX-2.5*Math.sin(s.fallYaw),Z=s.fallZ+2.5*Math.cos(s.fallYaw);
      me.vessel.updateMatrixWorld();
      me.rider.position.set(X,waterY(X,Z,t)-.44,Z);
      me.vessel.worldToLocal(me.rider.position);
      me.rider.position.lerpVectors(tmp.position.set(0,.61,-.53),me.rider.position,u);
      me.rider.position.y+=Math.sin(u*Math.PI)*1.34;
    }else me.rider.position.set(0,.61,-.53);
    me.rider.rotation.z=fall?-.68*Math.sin(u*Math.PI):-s.turn*.17;
    if(s.v>1&&!fall)spray(s,false);
    let count=0;
    for(let i=wake.length-1;i>=0;i--){
      const w=wake[i];w.t+=dt;
      if(w.t>.82||count>=112){wake.splice(i,1);continue;}
      const x=w.x+w.t*w.v*1.7*Math.cos(w.a),z=w.z+w.t*w.v*1.7*Math.sin(w.a);
      tmp.position.set(x,waterY(x,z,t)+.055+Math.max(0,w.v*w.t-8*w.t*w.t),z);
      tmp.scale.set(.49+.36*w.t,.064,.52+.44*w.t).multiplyScalar(1-w.t/.83);tmp.updateMatrix();foam.setMatrixAt(count++,tmp.matrix);
    }
    foam.count=count;foam.instanceMatrix.needsUpdate=true;foam.frustumCulled=false;
    const goal=gates[s.gate%gates.length];
    markers.forEach((pair,i)=>pair.forEach(o=>{
      o.visible=!s.free;o.cap.material=i===s.gate?gold:pearl;
      o.position.y=waterY(o.position.x,o.position.z,waterClock);
    }));
    marker.visible=!s.free&&!s.end;marker.position.set(goal.x,5.3+.32*Math.sin(tick*4),goal.z);
    const angle=Math.atan2(goal.z-s.z,goal.x-s.x)-s.heading;
    const turn=Math.atan2(Math.sin(angle),Math.cos(angle));
    set('span',(s.free?'Free ride':Math.min(s.gate+1,gates.length)+' / '+gates.length)+' · '+Math.round(s.v*3.6)+' km/h');
    find('progress').value=s.grip;
    set('.sport-call',fall?'Overboard':s.end?match?'Finished':s.end==='win'?'Victory':'Rival wins':a.active&&a.phase==='charge'?'Dodge!':s.grip<.46?'Ease off!':'');
    set('.sport-help',s.end?(s.free?'Free ride':s.time.toFixed(2)+(match?' s · Waiting for racers':' s · Rival 84 s')):a.active&&a.phase==='stalk'?(a.side<0?'‹ Shark on left':'Shark on right ›'):!running?padGlyph?padGlyph(7)+' gas · '+padGlyph(6)+' brake'+(match?'':' · '+padGlyph(3)+' free ride'):(matchMedia('(pointer:fine)').matches?'WASD / arrows · Space to brake':'Hold Gas to start'):s.free?
      (Math.abs(s.z)>710||s.x>1160?'Return to the coast':'Shore · '+Math.round(s.x+88)+' m'):
      (turn>.15?'Turn right ›':turn<-.15?'‹ Turn left':'Straight')+' · '+Math.round(Math.hypot(goal.x-s.x,goal.z-s.z))+' m');
    if(!match&&s.coast>2&&buttons[3].textContent!=='Retry')buttons[3].textContent='Retry';
    const portrait=camera.aspect<.8;
    const back=fall?5.8:(portrait?7.35:8.05)+.071*s.v;
    const X=fall?s.fallX:s.x,Z=fall?s.fallZ:s.z;
    const drift=(portrait?.35:1)*(running?s.turn*1.58:1.95+.94*Math.sin(t*.57));
    eye.set(X-c*back+d*drift,(fall?2.25:3.17+s.v*.044)+s.y*.43,Z-d*back-c*drift);
    chase.lerp(eye,first?1:1-Math.exp(-dt*8));camera.position.copy(chase);first=false;
    camera.clearViewOffset();camera.far=1450;camera.fov=(camera.aspect<.8?73:57)+s.v*.24;
    pan+=((shark.visible&&a.phase==='stalk'?(portrait?.62:1.24)*a.side:0)-pan)*(1-Math.exp(-dt*3.8));
    camera.lookAt(focus.set(X+c*(fall?0:4)-d*pan,.62+s.y*.34,Z+d*(fall?0:4)+c*pan));camera.updateProjectionMatrix();
  },dispose(){
    running=false;engine();abort.abort();sea.dispose();foam.dispose();
    for(const m of [pearl,red,ink,blue,gold])m.dispose();delete dialog.dataset.sport;dialog.replaceChildren();
  }};
}
