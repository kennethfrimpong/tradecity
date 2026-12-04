import * as THREE from 'three';

const {smoothstep}=THREE.MathUtils;

export function earTuckShape(geometry,cat) {
  const p=geometry.getAttribute('position'), delta=new Float32Array(p.count*3);
  const centerX=cat?.048:0, base=cat?1.313:1.166;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)-centerX,y=p.getY(i),z=p.getZ(i);
    const ear=smoothstep(y,base,base+.088)*smoothstep(Math.abs(x),cat?.052:.077,cat?.109:.154);
    delta[i*3]=-x*ear*.28;
    delta[i*3+1]=-(y-base+.020)*ear*.84;
    delta[i*3+2]=-.028*ear*(z>0?1:-.24);
  }
  return new THREE.BufferAttribute(delta,3);
}

export function addFaceShapes(mesh, cat, scale) {
  const geometry=mesh.geometry;
  const surface=geometry.getAttribute('petRest'),position=geometry.getAttribute('position');
  const blinking=new Float32Array(surface.count*3),perking=new Float32Array(surface.count*3);
  const eyes=cat?[
    {x:.061,y:.355,z:.227,width:.027,height:.025},
    {x:.092,y:.354,z:.185,width:.025,height:.025},
  ]:[
    {x:-.161,y:.423,z:.795,width:.083,height:.081},
    {x:.152,y:.423,z:.800,width:.083,height:.081},
  ];
  for(let i=0;i<surface.count;i++){
    const across=surface.getX(i),x=Math.abs(across),y=surface.getY(i),z=surface.getZ(i);
    let lids=0,fold=0;
    for(const eye of eyes){
      const width=Math.hypot(across-eye.x,z-eye.z);
      const influence=(1-smoothstep(width,eye.width*.43,eye.width))*
        (1-smoothstep(Math.abs(y-eye.y),eye.height*.52,eye.height));
      if(influence>lids){lids=influence;fold=(eye.y-y)*scale*.96*lids;}
    }
    blinking[i*3+1]=fold;
    blinking[i*3+2]=(cat?-.004:-.007)*lids;
    const cheek=smoothstep(z,cat?.153:.75,cat?.226:.87)*
      (1-smoothstep(y,cat?.303:.29,cat?.329:.355))*smoothstep(y,cat?.277:.204,cat?.296:.258)*
      (1-smoothstep(x,cat?.065:.148,cat?.094:.183))*smoothstep(x,cat?.016:.038,cat?.043:.125);
    perking[i*3]=Math.sign(position.getX(i))*.006*cheek;
    perking[i*3+1]=.013*cheek;
  }
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes.position=[
    new THREE.BufferAttribute(blinking,3),
    new THREE.BufferAttribute(perking,3),
    earTuckShape(geometry,cat),
  ];
  mesh.updateMorphTargets();
}

function envelope(time,duration,attack,release) {
  return smoothstep(time,0,attack)*(1-smoothstep(time,duration-release,duration));
}

export function createPetExpression(seed,cat) {
  let dice=seed*7829+605;
  const random=()=>{
    dice=(Math.imul(dice,1664525)+1013904223)>>>0;
    return dice/4294967296;
  };
  let blinkAt=1+random()*2, blinkLength=.2;
  let lookAt=.7+random()*2, lookLength=1.65, target=0, mood=0;
  let nextDouble=false, sinceStop=5, wasMoving=false;
  const neutral={blink:0,yaw:0,pitch:0,roll:0,ears:0,mouth:0,cheek:0};
  const expression={...neutral};

  return function react(time,dt,gait,talk,wave) {
    if(time<=0)return neutral;
    if(time>blinkAt+blinkLength){
      blinkAt=time+(nextDouble?.13:1.85+random()*(cat?3.9:3.0));
      nextDouble=!nextDouble&&random()<.19;
      blinkLength=cat?.22+random()*.11:.15+random()*.07;
    }
    if(time>lookAt+lookLength){
      lookAt=time+.45+random()*2.5;
      target=(random()<.5?-1:1)*(.25+random()*.55);
      lookLength=1.22+random()*1.22;
      mood=Math.floor(random()*4);
    }
    const moving=gait>.24;
    sinceStop=wasMoving&&!moving?0:sinceStop+dt;
    wasMoving=moving;
    const turn=envelope(time-lookAt,lookLength,.34,.55);
    const stop=envelope(sinceStop,1.25,.17,.60);
    const flick=envelope(time-lookAt,.38,.08,.22);
    const moodTilt=(mood===0?.13:mood===1?-.07:.033)*turn;
    expression.blink=Math.max(envelope(time-blinkAt,blinkLength,blinkLength*.42,blinkLength*.50),
      mood===1?turn*.27:0);
    expression.yaw=target*turn*(gait>.4?.30:.54);
    expression.pitch=moodTilt+Math.sin(sinceStop*13)*stop*.046+talk*.045;
    expression.roll=turn*target*(mood===0?.29:.13)+(wave?.06:0);
    expression.ears=target*(flick*.37+turn*.15)+stop*.19;
    expression.mouth=(!cat&&mood===3?turn*.22:0)+(wave?.06:0);
    expression.cheek=Math.min(1,(mood===0||mood===3?turn*.7:0)+talk*.32+(wave?.42:0));
    return expression;
  };
}
