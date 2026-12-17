import * as THREE from 'three';
import { atRangeMarket } from './range-market-layout.js';
import { practiceRange } from './lakeside-practice.js';
import { actor } from './visit-people.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { arm } from './character-poses.js';
import { voiceOf, PITCHES } from './district-talk.js';
import {
  cartFromSeat, courseObjects, courseStaff, courseWings, golfHeight, golfLocalPoint, golfRange,
  golfSurface, golfWorldPoint, groundAt, lakesideBounds, lakesideHoles, lakesidePath,
  onLakeside, inCourseWing, parkedCarts, ballRadius, simulateGolfShot,
} from './lakeside-golf-rules.js';

const shaftMat=new THREE.MeshStandardMaterial({color:'#aeb3ac',metalness:.82,roughness:.22});
const graphiteMat=new THREE.MeshStandardMaterial({color:'#23272c',metalness:.45,roughness:.36});
const gripMat=new THREE.MeshStandardMaterial({color:'#2e3430',roughness:.84});
const woodHeadMat=new THREE.MeshStandardMaterial({color:'#233b32',metalness:.48,roughness:.28});
const faceMat=new THREE.MeshStandardMaterial({color:'#d6dce0',metalness:.85,roughness:.20});
const putterMat=new THREE.MeshStandardMaterial({color:'#252a30',metalness:.65,roughness:.32});
const sightMat=new THREE.MeshStandardMaterial({color:'#f2d77d',roughness:.4});

const shaftLong=new THREE.CylinderGeometry(.010,.0075,.94,8);
const shaftMid=new THREE.CylinderGeometry(.010,.0075,.82,8);
const shaftShort=new THREE.CylinderGeometry(.010,.008,.74,8);
const handleGeo=new THREE.CylinderGeometry(.019,.015,.22,8);

