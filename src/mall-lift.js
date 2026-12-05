import * as THREE from 'three';
import { floorNumber, lift, mallLevels, mallName } from './mall-layout.js';

const {lerp,smoothstep}=THREE.MathUtils;
const metal=new THREE.MeshStandardMaterial({color:0xa4a095,metalness:.61,roughness:.41});
const frame=new THREE.MeshStandardMaterial({color:0x34554f,metalness:.36,roughness:.49});
const warm=new THREE.MeshStandardMaterial({color:0xffe5b1,emissive:0xffcd7d,emissiveIntensity:.75});
const insidePanel=new THREE.MeshStandardMaterial({color:0x9b7f55,roughness:.63});
const doorStop=.95;

export function buildMallLift(b,m,scene,sign){
  const h=12.10,z=lift.front;
  const width=lift.right-lift.left;
  b.wall(lift.left+.062,h/2,lift.z,.127,h,2.55,m.glass);
  b.wall(lift.right-.062,h/2,lift.z,.127,h,2.55,m.glass);
  b.wall(lift.x,h/2,lift.back-.044,width,h,.115,m.blue);
  for(const x of [lift.left+.077,lift.right-.077]){
    b.box(x,h/2,z,.16,h,.16,frame);
    b.box(x,h/2,lift.back,.16,h,.16,frame);
  }
  for(const level of mallLevels){
    const y=level.y;
    b.box(lift.x,y+2.22,z,width,.29,.27,frame);
    b.box(lift.x-1.14,y+1.13,z,.19,2.26,.28,frame);
    b.box(lift.x+1.14,y+1.13,z,.19,2.26,.28,frame);
    // The doors also stop the follow camera, so it never ends up inside the shaft behind them.
    b.block(lift.x,z,width,.14,y-.02,y+2.40,true);
    b.floor(lift.x,z-.185,2.30,.53,y+.018,m.silver,.16);
    b.box(lift.x+1.34,y+1.11,z-.04,.16,.36,.071,frame);
    b.box(lift.x+1.34,y+1.208,z-.082,.079,.067,.01,warm,{shadow:false});
    const label=sign.wayfinding('LIFT  ·  '+level.mark,500,200);
    b.mesh(new THREE.PlaneGeometry(1.03,.41),label,lift.x,y+2.51,z-.15,{rotation:[0,Math.PI,0],shadow:false});
    for(let i=-5;i<=5;i++)b.box(lift.x+i*.20,y+.026,z-.26,.085,.008,.026,m.iron,{shadow:false});
  }
  const doors=mallLevels.map(level=>{
    const set=new THREE.Group();
    set.position.set(lift.x,level.y,lift.front);
    scene.add(set);
    return [-1,1].map(side=>{
      const panel=new THREE.Mesh(new THREE.BoxGeometry(1.005,2.061,.077),metal);
      panel.position.set(side*.509,1.032,0);
      set.add(panel);
      return panel;
    });
  });
  const cab=new THREE.Group();
  scene.add(cab);
  cab.position.set(lift.x,0,lift.z);
  const box=(material,x,y,z,w,h,d)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
    mesh.position.set(x,y,z);cab.add(mesh);
  };
  box(m.insideTile,0,-.053,0,2.05,.105,2.08);
  box(frame,0,2.19,0,2.05,.12,2.13);
  box(warm,0,2.116,-.08,1.22,.023,.63);
  box(insidePanel,0,1.06,1.02,2.07,2.14,.092);
  for(const sign of [-1,1]){
    box(m.glass,sign*1.011,1.36,0,.051,1.52,2.06);
    box(metal,sign*.991,.89,.02,.066,.073,1.83);
    box(frame,sign*1.018,.232,0,.109,.48,2.10);
  }
  return {
    update(height,openFloor=-1,amount=0){
      cab.position.y=height;
      for(const [index,panels] of doors.entries()){
        const opening=openFloor===index?amount:0;
        for(let i=0;i<panels.length;i++)panels[i].position.x=(i?1:-1)*(.510+opening*doorStop);
      }
    },
  };
}

