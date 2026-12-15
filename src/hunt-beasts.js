import * as T from 'three';
import {bristles,hideTexture} from './wildlife-surface.js';

// Local -Z is forward. Only the capsule participates in gameplay collision.
// Stance toes stay planted as the player turns, then alternate steps to new contacts.
export function beastRig(kind){
  const crab=kind==='crab', group=new T.Group(),body=new T.Group();
  group.add(body);
  const scale=crab?2.26:2.12;group.scale.setScalar(scale);
  const V=T.Vector3,up=new V(0,1,0),cross=new V(),hinge=new V(),diff=new V(),ankle=new V(),hip=new V();
  const sphere=new T.SphereGeometry(1,18,12),cone=new T.CylinderGeometry(.31,1,1,9);
  const map=crab?hideTexture(0x630e0a,0xff8433):hideTexture(0x150e0f,0x87432b);
  const shell=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.026,roughness:crab?.32:.68});
  const dark=new T.MeshStandardMaterial({color:crab?0x361816:0x191310,roughness:.42});
  const edge=new T.MeshStandardMaterial({color:crab?0xffad57:0x934423,roughness:.47});
  const light=new T.MeshStandardMaterial({color:0x100c0a,roughness:.085,metalness:.14});
  const catchlight=new T.MeshBasicMaterial({color:0xfff0ce});
  const hair=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.92});
  const tuft=crab?null:bristles(2300),brush=crab?null:bristles(155,true);
  // Batch the rigid plates, sockets and even the moving limbs by finish.
  const batches=new Map(),matrix=new T.Matrix4();
  function make(parent,geo,m,x,y,z,w,h,d){
    const o=new T.Object3D();o.position.set(x,y,z);o.scale.set(w,h,d);
    parent.add(o);
    const k=geo.uuid+m.uuid;
    if(!batches.has(k))batches.set(k,{geo,m,nodes:[]});
    batches.get(k).nodes.push(o);return o;
  }
  const oval=(parent,m,...p)=>make(parent,sphere,m,...p);
  const spike=(parent,m,...p)=>make(parent,cone,m,...p);
  const y=crab?.89:.87;
  oval(body,dark,0,-.09,0,crab?.7:.41,.31,.54);
  const head=new T.Group();body.add(head);head.position.z=crab?-.36:-.43;
  const pincers=[],legs=[];
  if(crab){
    oval(body,shell,0,.09,0,.82,.34,.62);
    oval(body,edge,0,.01,.015,.86,.074,.644);
    // Scutes and the saw-toothed margin of the carapace.
    for(let j=-3;j<=3;j++){
      const x=j*.189;
      oval(body,shell,x,.303-x*x*.34,.012,.147,.137,.46-.35*x*x).rotation.z=-x*.73;
      for(let i=0;i<4;i++)oval(body,edge,x,.425-x*x*.41-.014*i*i,.11*i,.018,.017,.024);
    }
    for(let i=-4;i<=4;i++){
      const a=i*.35;
      spike(body,edge,.59*Math.sin(a),.32,.49*Math.cos(a),.073,.25-.017*Math.abs(i),.076).rotation.x=.7;
      oval(body,dark,i*.104,-.14,-.466+.009*i*i,.055,.12,.1);
    }
  }else{
    const abdomen=oval(body,shell,0,.31,.61,.61,.61,.88);abdomen.rotation.x=-.31;
    make(abdomen,tuft,hair,0,0,0,1,1,1);
    const thorax=oval(body,dark,0,.12,-.13,.458,.37,.51);
    make(thorax,tuft,hair,0,0,0,1,1,1);
    for(const side of [-1,1])for(let i=0;i<4;i++){
      const plate=oval(body,i===2?dark:edge,side*(.16+.028*i),.907-.026*i*i,.51+.138*i,.057,.036,.228);
      plate.rotation.set(.14+i*.16,-side*.75,side*.27);
    }
  }
  for(const side of [-1,1]){
    if(crab){
      const stalk=spike(head,dark,.29*side,.25,-.105,.071,.46,.07);
      stalk.rotation.z=-side*.22;
      oval(head,dark,.34*side,.45,-.12,.113,.115,.107);
      oval(head,edge,.34*side,.447,-.174,.107,.094,.092);
      oval(head,shell,.342*side,.528,-.185,.136,.041,.132).rotation.z=.43*side;
      oval(head,light,.34*side,.447,-.223,.089,.078,.073);
      oval(head,catchlight,.312*side,.48,-.29,.012,.015,.01);
      for(let i=0;i<5;i++){
        spike(body,shell,side*(.85-.015*i*i),.092,-.21+i*.14,.085,.275,.068).rotation.z=-side*1.16;
        oval(head,dark,side*(.04+i*.039),-.055,-.258+i*.009,.027,.127,.065).rotation.z=-side*.33;
      }
      spike(head,edge,.129*side,.065,-.381,.026,.43,.024).rotation.set(-1.29,0,-side*.45);
      oval(head,dark,.34*side,.446,-.257,.019,.065,.015);
      const arm=new T.Group();arm.position.set(side*.545,-.05,-.31);body.add(arm);
      const paw=new T.Group();arm.add(paw);paw.position.set(.444*side,.124,-.505);
      oval(arm,shell,.243*side,.07,-.23,.152,.143,.399).rotation.y=-side*.74;
      paw.scale.setScalar(side===1?1.26:1.12);
      oval(paw,shell,0,0,-.088,.258,.302,.331);
      for(let i=0;i<6;i++){
        spike(paw,shell,side*.107,.265-.006*i*i,.044-.07*i,.049,.13,.047).rotation.x=-.45;
        oval(paw,edge,side*.235,.044-.006*i*i,.032-.055*i,.021,.031,.028);
      }
      const jaw=new T.Group();paw.add(jaw);
      for(const d of [-1,1]){
        const base=d===1?jaw:paw;
        spike(base,shell,0,d*.14,-.405,.152,.51,.11).rotation.x=-Math.PI/2;
        spike(base,dark,0,d*.076,-.63,.059,.238,.067).rotation.x=-Math.PI/2-d*.99;
        for(let i=0;i<6;i++)spike(base,edge,0,d*(.049+i*.012),-.276-.055*i,.025,.115-i*.006,.027).rotation.z=d>0?Math.PI:0;
      }
      pincers.push({arm,jaw,side});
    }else{
      if(side===1){const face=oval(head,shell,0,.054,-.12,.38,.32,.322);
      make(face,tuft,hair,0,0,0,1,1,1);}
      oval(head,shell,.256*side,-.146,-.277,.091,.144,.101);
      spike(head,dark,.239*side,-.22,-.406,.067,.21,.067).rotation.x=-2.1;
      for(let j=0;j<4;j++){
        const size=[.091,.063,.044,.046][j];
        const x=[.094,.235,.285,.155][j],v=[.046,.106,.21,.245][j],z=[-.422,-.354,-.256,-.335][j];
        oval(head,dark,x*side,v,z,size*1.24,size*1.24,size);
        oval(head,light,x*side,v,z-.047,size,size,size);
        oval(head,catchlight,x*side-size*.27,v+size*.33,z-.047-size*.9,size*.185,size*.164,size*.11);
      }
      oval(head,dark,.132*side,-.13,-.31,.115,.135,.133);
      spike(head,light,.083*side,-.42,-.36,.047,.184,.039).rotation.z=Math.PI+side*.72;
      spike(head,dark,.131*side,-.27,-.373,.083,.31,.076).rotation.set(-.28,0,Math.PI-side*.27);
    }
    for(let j=0;j<4;j++){
      const offset=(j-1.5),z=offset*(crab?.45:.81)+.13;
      const x=side*((crab?1.4:1.62)-offset*offset*.16);
      const toe=new V(x,.024,z);
      const parts=[spike(group,shell,0,0,0,.1,1,.1),spike(group,dark,0,0,0,.088,1,.088),spike(group,shell,0,0,0,.074,1,.074)];
      if(!crab)for(const part of parts.slice(0,2))make(part,brush,hair,0,0,0,1,1,1);
      for(const part of parts.slice(0,2)){
        oval(part,crab?dark:edge,0,-.26,0,.877,.056,.877);
        oval(part,shell,0,-.42,0,1.05,.134,1.05);
      }
      const cap=oval(group,crab?shell:edge,0,0,0,.095,.098,.096);
      const band=oval(group,edge,0,0,0,.066,.07,.067);
      legs.push({side,j,parts,cap,band,toe,home:toe.clone(),goal:toe.clone(),start:toe.clone(),
        set:(j+(side>0?1:0))%2,step:1});
    }
  }
  for(const b of batches.values()){
    b.mesh=new T.InstancedMesh(b.geo,b.m,b.nodes.length);
    b.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    b.mesh.frustumCulled=false;group.add(b.mesh);
  }
  const prev=new V(),position=new V(),delta=new V(),velocity=new V(),turn=new T.Quaternion(),prior=new T.Quaternion(),rot=new T.Quaternion();
  const inverse=new T.Matrix4();
  let last,phase=0,burst=0,lean=0,rate=0;
  function link(o,a,b){
    o.position.lerpVectors(a,b,.5);
    diff.subVectors(b,a);o.scale.y=diff.length()+.033;
    o.quaternion.setFromUnitVectors(up,diff.normalize());
  }
  function animate(t,speed,powered,catchPose){
    const dt=Math.max(.001,Math.min(.068,t-(last??t-.016)));
    group.updateWorldMatrix(true,false);
    position.setFromMatrixPosition(group.matrixWorld);
    group.getWorldQuaternion(turn);rot.copy(turn).invert();
    delta.subVectors(position,prev).applyQuaternion(rot).divideScalar(scale);
    const reset=last==null||delta.length()>2;
    if(reset){delta.set(0,0,0);prior.copy(turn);}
    velocity.copy(delta).multiplyScalar(1/dt);velocity.y=0;
    if(velocity.length()<.01)velocity.z=-speed/scale;
    velocity.clampLength(0,11);
    rot.multiply(prior);
    const stride=Math.min(1,Math.max(speed,velocity.length())*.28);
    rate+=(stride-rate)*(1-Math.exp(-dt*13));
    burst+=((powered?1:0)-burst)*(1-Math.exp(-dt*9));
    lean+=(velocity.x*.016-lean)*(1-Math.exp(-dt*8));
    phase+=dt*(1.1+rate*3.3+burst*2);
    body.position.y=y+.02*Math.sin(3*t)+rate*.057*Math.sin(phase*4*Math.PI)-.109*burst;
    body.rotation.set(-.087*rate-.1*burst,.052*rate*Math.cos(phase*6.283),-lean+.03*Math.sin(phase*6.283));
    head.rotation.y=.146*Math.sin(2.8*t);head.rotation.x=.065*Math.cos(t*3)-.11*burst;
    for(const {jaw,arm,side} of pincers){
      jaw.rotation.x=.38+.22*Math.cos(3*t+side)+burst*(.3+.57*Math.sin(t*19+side));
      arm.rotation.x=.095*Math.cos(phase*6.283+side)+.25*burst;
      arm.rotation.y=side*(-.044+.093*Math.cos(t*2.2)+.356*burst);
      if(catchPose){
        const f=catchPose.grip;
        arm.rotation.y=side*(.16+.50*f);
        arm.rotation.x=-.18*f;
        jaw.rotation.x=.87-.77*f;
      }
    }
    for(const l of legs){
      const {side,j,toe,home,goal,start,parts}=l;
      if(reset){toe.copy(home);l.step=1;}
      for(const v of [toe,goal,start])v.applyQuaternion(rot).sub(delta);
      if(l.step>=1){
        toe.y=.024;
        const drift=toe.distanceTo(home);
        if(drift>.54||Math.floor(phase*2)%2===l.set&&(rate>.1||drift>.105)){
          start.copy(toe);goal.copy(home).addScaledVector(velocity,.075/(1+burst*.7));l.step=0;
        }
      }
      if(l.step<1){
        l.step=Math.min(1,l.step+dt*(7+rate*4+burst*5));
        const u=l.step;toe.lerpVectors(start,goal,u*u*(3-2*u));toe.y=.024+Math.sin(u*Math.PI)*(.135+rate*.155);
      }
      hip.set(side*(crab?.52:.304),0,(j-1.5)*.177).applyQuaternion(body.quaternion).add(body.position);
      ankle.copy(toe);ankle.x-=side*.11;ankle.y+=.335;
      // Two-link IK in the plane through the foot, shoulder and knee pole.
      diff.subVectors(ankle,hip);
      const span=diff.length();diff.normalize();
      cross.copy(up).addScaledVector(diff,-diff.y).normalize();
      const len=crab?.69:.91;
      hinge.lerpVectors(hip,ankle,.5).addScaledVector(cross,Math.sqrt(Math.max(.014,len*len-span*span*.25)));
      link(parts[0],hip,hinge);link(parts[1],hinge,ankle);link(parts[2],ankle,toe);
      l.cap.position.copy(hinge);l.band.position.copy(ankle);
    }
    prev.copy(position);prior.copy(turn);last=t;
    group.updateMatrixWorld(true);
    inverse.copy(group.matrixWorld).invert();
    for(const b of batches.values()){
      for(let i=0;i<b.nodes.length;i++){
        matrix.multiplyMatrices(inverse,b.nodes[i].matrixWorld);
        b.mesh.setMatrixAt(i,matrix);
      }
      b.mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {group,animate,dispose(){
    group.removeFromParent();sphere.dispose();cone.dispose();brush?.dispose();tuft?.dispose();map.dispose();
    for(const m of [shell,dark,edge,light,catchlight,hair])m.dispose();
    for(const b of batches.values())b.mesh.dispose();
  }};
}