export function golfSwing(person, initialClub='iron'){
  const pivot=new THREE.Group(),club=new THREE.Group();
  pivot.add(club);person.group.add(pivot);

  const grip=new THREE.Mesh(handleGeo,gripMat);
  grip.position.set(0,-.11,0);
  club.add(grip);

  // Build three distinct club sub-assemblies so Driver, Iron/Wedge, and Putter look authentic.
  const woodGroup=new THREE.Group();
  const woodShaft=new THREE.Mesh(shaftLong,graphiteMat);woodShaft.position.set(0,-.56,0);
  const woodCrown=new THREE.Mesh(new THREE.SphereGeometry(.058,14,10).scale(1.22,.56,.88),woodHeadMat);
  woodCrown.position.set(.055,-1.02,.015);
  const woodFace=new THREE.Mesh(new THREE.BoxGeometry(.095,.052,.016),faceMat);
  woodFace.position.set(.055,-1.02,-.030);woodFace.rotation.x=-.26;
  woodGroup.add(woodShaft,woodCrown,woodFace);

  const ironGroup=new THREE.Group();
  const ironShaft=new THREE.Mesh(shaftMid,shaftMat);ironShaft.position.set(0,-.50,0);
  const ironHosel=new THREE.Mesh(new THREE.CylinderGeometry(.011,.013,.065,8),faceMat);
  ironHosel.position.set(.012,-.905,0);ironHosel.rotation.z=-.38;
  const ironBlade=new THREE.Mesh(new THREE.BoxGeometry(.092,.048,.018),faceMat);
  ironBlade.position.set(.052,-.92,0);ironBlade.rotation.x=-.42;
  ironGroup.add(ironShaft,ironHosel,ironBlade);

  const putterGroup=new THREE.Group();
  const putterShaft=new THREE.Mesh(shaftShort,shaftMat);putterShaft.position.set(0,-.46,0);
  const putterHead=new THREE.Mesh(new THREE.BoxGeometry(.105,.032,.048),putterMat);
  putterHead.position.set(.048,-.83,.005);
  const putterLine=new THREE.Mesh(new THREE.BoxGeometry(.012,.004,.044),sightMat);
  putterLine.position.set(.048,-.813,.005);
  putterGroup.add(putterShaft,putterHead,putterLine);

  club.add(woodGroup,ironGroup,putterGroup);
  let activeKind='iron';
  function setClub(kind){
    activeKind=kind==='driver'||kind==='wood'?'wood':kind==='putter'?'putter':'iron';
    woodGroup.visible=activeKind==='wood';woodCrown.scale.setScalar(kind==='wood'?.78:1);
    ironGroup.visible=activeKind==='iron';
    putterGroup.visible=activeKind==='putter';
    ironBlade.rotation.x=kind==='wedge'?-.68:-.42;
  }
  setClub(initialClub);

  const uniqueGeometry=new Set();
  for(const g of [woodGroup,ironGroup,putterGroup])g.traverse(o=>{
    if(o.geometry&&![shaftLong,shaftMid,shaftShort].includes(o.geometry))uniqueGeometry.add(o.geometry);
  });
  const hands=['Left','Right'].map(side=>arm(person,side,undefined,person.unit));
  const spine=person.body?.getObjectByName('Spine1')??person.body?.getObjectByName('Spine');
  const hips=person.body?.getObjectByName('Hips');
  const head=person.body?.getObjectByName('Head');
  const leftLeg=person.body?.getObjectByName('LeftUpLeg');
  const rightLeg=person.body?.getObjectByName('RightUpLeg');
  const leftKnee=person.body?.getObjectByName('LeftLeg');
  const rightKnee=person.body?.getObjectByName('RightLeg');
  const point=new THREE.Vector3(),wrist=new THREE.Vector3(),headAt=new THREE.Vector3();
  const palms=['Left','Right'].map(side=>person.body?.getObjectByName(side+'Hand'));

  return {
    setClub,
    carry(id,driving){
      setClub(id);
      pivot.scale.setScalar(1);
      if(driving){pivot.position.set(.31,1.21,.32);pivot.rotation.set(-.37,0,.22);return;}
      if(palms[1])pivot.position.copy(person.group.worldToLocal(palms[1].getWorldPosition(point)));
      else pivot.position.set(.28,.77,0);
      pivot.position.y+=.064;
      pivot.rotation.set(-.91,0,.21);
    },
    pose(angle, options={}){
      const {address=1, follow=0, club:clubId}=options;
      if(clubId)setClub(clubId);
      const isPutt=activeKind==='putter';
      const coil=THREE.MathUtils.clamp(angle/1.8,-1.1,1.1);
      const bend=(isPutt?.30:.36)*address;
      if(!person.riderFit){
        if(hips){
          hips.rotation.y-=coil*(isPutt?.08:.34)*address;
          hips.position.y-=.03*address;
        }
        if(spine){
          spine.rotation.x+=bend;
          spine.rotation.y-=coil*(isPutt?.16:.58)*address;
        }
        if(head){
          head.rotation.x+=((isPutt?.34:.28)*(1-follow*.85))*address;
          head.rotation.y+=coil*(isPutt?.08:.32)*(1-follow)*address;
        }
        if(leftLeg&&leftKnee&&rightLeg&&rightKnee){
          const kneeFlex=(isPutt?.12:.20)*address;
          leftLeg.rotation.x-=kneeFlex;leftKnee.rotation.x+=kneeFlex*1.5;
          rightLeg.rotation.x-=kneeFlex;rightKnee.rotation.x+=kneeFlex*1.5;
        }
      }
      const length=isPutt?.83:activeKind==='wood'?1.02:.92;
      pivot.scale.setScalar(1);
      const planeTilt=isPutt?.33:.42;
      pivot.position.set(-.05,ballRadius+length*Math.cos(planeTilt),-.74+length*Math.sin(planeTilt));
      pivot.rotation.set(planeTilt,coil*.24,angle);
      if(options.ball){
        const ball=person.group.worldToLocal(point.copy(options.ball));
        pivot.position.set(ball.x-.05,ball.y+length*Math.cos(planeTilt),ball.z+length*Math.sin(planeTilt));
      }
      if(person.riderFit&&spine)spine.rotateX(bend*.58);
      pivot.updateWorldMatrix(true,true);
      hands.forEach((solve,i)=>solve(club.localToWorld(point.set(0,-.035-.071*i,0)),1));
      // Constrain both ends to the actual skeleton, including short avatars and sloped lies.
      if(palms[0]&&palms[1]){
        palms[0].getWorldPosition(wrist);wrist.lerp(palms[1].getWorldPosition(point),.5);
        person.group.worldToLocal(wrist);
        headAt.set(0,-length,0).applyQuaternion(pivot.quaternion).add(pivot.position);
        const dir=point.subVectors(headAt,wrist);
        const span=dir.length();
        if(span>.1){
          pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),dir.normalize());
          pivot.position.copy(wrist).addScaledVector(dir,-.075);
          pivot.scale.y=(span+.075)/length;
        }
      }
    },
    dispose(){pivot.removeFromParent();for(const g of uniqueGeometry)g.dispose();},
  };
}

