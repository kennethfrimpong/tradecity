import {meal,discardMeal} from './wura-food.js';
import * as T from 'three';
import {actor} from './visit-people.js';
import {dressStreetPerson} from './street-wardrobe.js';
import {arm} from './character-poses.js';
import {places,menu,bites,water,biteDuration} from './wura-tables.js';

const {smoothstep:step,lerp,damp}=T.MathUtils;
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const metal=new T.MeshStandardMaterial({color:0xf4bd71,metalness:.62,roughness:.25});
const white=new T.MeshStandardMaterial({color:0xfff7ea,roughness:.29});
const rim=new T.MeshStandardMaterial({color:0xac1228,roughness:.38});
const sphere=new T.SphereGeometry(1,12,9),rod=new T.CylinderGeometry(1,1,1,16);
const glaze=new T.MeshStandardMaterial({color:0x89e4ff,transparent:true,opacity:.69,roughness:.15});
// A broad flat well keeps the serving leaf clear of the porcelain as it
// rises to the rim, including the lower-detail mesh at other tables.
const bowl=new T.LatheGeometry([[0,0],[.11,0],[.14,.01],[.16,.024],[.158,.027],
  [.147,.021],[.132,.012],[.12,.009],[0,.009]].map(a=>new T.Vector2(...a)),48);
const lip=new T.TorusGeometry(.158,.0018,6,48).rotateX(Math.PI/2);
const stripe=new T.TorusGeometry(.152,.0017,6,48).rotateX(Math.PI/2);
function mesh(parent,geo,mat,x,y,z,w=1,h=1,d=1){
  const object=new T.Mesh(geo,mat);
  object.position.set(x,y,z);object.scale.set(w,h,d);
  parent.add(object);return object;
}
// Use the same recipe and UVs as the menu, with fewer vertices at table distance.
function serving(item,drink){
  const group=new T.Group(),dish=new T.Group(),portion=new T.Group();
  if(item!==water){
    group.add(dish);
    mesh(dish,bowl,white,0,0,0);mesh(dish,lip,metal,0,.027,0);mesh(dish,stripe,rim,0,.024,0);
    const food=meal(menu[item],false);
    food.scale.setScalar(.126);food.position.y=.011;
    // The folded leaf remains on the plate when a diner takes a bite.
    for(const part of [...food.children])if(part.name!=='liner')portion.add(part);
    food.add(portion);dish.add(food);
  }
  const bottle=new T.Group();group.add(bottle);
  bottle.visible=item===water||drink;
  if(bottle.visible){
    mesh(bottle,rod,glaze,0,.081,0,.031,.155,.031);
    mesh(bottle,sphere,glaze,0,.157,0,.031,.024,.031);
    mesh(bottle,rod,metal,0,.186,0,.015,.022,.015);
    mesh(bottle,rod,white,0,.096,0,.032,.045,.032);
    mesh(bottle,rod,rim,0,.086,0,.0325,.009,.0325);
  }
  const utensil=new T.Group();
  mesh(utensil,rod,metal,0,0,.01,.005,.13,.005).rotation.x=Math.PI/2;
  mesh(utensil,sphere,metal,0,0,-.063,.018,.004,.026);
  const mouthful=mesh(utensil,sphere,rim,0,.008,-.063,.015,.009,.018);
  utensil.visible=false;
  return {group,dish,portion,food:portion.parent,bottle,utensil,mouthful};
}
const reach=new WeakMap();
function arms(person){
  if(!person?.body?.getObjectByName('RightHand'))return;
  if(!reach.has(person))reach.set(person,{right:arm(person,'Right'),left:arm(person,'Left'),
    head:person.body.getObjectByName('Head'),spine:person.body.getObjectByName('Spine1'),
    leftHand:person.body.getObjectByName('LeftHand')});
  return reach.get(person);
}
const origin=vec(),target=vec(),hand=vec(),mouth=vec();
function eat(person,plate,place,order,t){
  const rig=arms(person);
  const age=t-order.actionAt;
  const sip=order.action==='sip',progress=age/biteDuration;
  const up=step(progress,.18,.49)*(1-step(progress,.63,.92));
  const lift=step(progress,.04,.19)*(1-step(progress,.9,1));
  const eating=!sip&&progress>=0&&progress<1;
  const portion=1-(order.bites-(eating&&progress<.34?1:0))/bites;
  plate.portion.visible=portion>0;
  plate.portion.scale.setScalar(Math.cbrt(Math.max(0,portion)));
  plate.utensil.visible=Boolean(rig&&eating);
  const s=place.s,{x,z}=place.table;
  if(!rig||!lift)return;
  if(rig.spine)rig.spine.rotation.x+=lift*.18;
  if(rig.head)rig.head.rotation.x+=lift*(sip?-.09:.14)*(1-up*.63);
  rig.head.getWorldPosition(mouth);mouth.z-=s*.106;mouth.y+=.038;
  origin.set(x+s*.135,.912,z+s*.39);
  if(sip)origin.set(x+s*.236,.925,z+s*.158);
  target.set(x+s*.061,mouth.y-.107,mouth.z-s*.112);

  hand.lerpVectors(origin,target,up);hand.y+=.075*Math.sin(up*Math.PI);
  rig.right(hand,lift);
  if(eating){
    plate.utensil.position.copy(hand);plate.utensil.position.z-=s*.039;plate.utensil.rotation.set(0,s<0?Math.PI:0,0);
    plate.utensil.rotateX(lerp(-.75,.69,up));
    plate.mouthful.visible=progress>.18&&progress<.55;
  }else if(plate.bottle.visible){
    plate.bottle.position.copy(hand).sub(plate.group.position);
    plate.bottle.position.y-=.087;
    plate.bottle.rotation.x=s*.99*up;
  }
}
const stemGlass=new T.LatheGeometry([[0,0],[.04,0],[.04,.005],[.006,.01],[.005,.074],
  [.031,.087],[.043,.114],[.043,.18],[.04,.18],[.04,.114],[.028,.091],[0,.082]].map(v=>new T.Vector2(...v)),24);
