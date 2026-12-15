import * as THREE from 'three';
import { createCityPet } from './city-pet-models.js';
import { petInfo, petOutfits } from './pet-avatar-catalog.js';
import { createAvatarEmotes } from './avatar-emotes.js';

// A studio pet played as a street avatar: grown to adult height and driven through the same
// animate() call the human player uses, so the street, rooms and other players need no changes.

const {clamp,damp,lerp,smoothstep}=THREE.MathUtils;
// Top of the skull, in metres, about where a grown-up's crown sits. Ears go a little higher.
const STATURE=1.70;
// The skull's crown sits about this far above the head bone on every base pet.
const CROWN=1.19;

const shade=document.createElement('canvas');shade.width=shade.height=64;
const shadeContext=shade.getContext('2d'),gradient=shadeContext.createRadialGradient(32,32,1,32,32,32);
gradient.addColorStop(0,'rgba(27,22,15,.38)');gradient.addColorStop(.52,'rgba(29,24,17,.17)');gradient.addColorStop(1,'rgba(30,26,20,0)');
shadeContext.fillStyle=gradient;shadeContext.fillRect(0,0,64,64);
const contactMaterial=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shade),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
const contactGeometry=new THREE.PlaneGeometry(.78,.58).rotateX(-Math.PI/2);