const inBounds=(x,z,b)=>x>=b.left&&x<=b.right&&z>=b.front&&z<=b.back;
const cartDriveable=(x,z)=>onLakeside(x,z)||inCourseWing(x,z)||inBounds(x,z,lakesidePath);
const cartObstacles=courseObjects.filter(o=>o.kind!=='golfer'&&o.kind!=='bag'&&o.top>groundAt(o.x,o.z)+.15&&o.bottom<groundAt(o.x,o.z)+1.9);

export function createCourseLife(scene, fleet, initialAudio={}){
  let golfAudio=initialAudio;
  let cart=fleet[0],activeIndex=0,wind=null;
  const range=practiceRange(scene, (kind,strength,pan)=>golfAudio.sfx?.(kind,strength,pan));
  let physicsWorld,actors=[],loading=false,retryAt=0,clock=0;
  let practice,practiceSwing,practiceOwner;
  let rangeTimer=2.5,rangeFlight=null,rangeFlightStart=0,rangeBall=null,rangeSwingActive=false;
  let cheerUntil=0;

  // Drivable golf cart state parked at the clubhouse starter bay.
  const states=parkedCarts.map(([x,z])=>({x,z,facing:Math.PI,speed:0,steer:0,pitch:0,lean:0,driving:false,braking:false,distance:0}));
  let cartState=states[0],reverseAt=0,caddie=null,withCaddie=false;
  const passenger=document.createElement('button');
  passenger.type='button';passenger.className='lakeside-cart golf-caddie';passenger.hidden=true;
  passenger.textContent='Invite caddie';
  passenger.onclick=()=>{withCaddie=!withCaddie;passenger.setAttribute('aria-pressed',String(withCaddie));};
  document.body.append(passenger);
  let leave=false,boardable=false,nightAmount=0;
  const button=document.createElement('button');
  button.type='button';button.className='lakeside-cart';button.hidden=true;
  document.body.append(button);
  button.onclick=()=>{if(cartState.driving)leave=true;else if(boardable)cartState.driving=true;};

  const point=new THREE.Vector3();
  const seatOffset=new THREE.Vector3(-.28,.24,-.34);
  const wheelL=new THREE.Vector3(-.40,.88,.24);
  const wheelR=new THREE.Vector3(-.16,.88,.24);
  let playerHands=null,playerOwner=null;

  function placeCart(cart=fleet[activeIndex],cartState=states[activeIndex]){
    const y=groundAt(cartState.x,cartState.z);
    cart.group.position.set(cartState.x,y,cartState.z);
    cart.group.rotation.y=Math.PI-cartState.facing;
    cart.roll(cartState.distance,cartState.steer,cartState.pitch,cartState.lean,cartState.braking,nightAmount);
  }
  fleet.forEach((c,i)=>placeCart(c,states[i]));

  function cartSurface(x,z){
    if(onLakeside(x,z)){
      const hole=lakesideHoles.find(h=>Math.abs(h.origin[1]-z)<14);
      if(hole)return golfSurface(hole,...golfLocalPoint(hole,x,z));
    }
    return 'path';
  }

  function resolveCartCollision(nx,nz){
    let x=nx,z=nz;
    if(!cartDriveable(x,z))return null;
    const surf=cartSurface(x,z);
    const blocked=(cx,cz)=>atRangeMarket(cx,cz)||Math.hypot(cx+25,cz-80)<2.4||['water','sand','green'].includes(cartSurface(cx,cz));
    if(blocked(x,z)||states.some((s,i)=>i!==activeIndex&&Math.hypot(s.x-x,s.z-z)<1.65))return null;
    const radius=.78;
    for(const obj of cartObstacles){
      const hx=obj.w/2+radius,hz=obj.d/2+radius;
      const dx=x-obj.x,dz=z-obj.z;
      if(Math.abs(dx)<hx&&Math.abs(dz)<hz){
        const ox=hx-Math.abs(dx),oz=hz-Math.abs(dz);
        if(ox<oz)x+=dx>=0?ox:-ox;
        else z+=dz>=0?oz:-oz;
      }
    }
    if(!cartDriveable(x,z)||blocked(x,z))return null;
    return [x,z,surf];
  }

  async function staff(){
    loading=true;
    const starterSpec=courseStaff[0];
    const cast=[
      // Clubhouse Starter Kojo (talkable)
      {id:'neighbor',name:'Starter Kojo',x:starterSpec.x,z:starterSpec.z,yaw:starterSpec.yaw,shirt:starterSpec.shirt,talker:true,role:'starter'},
      // Driving Range Golfer who hits real visible range balls
      {id:'customer',name:'Range Golfer',x:-25,z:80.74,yaw:0,shirt:'#925e56',role:'range'},
      // Course Golfer near Cedar Bend
      {id:'neighbor',name:'Fairway Golfer',x:courseStaff[2].x,z:courseStaff[2].z,yaw:courseStaff[2].yaw,shirt:courseStaff[2].shirt,role:'golfer'},
      // Gallery Walk spectators overlooking Green 3
      {id:'customer',name:'Gallery Spectator',x:-117.2,z:185.3,yaw:Math.PI,shirt:'#6a7e97',role:'gallery'},
      {id:'neighbor',name:'Gallery Guest',x:-114.6,z:185.3,yaw:Math.PI,shirt:'#a5724f',role:'gallery'},
      {id:'ama',x:-19.89,z:82,yaw:Math.PI/2,shirt:'#6b4535',role:'seller'},
      {id:'customer',x:-19.89,z:87.4,yaw:Math.PI/2,shirt:'#c81025',role:'seller'},
    ];
    const results=await Promise.allSettled(cast.map(async (spec,i)=>{
      const person=await actor(scene,spec.id,'Idle',{rides:spec.role==='golfer',playerPace:spec.role==='gallery',relaxedStanding:spec.role==='gallery'});
      const outfit={top:spec.shirt,bottom:'#b9ac8f',hair:i===3?'wrap':'cap',hairColor:0xe5dabe};
      dressStreetPerson(person,outfit);
      person.group.position.set(spec.x,groundAt(spec.x,spec.z)+(spec.role==='starter'?.12:0),spec.z);
      person.group.rotation.y=spec.yaw;
      const swing=spec.role==='range'?golfSwing(person,spec.role==='range'?'iron':'wedge'):null;
      return {...spec,person,swing,voice:voiceOf(outfit),pitch:PITCHES[i%PITCHES.length]};
    }));
    actors=results.flatMap(r=>r.status==='fulfilled'?[r.value]:[]);
    caddie=actors.find(a=>a.role==='golfer');
    if(!rangeBall){
      rangeBall=new THREE.Mesh(new THREE.SphereGeometry(ballRadius,12,10),new THREE.MeshStandardMaterial({color:'#fffdf4',roughness:.3}));
      rangeBall.visible=false;scene.add(rangeBall);
    }
    loading=false;retryAt=Date.now()+60_000;
  }

  return {
    start(physics){
      physicsWorld=physics;
      states.forEach(s=>{s.collider=physics.movingObstacle(s.x,s.z,1.24,2.19,1.45,{visitorOnly:true});
        s.collider(s.x,s.z,true,groundAt(s.x,s.z),Math.PI-s.facing);});
    },
    practiceView:()=>practice,
    setWind(value){wind=value;},
    windTip(){return wind?'On this hole the wind blows '+['east','southeast','south','southwest','west','northwest','north','northeast'][(Math.round(wind.angle/45)+8)%8]+' at '+wind.speed+' metres per second. Aim into it on high shots.':'Welcome to Lakeside. Read the flag before you choose a club. The practice range is through the north gate.';},
    setAudio(next){if(next)golfAudio=next;},
    setNight(night){nightAmount=night;},
    celebrate(){cheerUntil=performance.now()+3500;actors.filter(a=>a.role==='gallery').forEach(a=>a.person.playEmote?.('clap'));},
    remoteSeat(id,index,x,y,z,yaw,dt){
      for(const [i,s] of states.entries())if(i!==index&&s.rider===id)delete s.rider;
      const state=states[index];
      if(!state||!onLakeside(x,z)&&!inCourseWing(x,z))return;
      if(state.driving){leave=true;return;}
      const facing=-yaw,rotation=Math.PI-facing;
      const {x:cx,z:cz}=cartFromSeat(x,z,yaw);
      const distance=(cx-state.x)*Math.sin(facing)-(cz-state.z)*Math.cos(facing);
      const steer=Math.atan2(Math.sin(facing-state.facing),Math.cos(facing-state.facing));
      Object.assign(state,{rider:id,x:cx,z:cz,facing,distance:Math.abs(distance)<2?distance:0,
        steer:THREE.MathUtils.clamp(steer/Math.max(dt,.01),-.65,.65)});
      placeCart(fleet[index],state);
      state.collider?.(cx,cz,false,groundAt(cx,cz),rotation);
    },
    cartPositions:()=>states.map(s=>({x:s.x,z:s.z,dx:Math.sin(s.facing),dz:-Math.cos(s.facing)})),
    cartLocation:()=>({x:cartState.x,z:cartState.z,facing:cartState.facing,driving:cartState.driving}),
    talkers:()=>actors.filter(a=>a.talker&&a.person.group.visible).map(a=>({
      id:'park-golf-starter',name:a.name,voice:a.voice,pitch:a.pitch,person:a.person,p:a.person.group.position,who:'park',
    })),
    engage(id){const s=actors.find(a=>a.talker);if(s)s.engaged=true;},
    releaseTalk(id){const s=actors.find(a=>a.talker);if(s)s.engaged=false;},
    point(id,x,z){
      const s=actors.find(a=>a.talker);
      if(s)s.person.group.rotation.y=Math.atan2(x-s.x,z-s.z)+Math.PI;
    },
    update(dt,p){
      const near=p.x<35&&p.x>-180&&p.z>65&&p.z<198;
      fleet.forEach(c=>c.group.visible=near);
      if(near&&!actors.length&&!loading&&Date.now()>retryAt)void staff();
      clock+=dt;


      const rangeBusy=Math.hypot(p.x+25,p.z-80)<3.5;
      if(near&&!rangeBusy){
        rangeTimer-=dt;
        if(rangeTimer<=0&&!rangeFlight){
          const targetPower=58+Math.round(Math.sin(clock*1.7)*22);
          rangeFlight=simulateGolfShot(golfRange,golfRange.tee,{club:'iron',power:targetPower,angle:Math.sin(clock)*3},true);
          rangeFlightStart=performance.now()+650;
          rangeSwingActive=true;
          rangeTimer=6.5;
        }
      }else if(rangeBall){
        rangeBall.visible=false;rangeFlight=null;rangeSwingActive=false;
      }

      const cheering=performance.now()<cheerUntil;
      for(const a of actors){
        a.person.group.visible=near;
        if(!near)continue;
        if(a.role==='gallery'&&cheering){
          a.person.group.position.y=groundAt(a.x,a.z)+Math.abs(Math.sin(clock*11))*.09;
        }else if(a.role==='gallery'){
          a.person.group.position.y=groundAt(a.x,a.z);
        }
        const seated=a===caddie&&cartState.driving&&withCaddie;
        const glance=a.role==='seller'&&Math.abs(p.x-a.x)<6
          ? THREE.MathUtils.clamp(Math.atan2(p.z-a.z,Math.max(.1,a.x-p.x)),-.68,.68):0;
        a.person.animate(dt,0,glance,seated?1:0,0,false,seated?10:0);
        if(a.role==='range'&&a.swing){
          const pos=a.person.group.position;
          pos.z=THREE.MathUtils.damp(pos.z,rangeBusy?77.35:a.z,5,dt);
          pos.x=THREE.MathUtils.damp(pos.x,rangeBusy?-26.7:a.x,5,dt);
          pos.y=pos.z<78?.002:.06;
          if(rangeSwingActive&&rangeFlight){
            const t=(performance.now()-rangeFlightStart)/720;
            if(t<0){
              const back=THREE.MathUtils.clamp((t*720+650)/650,0,1);
              a.swing.pose(back<.64?1.75*Math.sin(back/.64*Math.PI/2):1.75*Math.cos((back-.64)/.36*Math.PI/2),{address:1,follow:0});
            }else if(t<.28){
              const down=t/.28;
              a.swing.pose(-1.95*Math.sin(down*Math.PI/2),{address:1,follow:down*.4});
            }else if(t<1.25){
              const fol=Math.min(1,(t-.28)/.65);
              a.swing.pose(-1.95*(1-fol*.25),{address:1,follow:fol});
            }else{
              rangeSwingActive=false;
              a.swing.pose(0,{address:.4,follow:0});
            }
          }else{
            a.swing.pose(0,{address:.35,follow:0});
          }
        }else if(a===caddie){
          if(cartState.driving&&withCaddie){
            cart.group.localToWorld(point.set(.30,.24,-.34));a.person.group.position.copy(point);
            a.person.group.rotation.y=-cartState.facing;
          }else{
            a.person.group.position.set(a.x,groundAt(a.x,a.z),a.z);a.person.group.rotation.y=a.yaw;
          }
        }
      }

      if(rangeBall&&rangeFlight&&near&&!rangeBusy){
        const now=performance.now();
        if(now<rangeFlightStart){
          const [wx,wz]=golfWorldPoint(golfRange,...golfRange.tee);
          rangeBall.visible=true;rangeBall.position.set(wx,.06+ballRadius,wz);
        }else{
          const frac=Math.min(1,(now-rangeFlightStart)/rangeFlight.duration);
          const frames=rangeFlight.frames,simT=frac*frames.at(-1)[3];
          let idx=0;while(idx+1<frames.length&&frames[idx+1][3]<simT)idx++;
          const fa=frames[idx],fb=frames[idx+1]??fa,f=(simT-fa[3])/(fb[3]-fa[3]||1);
          const [wx,wz]=golfWorldPoint(golfRange,fa[0]+(fb[0]-fa[0])*f,fa[2]+(fb[2]-fa[2])*f);
          rangeBall.visible=true;rangeBall.position.set(wx,fa[1]+(fb[1]-fa[1])*f+ballRadius,wz);
          if(frac>=1&&now>rangeFlightStart+rangeFlight.duration+1400){rangeFlight=null;rangeBall.visible=false;}
        }
      }
    },
    rider(p,available,place,dt=.016,controls={}){
      practice=range(p,available&&!cartState.driving);
      if(practice){
        if(!practiceSwing){place(-25,.065,80.74);p.pose=0;p.yaw=-Math.PI/2;}
        p.facing=0;
        return true;
      }
      if(practiceSwing){practiceSwing.dispose();practiceSwing=practiceOwner=null;}
      if(!cartState.driving){
        activeIndex=states.reduce((best,s,i)=>Math.hypot(p.x-s.x,p.z-s.z)<Math.hypot(p.x-states[best].x,p.z-states[best].z)?i:best,0);
        cart=fleet[activeIndex];cartState=states[activeIndex];
      }
      passenger.hidden=!cartState.driving||!caddie;
      passenger.textContent=withCaddie?'Dismiss caddie':'Invite caddie';
      const y=groundAt(cartState.x,cartState.z);
      boardable=available&&!cartState.driving&&!cartState.rider&&Math.hypot(p.x-cartState.x,p.z-cartState.z)<3.6&&Math.abs(p.y-y)<1.4;
      button.hidden=!(cartState.driving||boardable);
      button.textContent=cartState.driving?'Exit golf cart':'Drive golf cart';
      if(!cartState.driving){
        golfAudio.cart?.(0);
        return false;
      }
      if(leave||!available){
        for(const [side,ahead] of [[-1.5,0],[1.5,0],[0,-1.8],[0,1.8]]){
          const ex=cartState.x+Math.cos(cartState.facing)*side+Math.sin(cartState.facing)*ahead;
          const ez=cartState.z+Math.sin(cartState.facing)*side-Math.cos(cartState.facing)*ahead;
          const spot=physicsWorld?.followerSpawn({x:ex,z:ez,y:groundAt(ex,ez)+.08},.25,1.68);
          if(!spot)continue;
          leave=false;cartState.driving=false;cartState.speed=0;cartState.steer=0;cartState.pitch=0;cartState.lean=0;
          button.hidden=true;p.pose=0;golfAudio.cart?.(0);
          placeCart();
          place(spot.x,spot.y+.035,spot.z);
          return true;
        }
        // Fallback if tight against a fence
        leave=false;cartState.driving=false;cartState.speed=0;button.hidden=true;p.pose=0;golfAudio.cart?.(0);
        place(cartState.x,y+.05,cartState.z);
        return true;
      }

      const {throttle=0,steer=0,brake=false}=controls;
      const surf=cartSurface(cartState.x,cartState.z);
      const maxFwd=surf==='path'||surf==='out'?10:surf==='rough'?5.6:7.5;
      const maxRev=-3.0;

      let targetSpeed=cartState.speed;
      if(brake){
        targetSpeed=THREE.MathUtils.damp(targetSpeed,0,10,dt);
      }else if(throttle!==0){
        targetSpeed=THREE.MathUtils.clamp(targetSpeed+throttle*(throttle>0?9.2:6.4)*dt,maxRev,maxFwd);
      }else{
        targetSpeed=THREE.MathUtils.damp(targetSpeed,0,2.8,dt);
      }
      const prevSpeed=cartState.speed;
      cartState.speed=targetSpeed;
      cartState.braking=brake||(throttle<0&&prevSpeed>.2);
      cartState.steer=THREE.MathUtils.damp(cartState.steer,steer*.72,9,dt);
      const moveDist=cartState.speed*dt;
      cartState.distance=moveDist;
      const turnDir=cartState.speed>=-.05?1:-1;
      const steerFactor=Math.min(1,Math.abs(cartState.speed)/2.2);
      cartState.facing+=cartState.steer*2.1*steerFactor*turnDir*dt;

      const sinF=Math.sin(cartState.facing),cosF=-Math.cos(cartState.facing);
      const nx=cartState.x+sinF*moveDist,nz=cartState.z+cosF*moveDist;
      const resolved=resolveCartCollision(nx,nz);
      if(resolved){
        cartState.x=resolved[0];cartState.z=resolved[1];
        if(resolved[2]==='green'&&cartState.speed>3.2)cartState.speed*=1-3*dt;
      }else{
        cartState.speed*=-.15;
      }
      const dv=(cartState.speed-prevSpeed)/Math.max(.008,dt);
      cartState.pitch=THREE.MathUtils.damp(cartState.pitch,THREE.MathUtils.clamp(-dv*.006,-.045,.045),8,dt);
      cartState.lean=THREE.MathUtils.damp(cartState.lean,THREE.MathUtils.clamp(-cartState.steer*cartState.speed*.012,-.07,.07),8,dt);

      placeCart();
      cartState.collider?.(cartState.x,cartState.z,false,groundAt(cartState.x,cartState.z),Math.PI-cartState.facing);
      if(cartState.speed<-.4&&performance.now()>reverseAt){golfAudio.sfx?.('reverse',.55);reverseAt=performance.now()+1100;}
      cart.group.updateMatrixWorld(true);
      cart.group.localToWorld(point.copy(seatOffset));
      place(point.x,point.y,point.z);
      p.facing=cartState.facing;
      p.yaw+=Math.atan2(Math.sin(cartState.facing-p.yaw),Math.cos(cartState.facing-p.yaw))*(1-Math.exp(-dt*3.5));
      p.pose=10+activeIndex;
      golfAudio.cart?.(cartState.speed);
      return true;
    },
    pose(playerAvatar){
      if(practice&&playerAvatar){
        if(practiceOwner!==playerAvatar){
          practiceSwing?.dispose();
          practiceOwner=playerAvatar;practiceSwing=golfSwing(playerAvatar,practice.club);
        }
        const t=practice.elapsed;
        const angle=t<0?1.75*Math.sin(Math.PI*((t+650)/650)**1.55)
          :-1.95*Math.sin(Math.min(t/200,1)*Math.PI/2)*(1-THREE.MathUtils.smoothstep(t,470,1130));
        practiceSwing.pose(angle,{club:practice.club,follow:Math.max(0,-angle/1.95)});
        return;
      }
      if(!cartState.driving||!playerAvatar||playerAvatar.riderFit)return;
      if(playerOwner!==playerAvatar){
        playerOwner=playerAvatar;
        playerHands=['Left','Right'].map(side=>arm(playerAvatar,side,new THREE.Vector3(side==='Left'?-.35:.35,-.65,.2)));
      }
      cart.group.updateMatrixWorld(true);
      playerHands[0](cart.group.localToWorld(point.copy(wheelL)),.95);
      playerHands[1](cart.group.localToWorld(point.copy(wheelR)),.95);
    },
    release(){
      if(cartState.driving){
        cartState.driving=false;cartState.speed=0;cartState.steer=0;cartState.pitch=0;cartState.lean=0;
        leave=false;button.hidden=true;golfAudio.cart?.(0);placeCart();
        return true;
      }
      return false;
    },
  };
}