const glassMat=new T.MeshStandardMaterial({color:0xfff7e9,transparent:true,opacity:.3,roughness:.18,depthWrite:false});
const fillMat=new T.MeshStandardMaterial({color:0xb63322,roughness:.18});
const glassTrim=new T.TorusGeometry(.042,.0024,6,20).rotateX(Math.PI/2);
function glassware(scene){
  const rack=new T.Group();scene.add(rack);
  const glasses=places.map(p=>{
    const glass=new T.Group();rack.add(glass);
    mesh(glass,stemGlass,glassMat,0,0,0);
    mesh(glass,rod,fillMat,0,.115,0,.038,.051,.038);
    mesh(glass,glassTrim,metal,0,.18,0);
    return glass;
  });
  return {rack,glasses};
}
function raiseGlass(person,p,glass,t,toast,audio){
  const elapsed=(t-toast)/2250;
  const lift=step(elapsed,0,.2)*(1-step(elapsed,.84,1));
  const toward=step(elapsed,.17,.45)*(1-step(elapsed,.64,.91));
  const {x,z}=p.table;
  const s=p.s;
  glass.position.set(x-s*(.288-.204*toward),.804+.31*toward,z+s*(.144-.084*toward));
  glass.rotation.x=-s*.16*toward;
  if(!lift||!person)return;
  const r=arms(person);
  if(r?.spine)r.spine.rotation.x+=(.16+.21*toward)*lift;
  hand.copy(glass.position);hand.y+=.083;hand.z+=s*.087;
  r?.left(hand,lift);
  // Shorter rigs reach their limit before the target. Keep the stem in
  // their fingers all the way through the toast, then set the base down.
  if(r?.leftHand&&toward){
    r.leftHand.getWorldPosition(target);
    glass.position.addScaledVector(target.sub(hand),toward);
  }
  if(toward>.96&&glass.userData.toast!==toast){
    glass.userData.toast=toast;
    audio.cueAt('serve',x,z,{gain:.32,reach:4,rate:1.49});
  }
}
function hotPlate(){
  const geo=new T.BufferGeometry();
  const data=new T.BufferAttribute(new Float32Array(42),3);geo.setAttribute('position',data);
  const steam=new T.Points(geo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying float alpha;void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      alpha=sin(clamp((position.y-.04)/.24,0.,1.)*3.1416);
      gl_PointSize=clamp(48./max(.1,-p.z),2.,48.);
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader:`varying float alpha;void main(){
      gl_FragColor=vec4(1.,.93,.85,.12*alpha*(1.-smoothstep(.0,.5,distance(gl_PointCoord,vec2(.5)))));
    }`
  }));
  steam.frustumCulled=false;
  return {steam,update(time){
    for(let i=0;i<14;i++){
      const height=(time*.00066+i*.235)%1;
      data.setXYZ(i,.055*Math.sin(i*4)+.028*height*Math.sin(time*.004+i),.04+.24*height,.046*Math.cos(i));
    }
    data.needsUpdate=true;
  }};
}
const up=vec(0,1,0);
export function tableService(scene,audio,remote,playerAvatar){
  const trays=new Map(),staff=new Map(),rig={position:vec(),target:vec(),up,far:19,fov:59};
  const {rack,glasses}=glassware(scene);
  let active,view,lastPlace,focus=0;
  function attendant(side){
    if(staff.has(side))return staff.get(side);
    staff.set(side,null);
    actor(scene,side===1?'customer':'neighbor','Idle',{gait:'stroll'}).then(person=>{
      dressStreetPerson(person,{top:'#fff6de',bottom:'#321b22',apron:'#90142c',hair:side===1?'braids':'crop'});
      person.group.visible=false;staff.set(side,person);
    }).catch(e=>console.warn('Dining attendant unavailable',e));
  }
  function camera(aspect,dt){
    if(!active){lastPlace=null;return;}
    const p=active,t=p.table;
    if(lastPlace!==p){focus=view;lastPlace=p;}
    focus=damp(focus,view,5,dt);
    const portrait=aspect<.9;
    const distance=portrait?3.06:2.27;
    const d=lerp(distance,portrait?2.26:1.34,focus);
    rig.position.set(t.x-t.side*d,lerp(1.53,1.67,focus),t.z+p.s*lerp(.32,.49,focus));
    rig.target.set(t.x,lerp(portrait?.96:.9,.8,focus),t.z-p.s*.025);
    rig.fov=portrait?72:aspect>2?50:46;
    return rig;
  }
  function service(plate,p,o,t,dt){
    const {x,z,side}=p.table;
    const waiter=attendant(side);
    const handover=step(t,o.served-890,o.served);
    const carried=t>=o.pick&&t<o.served;
    const distance=o.served-o.pick-1980,start=o.pick+980;
    const approach=step(t,start,start+distance),back=step(t,o.served+680,o.end-160);
    const progress=approach-back;
    const handZ=z+p.s*.31;
    // Approach from the outer aisle. The seated camera and centre walkway
    // stay clear even when the two attendants pass one another.
    const bendAround=step(progress,0,.39);
    const lane=side<0?-4.32:4.62;
    const wx=lerp(side<0?-2.26:3.49,lane,bendAround)-side*.12*step(progress,.8,1);
    const wz=lerp(-4.12,handZ-.092*p.s,step(progress,.22,1));
    const turn=step(t,o.pick+265,start+120);
    const heading=side*(-Math.PI*.5*turn-Math.PI*.5*step(progress,.16,.44)-Math.PI*.5*step(progress,.76,1));
    const comingBack=side*Math.PI*.5*(1-step(progress,0,.35))*step(progress,0,.12);
    const yaw=t<o.served?heading:lerp(-side*1.5*Math.PI,-side*2*Math.PI+comingBack,step(t,o.served+240,o.served+890));
    const carryY=1.05+.02*turn+.012*Math.sin(t*.011)*Math.sin(progress*Math.PI);
    const dx=lerp(wx-Math.sin(yaw)*.392,x,handover);
    const dz=lerp(wz-Math.cos(yaw)*.392,handZ,handover);
    const dy=lerp(carryY,.817,handover)+.048*Math.sin(handover*Math.PI);
    plate.group.visible=t>=o.pick;
    if(plate.heat){
      plate.heat.steam.visible=t>=o.pick&&t<o.served+29000&&o.bites<bites;
      if(plate.heat.steam.visible)plate.heat.update(t);
    }
    if(plate.tray)plate.tray.visible=carried;
    if(carried&&!plate.tray){
      plate.tray=mesh(plate.group,rod,metal,0,-.012,0,.22,.015,.22);
    }
    if(plate.tray)plate.tray.scale.x=plate.tray.scale.z=.22*(1-handover);
    plate.group.position.set(dx,dy,dz);
    plate.bottle.rotation.set(0,0,0);
    plate.bottle.position.set(p.s*lerp(.131,.254,handover),-.024*handover,-p.s*.133*handover);
    if(o.item===water)plate.bottle.position.x*=handover;
    if(waiter&&t>=o.pick-360&&t<o.end){
      const actor=waiter.group;
      actor.visible=true;actor.position.set(wx,0,wz);actor.rotation.y=yaw;
      const speed=waiter.last?Math.min(1.92,Math.hypot(wx-waiter.last.x,wz-waiter.last.z)/Math.max(.001,dt)):0;
      waiter.last={x:wx,z:wz};
      waiter.animate(dt,speed,0,0,.19,carried);
      const bend=step(t,o.served-875,o.served-190)*(1-step(t,o.served+100,o.served+680));
      const armsIK=arms(waiter);
      if(armsIK?.spine)armsIK.spine.rotation.x+=.52*bend;
      const weight=step(t,o.pick-350,o.pick+130)*(1-step(t,o.served,o.served+560));
      if(weight&&armsIK){
        hand.set(dx+Math.cos(yaw)*.13,dy-.005,dz-Math.sin(yaw)*.13);
        armsIK.right(hand,weight);
        hand.set(dx-Math.cos(yaw)*.13,dy-.005,dz+Math.sin(yaw)*.13);
        armsIK.left(hand,weight);
      }
    }
    if(!plate.clink&&t>=o.served){
      plate.clink=true;
      if(t-o.served<700)audio.cueAt('serve',x,z,{gain:.64,reach:5});
    }
  }
  function clear(id,plate){
    plate.group.removeFromParent();plate.utensil.removeFromParent();
    if(plate.heat){plate.heat.steam.geometry.dispose();plate.heat.steam.material.dispose();}
    if(plate.food)discardMeal(plate.food);
    trays.delete(id);
  }
  function update(dt,player,{party,time,place,me,view:angle}){
    active=place;view=angle;
    const near=Math.abs(player.x)<10&&Math.abs(player.z+2)<11;
    for(const a of staff.values())if(a)a.group.visible=false;
    for(const [id,tray] of trays)if(!near||!party.some(g=>g.id===id&&g.order?.number===tray.number))clear(id,tray);
    rack.visible=near;
    if(!near)return;
    for(const p of places){
      const g=party.find(guest=>guest.place===p.place);
      const person=g&&(g.id===me?playerAvatar():remote(g.id));
      // The generic sitting clip rests the wrists on the lap. Fit both
      // forearms to this tabletop before blending in the meal gestures.
      const r=arms(person);
      if(r&&Math.hypot(person.group.position.x-p.x,person.group.position.z-p.z)<.24){
        r.left(hand.set(p.x-p.s*.249,.865,p.z-p.s*.266));
        r.right(hand.set(p.x+p.s*.237,.87,p.z-p.s*.278));
      }
      raiseGlass(person,p,glasses[p.place],time,g?.toast??-Infinity,audio);
    }
    for(const g of party){
      const p=places[g.place],o=g.order;
      const who=g.id===me?playerAvatar():remote(g.id);
      if(!o)continue;
      let plate=trays.get(g.id);
      if(!plate){
        plate=serving(o.item,o.drink);plate.number=o.number;
        if(o.item!==water){plate.heat=hotPlate();plate.dish.add(plate.heat.steam);}
        trays.set(g.id,plate);scene.add(plate.group,plate.utensil);
      }
      service(plate,p,o,time,dt);
      if(time>=o.served){
        eat(who,plate,p,o,time);
        if(o.actionAt&&o.actionAt!==plate.lastAction){
          if(time-o.actionAt<440)audio.cueAt(o.action==='sip'?'serve':'scoop',p.x,p.z,{gain:.29,reach:3});
          plate.lastAction=o.actionAt;
        }
      }
    }
  }
  return {camera,update};
}
