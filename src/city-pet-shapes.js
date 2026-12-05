import * as THREE from 'three';

// New animals grown from the Chihuahua base mesh, whose face, eyes and coat already read well.
// Each design bends the ears, reworks the muzzle and rebuilds the tail in the base's rest space
// (the four-legged pose the mesh was modelled in: +z is the nose, +y the back, x the side).
// The original rest positions are kept, so skin weights, face shapes, fur and coat markings are
// all worked out on the familiar Chihuahua layout and simply follow the new shape.

const {smoothstep,lerp}=THREE.MathUtils;
const v=(x,y,z)=>new THREE.Vector3(x,y,z);

// The right ear, measured from the mesh: base, long axis, width axis and the way its cup faces.
const EAR={origin:v(.263,.56,.495),axis:v(.196,.971,.134),across:v(-.963,.164,.215),face:v(.187,-.171,.967),length:.37};
// The tail curls up from the rump and back over the hips; its centreline from root to tip. The tail
// hangs from the hips, which stay level when the body stands, so +y here is up and -z is behind.
const TAIL=new THREE.CatmullRomCurve3([v(0,.05,-.755),v(0,.07,-.86),v(0,.15,-.91),v(0,.27,-.90),
  v(0,.35,-.83),v(0,.37,-.74),v(0,.30,-.66),v(0,.22,-.61)]);
const EYE={x:.152,y:.423,z:.80};

const designs={
  // Long, soft drop ears hanging beside the cheeks, a longer muzzle and a tail carried up like a flag.
  beagle:{
    ear:{hang:v(.05,-1,.10),turn:.5,hinge:v(.05,-.03,.0),length:1.55,width:1.25,flat:.42,tip:.6,root:.10},
    muzzle:{reach:.17,lower:.02,widen:.22},
    tail:{curve:[v(0,.05,-.755),v(0,.12,-.90),v(0,.28,-1.00),v(0,.46,-1.05),v(0,.60,-1.04)],radius:[1.35,1.15,.8]},
    body:1.07,
  },
  // Lop ears: long and broad, folding over at the crown and hanging flat to below the jaw.
  rabbit:{
    ear:{hang:v(.05,-1,.12),turn:.45,hinge:v(.05,.0,-.01),length:1.95,width:1.35,flat:.40,tip:.75,root:.09},
    muzzle:{reach:-.075,lower:.01,widen:.20,cheeks:.22},
    tail:{ball:.088},
    body:1.12,
  },
  // Small upright rounded ears, a fine muzzle and a big bushy tail held up along the back.
  squirrel:{
    ear:{length:.50,width:.62,flat:.75,tip:.2,root:.04},
    muzzle:{reach:-.02,lower:0,widen:-.05},
    tail:{curve:[v(0,.05,-.755),v(0,.10,-.95),v(0,.32,-1.07),v(0,.60,-1.09),v(0,.85,-1.06),v(0,1.02,-1.12),v(0,1.08,-1.25)],
      radius:[1.2,3.0,3.1,2.4]},
    body:.96,
  },
};

function earShape(design) {
  if(!design)return null;
  const {axis,across,face,origin,length}=EAR;
  let rotation=new THREE.Quaternion();
  if(design.hang){
    const down=design.hang.clone().normalize();
    // The cup turns in to lie against the head; its back faces out, and a little forward so the
    // ear frames the face from the front.
    const inward=v(-1,0,-(design.turn??0));
    inward.addScaledVector(down,-inward.dot(down)).normalize();
    const width=new THREE.Vector3().crossVectors(inward,down);
    const from=new THREE.Matrix4().makeBasis(axis,across,face);
    const to=new THREE.Matrix4().makeBasis(down,width,inward);
    rotation.setFromRotationMatrix(to.multiply(from.transpose()));
  }
  const identity=new THREE.Quaternion(),turn=new THREE.Quaternion(),local=new THREE.Vector3();
  // The ear folds at a root just clear of the skull; everything above it turns as one piece.
  const root=design.root,pivot=origin.clone().addScaledVector(axis,root);
  return (p,out)=>{
    local.copy(p).sub(origin);
    const along=local.dot(axis),side=local.dot(across),depth=local.dot(face);
    // Only the ear rises this far along its own axis; the crown, far in toward the middle, is left out.
    const w=smoothstep(along,root-.005,root+.04)*(1-smoothstep(side,.22,.30))*smoothstep(p.x,.06,.12);
    if(w<=0)return out.copy(p);
    const reach=Math.max(0,along)/length;
    // Widen toward the tip so the point becomes a rounded leaf.
    const spread=design.width*(1+design.tip*smoothstep(reach,.35,1));
    out.copy(axis).multiplyScalar((along-root)*lerp(1,design.length,w))
      .addScaledVector(across,side*lerp(1,spread,w))
      .addScaledVector(face,depth*lerp(1,design.flat,w));
    turn.copy(identity).slerp(rotation,w);
    out.applyQuaternion(turn).add(pivot);
    if(design.hinge)out.addScaledVector(design.hinge,w);
    return out;
  };
}

function muzzleShape(design) {
  return (p,out)=>{
    const eye=1-smoothstep(Math.hypot((p.x-EYE.x)/.10,(p.y-EYE.y)/.085),.8,1.4);
    const front=smoothstep(p.z,.78,.95)*(1-eye)*(1-smoothstep(p.y,.47,.56));
    out.copy(p);
    out.z+=design.reach*front;
    out.y-=design.lower*front;
    out.x*=1+design.widen*front;
    if(design.cheeks){
      const cheek=smoothstep(p.z,.62,.78)*(1-smoothstep(p.z,.86,.94))*smoothstep(p.y,.16,.26)*(1-smoothstep(p.y,.36,.42));
      out.x*=1+design.cheeks*cheek;
      // Rounded whisker pads either side of the split lip, under the nose.
      const pad=(1-smoothstep(Math.hypot((p.x-.065)/.05,(p.y-.27)/.04),.6,1.2))*smoothstep(p.z,.80,.88);
      out.z+=.028*design.cheeks/.22*pad;out.x+=.012*pad;
    }
    return out;
  };
}

