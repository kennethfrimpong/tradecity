import * as T from 'three';

// Local -Z is forward. Only the capsule participates in gameplay collision.
// Stance toes stay planted as the player turns, then alternate steps to new contacts.
export function beastRig(kind){
  const crab=kind==='crab', group=new T.Group(),body=new T.Group();
  group.add(body);
  const V=T.Vector3,up=new V(0,1,0),cross=new V(),hinge=new V(),diff=new V(),ankle=new V(),hip=new V();
  const sphere=new T.SphereGeometry(1,18,12),cone=new T.CylinderGeometry(.31,1,1,9);
  const shell=new T.MeshStandardMaterial({color:crab?0xac341b:0x2e1b3a,metalness:.29,roughness:.35});
  const dark=new T.MeshStandardMaterial({color:crab?0x43202a:0x110f1f,roughness:.48});
  const edge=new T.MeshStandardMaterial({color:crab?0xff953e:0x9066aa,metalness:.2});
  const light=new T.MeshBasicMaterial({color:crab?0xffdf75:0x78fff2});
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
  const y=crab?.72:.69;
  oval(body,dark,0,-.09,0,crab?.7:.41,.31,.54);
  const head=new T.Group();body.add(head);head.position.z=crab?-.36:-.43;
  const pincers=[],legs=[];
  if(crab){
    oval(body,shell,0,.09,0,.82,.34,.62);
    oval(body,edge,0,.01,.015,.86,.113,.644);
    for(let i=-4;i<=4;i++){
      const a=i*.35;
      spike(body,edge,.59*Math.sin(a),.32,.49*Math.cos(a),.073,.25-.017*Math.abs(i),.076).rotation.x=.7;
      oval(body,dark,i*.104,-.14,-.466+.009*i*i,.055,.12,.1);
    }
  }else{
    oval(body,shell,0,.22,.61,.56,.57,.79).rotation.x=-.21;
    oval(body,dark,0,.12,-.13,.458,.37,.51);
    for(const side of [-1,1])for(let i=0;i<4;i++){
      const plate=oval(body,i===2?light:edge,side*(.16+.028*i),.74-.033*i,.51+.185*i,.057,.036,.228);
      plate.rotation.set(.14+i*.16,-side*.86,side*.27);
    }
  }
  for(const side of [-1,1]){
    if(crab){
      const stalk=spike(head,dark,.29*side,.25,-.105,.071,.46,.07);
      stalk.rotation.z=-side*.22;
      oval(head,dark,.34*side,.45,-.12,.113,.115,.107);
      oval(head,light,.34*side,.447,-.174,.11,.081,.09);
      oval(head,dark,.34*side,.446,-.257,.019,.065,.015);
      const arm=new T.Group();arm.position.set(side*.545,-.05,-.31);body.add(arm);
      const paw=new T.Group();arm.add(paw);paw.position.set(.444*side,.124,-.505);
      oval(arm,shell,.243*side,.07,-.23,.152,.143,.399).rotation.y=-side*.74;
      oval(paw,shell,0,0,-.088,.263,.302,.331);
      const jaw=new T.Group();paw.add(jaw);
      for(const d of [-1,1]){
        const base=d===1?jaw:paw;
        spike(base,shell,0,d*.14,-.405,.152,.51,.11).rotation.x=-Math.PI/2;
        spike(base,edge,0,d*.09,-.63,.053,.16,.062).rotation.x=-Math.PI/2-d*.99;
        for(let i=0;i<3;i++)spike(base,edge,0,d*.074,-.29-.09*i,.034,.084,.033).rotation.z=d>0?Math.PI:0;
      }
      pincers.push({arm,jaw,side});
    }else{
      oval(head,shell,0,.054,-.12,.38,.32,.322);
      for(let j=0;j<4;j++){
        const size=[.091,.063,.044,.046][j];
        const x=[.094,.235,.285,.155][j],v=[.046,.106,.21,.245][j],z=[-.422,-.354,-.256,-.335][j];
        oval(head,dark,x*side,v,z,size*1.24,size*1.24,size);
        oval(head,light,x*side,v,z-.031,size,size,size);
      }
      oval(head,dark,.132*side,-.13,-.31,.115,.135,.133);
      spike(head,edge,.131*side,-.27,-.373,.074,.286,.07).rotation.set(-.28,0,Math.PI-side*.27);
    }
    for(let j=0;j<4;j++){
      const offset=(j-1.5),z=offset*(crab?.45:.81)+.13;
      const x=side*((crab?1.4:1.62)-offset*offset*.16);
      const toe=new V(x,.024,z);
      const parts=[spike(group,shell,0,0,0,.1,1,.1),spike(group,dark,0,0,0,.088,1,.088),spike(group,shell,0,0,0,.074,1,.074)];
      const cap=oval(group,crab?edge:shell,0,0,0,.095,.098,.096);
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
  function animate(t,speed,powered){
    const dt=Math.max(.001,Math.min(.068,t-(last??t-.016)));
    group.updateWorldMatrix(true,false);
    position.setFromMatrixPosition(group.matrixWorld);
    group.getWorldQuaternion(turn);rot.copy(turn).invert();
    delta.subVectors(position,prev).applyQuaternion(rot);
    const reset=last==null||delta.length()>2;
    if(reset){delta.set(0,0,0);prior.copy(turn);}
    velocity.copy(delta).multiplyScalar(1/dt);velocity.y=0;
    if(velocity.length()<.01)velocity.z=-speed;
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
      jaw.rotation.x=.22+.13*Math.cos(3*t)+burst*(.32+.42*Math.sin(t*22));
      arm.rotation.x=.095*Math.cos(phase*6.283+side)+.25*burst;
      arm.rotation.y=side*(.086+.125*Math.cos(t*3.2)+.246*burst);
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
    group.removeFromParent();sphere.dispose();cone.dispose();
    for(const m of [shell,dark,edge,light])m.dispose();
    for(const b of batches.values())b.mesh.dispose();
  }};
}