export function createMallLift({visual,player,dialog,position,resetInputs,onClose}) {
  let parked=0, journey=null;
  const title=level=>mallLevels[level].name;
  const atLobby=()=>Math.hypot(player.x-lift.lobby[0],player.z-lift.lobby[1])<1.32
    && Math.abs(player.y-mallLevels[floorNumber(player.y)].y)<.33;
  const info=()=>journey?{phase:journey.phase,from:journey.from,to:journey.to}:{phase:'idle',floor:parked};
  function request(to){
    const from=floorNumber(player.y);
    if(journey||!atLobby()||from===to||!mallLevels[to])return false;
    resetInputs();
    player.vx=player.vz=0;
    journey={from,to,phase:parked===from?'open':'call',time:0,x:player.x,z:player.z,heading:player.yaw};
    return true;
  }
  function open(){
    if(!atLobby()||journey)return;
    const from=floorNumber(player.y);
    dialog.innerHTML=`<header class="atlas-head"><div><small>${mallName}</small><h1>Lift</h1></div><button class="district-close" data-close aria-label="Close lift">×</button></header>
      <div class="lift-options">${mallLevels.slice().reverse().map(l=>`<button type="button" data-floor="${l.number}" ${l.number===from?'disabled':''}><b>${l.mark}</b><span>${title(l.number)}${l.number===from?'<small>You are here</small>':''}</span></button>`).join('')}</div>`;
    resetInputs();
    dialog.showModal();
    dialog.querySelector('button[data-floor]:not([disabled])')?.focus();
  }
  dialog.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-close'))dialog.close();
    if(button.dataset.floor!==undefined&&request(Number(button.dataset.floor)))dialog.close();
  });
  dialog.addEventListener('close',onClose);

  function turnToward(yaw,dt){
    const delta=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
    player.yaw+=delta(yaw-player.yaw)*(1-Math.exp(-dt*3.3));
    player.facing+=delta(yaw-player.facing)*(1-Math.exp(-dt*5.7));
  }

  function tick(dt){
    if(!journey)return 0;
    const trip=journey;
    trip.time+=dt;
    const y0=mallLevels[trip.from].y, y1=mallLevels[trip.to].y;
    let moved=0;
    function place(x,y,z){
      moved+=Math.hypot(x-player.x,z-player.z);
      position(x,y,z);
    }
    const next=phase=>{trip.phase=phase;trip.time=0;};
    const t=trip.time;
    if(trip.phase==='call'){
      const duration=.63+.55*Math.abs(parked-trip.from);
      visual.update(lerp(mallLevels[parked].y,y0,smoothstep(t,0,duration)));
      if(t>=duration){parked=trip.from;next('open');}
    }else if(trip.phase==='open'){
      turnToward(Math.PI,dt);
      visual.update(y0,trip.from,smoothstep(t,0,.57));
      if(t>=.57)next('enter');
    }else if(trip.phase==='enter'){
      turnToward(Math.PI,dt);
      const p=smoothstep(t,0,1.65);
      place(lerp(trip.x,lift.x,p),y0,lerp(trip.z,lift.z,p));
      if(p===1)next('close');
    }else if(trip.phase==='close'){
      visual.update(y0,trip.from,1-smoothstep(t,0,.55));
      if(t>=.55)next('ride');
    }else if(trip.phase==='ride'){
      const duration=1.10+1.10*Math.abs(trip.to-trip.from);
      const y=lerp(y0,y1,smoothstep(t,0,duration));
      visual.update(y);place(lift.x,y,lift.z);
      turnToward(0,dt);
      if(t>=duration){parked=trip.to;next('arrive');}
    }else if(trip.phase==='arrive'){
      turnToward(0,dt);
      visual.update(y1,trip.to,smoothstep(t,0,.58));
      if(t>=.58)next('leave');
    }else if(trip.phase==='leave'){
      const p=smoothstep(t,0,1.52);
      // Step well clear of the doors so the camera has room behind you.
      place(lift.x,y1,lerp(lift.z,lift.lobby[1]-1.2,p));
      if(p===1)next('finish');
    }else{
      visual.update(y1,trip.to,1-smoothstep(t,0,.46));
      if(t>=.46){journey=null;visual.update(y1);}
    }
    return moved;
  }
  return { open,near:atLobby,request,tick,info,busy:()=>Boolean(journey),
    status:()=>journey?(journey.phase==='call'?'Lift on its way':journey.phase==='leave'||journey.phase==='finish'?title(journey.to):'Lift to '+title(journey.to)):''
  };
}