export async function chihuahuaAvatar(scene,name) {
  const pet=petInfo(name);
  if(!pet)throw new Error('Unknown pet '+name);
  const made=await createCityPet(pet);
  made.wardrobe?.set(petOutfits[name]?.outfit??{});
  const model=made.group,unit=STATURE/(made.headHeight*CROWN);
  const group=new THREE.Group();
  // The human rigs face -z inside their group; the pets face +z.
  model.rotation.y=Math.PI;
  model.scale.setScalar(unit);
  const contact=new THREE.Mesh(contactGeometry,contactMaterial);contact.position.y=.012;
  group.add(contact,model);
  scene.add(group);

  // Name the joints other code reads off any avatar (camera checks, debug snapshots).
  const bones=made.skin.skeleton.bones;
  bones[0].name='Hips';bones[3].name='Head';
  bones[1].name='Spine';bones[4].name='Jaw';
  for (const [index, side] of ['Right', 'Left'].entries()) {
    // Fore and hind chains share the same side after the half turn.
    for (const [joint, name] of ['UpLeg', 'Leg', 'Foot'].entries()) bones[14 + index * 3 + joint].name = side + name;
    for (const [joint, name] of ['Arm', 'ForeArm', 'Hand'].entries()) bones[8 + index * 3 + joint].name = side + name;
  }
  const emotes = createAvatarEmotes(group, model, unit);
  made.skin.frustumCulled=false;

  // Stride lengths per cycle, in the model's units. The street moves people far faster than the
  // studio strolls, so the pet keeps a long-legged stride and quickens its cadence instead of
  // stretching its legs past their reach.
  const walkCycle=made.legLength*2.05,runCycle=made.legLength*2.7;
  // Seated: hips on the chair, paws resting on the knees, feet on the floor in front.
  const fit=made.riderFit,contacts={hands:[],feet:[]};
  // Sizes in metres, turned into the model's units.
  // A street chair's seat is about .46 m up; the hip joint sits a little above it and forward of
  // the spot, so the croup and tail clear the chair back.
  const seatHeight=.56/unit;
  // Sat like a person: thigh along the seat, shin hanging from the knee. Long legs reach the floor;
  // a short-legged animal's paws hang clear of it, as a child's do, instead of the leg being pulled
  // straight down to the floor (which reads as standing in front of the chair).
  const thigh=made.legLength*.5,shin=made.legLength*.5;
  const dangle=seatHeight-shin*.9>.02/unit;
  const footHeight=dangle?seatHeight-shin*.9:.02/unit,footAhead=dangle?.08/unit+thigh*.95:.40/unit;
  for(const side of [-1,1]){
    const hand=new THREE.Object3D(),foot=new THREE.Object3D();
    hand.position.set(side*fit.shoulderWidth*.85,seatHeight+.10/unit,Math.min(.34/unit,footAhead*.85));
    foot.position.set(side*fit.shoulderWidth*.75,footHeight,footAhead);
    model.add(hand,foot);contacts.hands.push(hand);contacts.feet.push(foot);
  }
  const seat={mount:0,seatHeight,seatDepth:.08/unit,riderLean:-.06,contacts,motor:false,speed:0,chair:true};

  let phase=0,clock=Math.random()*10,pace=0,sit=0,call=0,run=0,crouch=0,tuck=0,landing=0,wasAirborne=false,oldYaw=null,disposed=false;
  const drift=new THREE.Vector3();
  const turnRates=[];
  function dispose(){
    if(disposed)return;
    disposed=true;
    group.removeFromParent();
    const skeletons=new Set();
    model.traverse(node=>{
      if(node.isSkinnedMesh)skeletons.add(node.skeleton);
      if(node.isInstancedMesh)node.dispose();
      if(node.isMesh){
        node.geometry.dispose();
        for(const material of [node.material].flat())material.dispose();
      }
    });
    for(const skeleton of skeletons)skeleton.dispose();
  }
  const avatar={
    // Set by a preview that animates a walk without moving the avatar: the ground slides back instead.
    treadmill:false,
    // Set while on a bicycle or motorbike: the ride's seat, lean and contact points (see street-bikes.js).
    riding:null,
    // For fitting a ride: the pet's proportions in its own units, and how much it is grown.
    riderFit:made.riderFit,unit,
    model:'pet:'+name,pet:name,group,body:model,contact,dispose,turn:null,playEmote:emotes.play,
    alignPreview(){phase=0;clock=0;},
    raisePhone(raised,dt){call=damp(call,raised?1:0,10,dt);},
    // Same arguments as the human avatar's animate(); carrying has no pet pose yet.
    animate(dt,speed=0,attention=0,seatWeight=0,pitch=0,_carrying=false,pose=0){
      clock+=dt;
      sit=damp(sit,seatWeight,seatWeight?7:10,dt);
      const seated=sit<.008?0:sit>.992?1:sit;
      pace=damp(pace,speed,13,dt);
      const airborne=pose===3;
      if(wasAirborne&&!airborne)landing=.19;
      wasAirborne=airborne;
      landing=Math.max(0,landing-dt);
      tuck=damp(tuck,airborne?1:0,airborne?16:12,dt);
      // Knees give a little as the feet take the landing.
      crouch=damp(crouch,pose===4?1:0,13,dt);
      const squash=Math.sin(Math.PI*landing/.19)*.35;
      run=damp(run,smoothstep(pace,2.6,3.9),6,dt);
      const pacing=made.pace(run);
      const local=pace/unit;
      const ride=avatar.riding;
      const gait=ride?0:clamp(local/pacing.speed,0,1)*(1-seated)*(1-tuck);
      const cycle=lerp(walkCycle,runCycle,run);
      const cadence=Math.max(pacing.cadence,local/cycle);
      const before=phase;
      phase+=dt*cadence*gait;
      const yaw=group.rotation.y;
      const delta=oldYaw===null?0:Math.atan2(Math.sin(yaw-oldYaw),Math.cos(yaw-oldYaw));
      oldYaw=yaw;
      turnRates.push(dt>0?delta/dt:0);if(turnRates.length>4)turnRates.shift();
      const turnRate=turnRates.reduce((sum,value)=>sum+value,0)/turnRates.length;
      seat.mount=seated;seat.speed=0;
      model.rotation.set(0,Math.PI,ride?ride.lean:0);
      model.updateWorldMatrix(true,false);
      if(avatar.treadmill)drift.set(-Math.sin(yaw),0,-Math.cos(yaw)).multiplyScalar(pace*dt);
      made.pose({time:clock,dt,phase,gait,attention,pitch,run,speed:local*(1-seated),turnRate,pace:{...pacing,cadence},
        call,ride:ride??(seated?seat:null),crouch:Math.max(crouch,squash),tuck,drift:avatar.treadmill?drift:null,gesture:0,talk:0,wave:0});
      emotes.tick(dt, speed, pose === 0 && !ride && !seated && call < .1);
      // Each paw lands as its step comes round; report it so the street can play a footfall.
      let footstep=null;
      if(speed>.44&&!airborne&&!seated&&!ride&&Math.floor(phase*2)!==Math.floor(before*2))
        footstep=Math.floor(phase*2)%2?'right':'left';
      return footstep;
    },
  };
  return avatar;
}