function tailShape(design) {
  const samples=TAIL.getSpacedPoints(240),radius=.06;
  const target=design.curve?new THREE.CatmullRomCurve3(design.curve):null;
  const tangent=new THREE.Vector3(),normal=new THREE.Vector3(),side=v(1,0,0);
  const offset=new THREE.Vector3(),centre=new THREE.Vector3();
  const frame=(curve,s,t,n)=>{curve.getTangentAt(s,t);n.crossVectors(t,side).normalize();};
  const thickness=s=>{
    const r=design.radius??[1];
    const f=s*(r.length-1),i=Math.min(r.length-2,Math.floor(f));
    return r.length===1?r[0]:lerp(r[i],r[i+1],f-i);
  };
  return (p,out)=>{
    out.copy(p);
    if(p.z>-.55||p.y<-.04)return out;
    let best=Infinity,index=0;
    for(let i=0;i<samples.length;i++){const d=samples[i].distanceToSquared(p);if(d<best){best=d;index=i;}}
    const s=index/(samples.length-1),distance=Math.sqrt(best);
    // Tail, not rump or back: close to the centreline, and clear of the back where the tip curls over.
    const onTail=(1-smoothstep(distance,.068,.088))*smoothstep(s,.02,.10)
      *(p.z>-.74?smoothstep(p.y,.15,.19):1);
    if(onTail<=0)return out;
    TAIL.getPointAt(s,centre);frame(TAIL,s,tangent,normal);
    offset.copy(p).sub(centre);
    const a=offset.dot(normal),b=offset.x,c=offset.dot(tangent);
    if(design.ball){
      // A round puff: the tail's length wraps over a ball fixed at the root.
      const root=TAIL.getPointAt(0),up=v(0,.45,-1).normalize(),r=design.ball;
      const n0=new THREE.Vector3().crossVectors(up,side).normalize();
      const angle=Math.atan2(b,a),bend=Math.PI*s;
      out.copy(root).addScaledVector(up,r*(1-Math.cos(bend)))
        .addScaledVector(n0,r*Math.sin(bend)*Math.cos(angle)).addScaledVector(side,r*Math.sin(bend)*Math.sin(angle));
    }else{
      const k=thickness(s);
      target.getPointAt(s,out);frame(target,s,tangent,normal);
      out.addScaledVector(normal,a*k).addScaledVector(side,b*k).addScaledVector(tangent,c);
    }
    return out.lerp(p,1-onTail);
  };
}

function bodyShape(width) {
  return (p,out)=>{
    // Torso and upper legs only: the head and paws keep their size.
    const torso=(1-smoothstep(p.z,.30,.45))*smoothstep(p.y,-.62,-.40);
    out.copy(p);out.x*=1+(width-1)*torso;
    return out;
  };
}

// Returns the rest-space shaping for a design, applied ear → muzzle → tail → body.
export function petShape(name) {
  const design=designs[name];
  if(!design)return null;
  const steps=[earShape(design.ear),muzzleShape(design.muzzle),tailShape(design.tail),
    design.body&&design.body!==1?bodyShape(design.body):null].filter(Boolean);
  const a=new THREE.Vector3(),b=new THREE.Vector3();
  return (point,out=new THREE.Vector3())=>{
    const mirror=point.x<0;
    a.set(Math.abs(point.x),point.y,point.z);
    for(const step of steps){step(a,b);a.copy(b);}
    return out.set(mirror?-a.x:a.x,a.y,a.z);
  };
}

// Reshapes a base geometry (positions in rest units × scale). Normals follow the deformation's
// inverse transpose, measured numerically, so lighting stays correct across seams.
export function reshapePetGeometry(geometry,scale,name) {
  const shape=petShape(name);
  if(!shape)return null;
  const position=geometry.getAttribute('position'),normal=geometry.getAttribute('normal');
  const rest=new Float32Array(position.count*3);
  const p=new THREE.Vector3(),q=new THREE.Vector3(),n=new THREE.Vector3(),h=1e-4;
  const columns=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()],plus=new THREE.Vector3(),minus=new THREE.Vector3();
  const jacobian=new THREE.Matrix3();
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i).multiplyScalar(1/scale);
    rest.set([p.x,p.y,p.z],i*3);
    for(let k=0;k<3;k++){
      q.copy(p);q.setComponent(k,p.getComponent(k)+h);shape(q,plus);
      q.copy(p);q.setComponent(k,p.getComponent(k)-h);shape(q,minus);
      columns[k].subVectors(plus,minus).multiplyScalar(1/(2*h));
    }
    shape(p,q);
    position.setXYZ(i,q.x*scale,q.y*scale,q.z*scale);
    if(normal){
      jacobian.set(columns[0].x,columns[1].x,columns[2].x,columns[0].y,columns[1].y,columns[2].y,
        columns[0].z,columns[1].z,columns[2].z);
      if(Math.abs(jacobian.determinant())>1e-9){
        jacobian.invert().transpose();
        n.fromBufferAttribute(normal,i).applyMatrix3(jacobian).normalize();
        normal.setXYZ(i,n.x,n.y,n.z);
      }
    }
  }
  position.needsUpdate=true;if(normal)normal.needsUpdate=true;
  geometry.userData.rest=rest;
  return shape;
}
