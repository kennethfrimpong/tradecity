import * as T from 'three';
import {hideTexture} from './wildlife-surface.js';

// Every arm is a tapered sweep through its own moving centreline. The two
// rows of cups use the same moving frame as the skin, including at the tips.
export function octopusRig(){
  const V=T.Vector3,group=new T.Group(),head=new T.Group();
  group.add(head);
  const pattern=hideTexture(0x451017,0xea7146,62);
  const skin=new T.MeshStandardMaterial({map:pattern,bumpMap:pattern,bumpScale:.035,roughness:.28});
  const ochre=new T.MeshStandardMaterial({color:0xffb338,roughness:.24});
  const iris=new T.MeshStandardMaterial({color:0x110906,roughness:.11});
  const bone=new T.MeshStandardMaterial({color:0xffba85,roughness:.52});
  const glint=new T.MeshBasicMaterial({color:0xffefca});
  const ball=new T.SphereGeometry(1,28,18);
  function oval(mat,x,y,z,w,h,d){
    const m=new T.Mesh(ball,mat);head.add(m);m.position.set(x,y,z);m.scale.set(w,h,d);return m;
  }
  const mantle=oval(skin,0,.6,.33,.843,1.14,.87);mantle.rotation.x=.35;
  oval(skin,0,-.09,0,1.01,.67,.91);
  oval(iris,0,-.39,-.758,.24,.26,.143);
  for(const s of [-1,1]){
    oval(skin,s*.612,.22,-.568,.477,.422,.43);
    oval(ochre,s*.645,.184,-.857,.291,.241,.21);
    oval(iris,s*.645,.19,-1.028,.22,.052,.072).rotation.z=s*.11;
    oval(glint,s*.72,.27,-1.042,.037,.034,.023);
    oval(skin,s*.681,.412,-.76,.456,.156,.355).rotation.z=s*.39;
    oval(skin,s*.65,-.046,-.807,.38,.109,.256).rotation.z=-s*.12;
    oval(skin,s*.109,-.46,-.8,.153,.222,.144).rotation.z=-s*.36;
  }
  const bumps=new T.InstancedMesh(new T.SphereGeometry(1,7,5),skin,120);
  mantle.add(bumps);
  const item=new T.Object3D();
  for(let i=0;i<120;i++){
    const y=2*(i+.5)/120-1,r=Math.sqrt(1-y*y),a=i*2.4;
    item.position.set(r*Math.sin(a),y,r*Math.cos(a)).multiplyScalar(.984);
    item.scale.setScalar(.059+.032*Math.sin(21*i));item.updateMatrix();bumps.setMatrixAt(i,item.matrix);
  }
  const rings=34,sides=10,arms=8,count=(rings+1)*(sides+1);
  const shape=new T.BufferGeometry(),vertices=new Float32Array(arms*count*3);
  const normals=new Float32Array(vertices.length),uv=[],tri=[];
  for(let k=0;k<arms;k++)for(let i=0;i<=rings;i++)for(let j=0;j<=sides;j++){
    uv.push(i/rings*2,j/sides);
    const p=k*count+i*(sides+1)+j;
    if(i<rings&&j<sides)tri.push(p,p+1,p+sides+1,p+1,p+sides+2,p+sides+1);
  }
  shape.setIndex(tri);shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  for(const [name,data] of [['normal',normals],['position',vertices]])shape.setAttribute(name,new T.BufferAttribute(data,3).setUsage(T.DynamicDrawUsage));
  const limbs=new T.Mesh(shape,skin);limbs.frustumCulled=false;group.add(limbs);
  const cupGeo=new T.TorusGeometry(1,.36,5,10);
  const cups=new T.InstancedMesh(cupGeo,bone,arms*2*14);
  cups.instanceMatrix.setUsage(T.DynamicDrawUsage);cups.frustumCulled=false;group.add(cups);
  const axis=new V(0,0,1),tangent=new V(),lateral=new V(),belly=new V(),normal=new V(),point=new V();
  const path=Array.from({length:rings+1},()=>new V());
  let boost=0,last=0,phase=0;
  function animate(t,speed=0,powered=false,catchPose){
    const dt=Math.min(.075,Math.max(0,t-last));last=t;
    boost+=((powered?1:0)-boost)*(1-Math.exp(-dt*9));
    const run=Math.min(1,speed/6);
    phase+=dt*(1.7+run*4.3+boost);
    head.position.y=1.52+.09*Math.sin(phase)-.38*boost;
    head.rotation.set(-.18*run-.22*boost,.112*Math.sin(phase*.63),.05*Math.cos(phase));
    mantle.scale.x=.85+.051*Math.sin(phase);mantle.scale.y=1.12-.054*Math.sin(phase);
    let n=0;
    for(let k=0;k<arms;k++){
      const side=k%2===0?1:-1,front=k<2,raised=k===2||k===3;
      const angle=side*(Math.PI*(.125+.25*(k>>1))-(front?.19*boost:0));
      const dx=Math.sin(angle),dz=-Math.cos(angle),wave=phase+k*2.48;
      for(let i=0;i<=rings;i++){
        const u=i/rings,radius=.362*(1-u)**1.04+.009;
        // Alternating push and recovery along the floor. Outside arms curl
        // back towards the animal and expose their undersides.
        const curl=Math.max(0,(u-.53)/.47);
        const reach=front?1.06*boost:0;
        const r=.42+(2.97+reach+.18*Math.sin(wave))*u-(raised?1.97:front?.71:.29)*curl**2;
        const lateral=.35*Math.sin(wave-7*u)*u+.18*Math.sin(k+u*9);
        const height=head.position.y*.77*(1-u)**4+radius+.038+
          (.11+.29*run)*Math.max(0,Math.sin(wave-8*u))*u+
          (raised?2.12+.51*Math.cos(wave):front?.67*(1-boost):.14)*curl**1.47-(raised?.74:0)*curl**8;
        path[i].set(r*dx-dz*lateral,height,r*dz+dx*lateral);
        if(front&&catchPose){
          // Use the actual first pair of arms, including both rows of suckers.
          // The last quarter curves around the waist from opposite sides.
          const {grip,distance,y,size}=catchPose;
          const f=Math.min(1,u/.73),wrap=Math.max(0,(u-.73)/.27)*2.67;
          const x=side*(.31/size*Math.cos(wrap)+.52*Math.sin(f*Math.PI));
          const Y=1.27+(y-1.27)*f*f*(3-2*f)+side*(.12+.055*wrap);
          const z=-.32-(distance-.32)*f-.32/size*Math.sin(wrap);
          path[i].x+=(x-path[i].x)*grip;
          path[i].y+=(Y-path[i].y)*grip;
          path[i].z+=(z-path[i].z)*grip;
        }
      }
      for(let i=0;i<=rings;i++){
        const u=i/rings,radius=.362*(1-u)**1.04+.009;
        tangent.subVectors(path[Math.min(rings,i+1)],path[Math.max(0,i-1)]).normalize();
        lateral.set(-dz,0,dx);lateral.addScaledVector(tangent,-lateral.dot(tangent)).normalize();
        belly.crossVectors(tangent,lateral).normalize();
        const twist=side*((raised?1.56:.64)+.48*Math.sin(u*6+wave*.5));
        for(let j=0;j<=sides;j++){
          const a=2*Math.PI*j/sides+twist;
          normal.copy(lateral).multiplyScalar(Math.cos(a)).addScaledVector(belly,Math.sin(a));
          const offset=3*(k*count+i*(sides+1)+j);
          point.copy(path[i]).addScaledVector(normal,radius).toArray(vertices,offset);normal.toArray(normals,offset);
        }
        if(i>=4&&i<=30&&!(i%2))for(const s of [-1,1]){
          const a=twist+s*.45;
          normal.copy(belly).multiplyScalar(Math.cos(a)).addScaledVector(lateral,Math.sin(a));
          item.position.copy(path[i]).addScaledVector(normal,radius);
          item.quaternion.setFromUnitVectors(axis,normal);item.scale.setScalar(radius*.325);
          item.updateMatrix();cups.setMatrixAt(n++,item.matrix);
        }
      }
    }
    shape.attributes.position.needsUpdate=shape.attributes.normal.needsUpdate=cups.instanceMatrix.needsUpdate=true;
  }
  animate(0);
  return {group,animate,dispose(){
    group.removeFromParent();pattern.dispose();shape.dispose();ball.dispose();cupGeo.dispose();
    bumps.geometry.dispose();bumps.dispose();cups.dispose();
    for(const m of [skin,ochre,iris,bone,glint])m.dispose();
  }};
}
