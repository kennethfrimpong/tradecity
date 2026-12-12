import * as T from 'three';

function surface(width,height,draw,roughness){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  let n=17937;
  const random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  draw(canvas.getContext('2d'),random);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return new T.MeshStandardMaterial({map,roughness});
}

// Regulation 39-board maple, individual stave joints, rays, oil track,
// reflections from the suspended fixtures, sight dots and seven range arrows.
export function maple(){
  return surface(512,2048,(c,r)=>{
    for(let i=0;i<39;i++){
      const x=i*512/39;
      for(let y=-r()*360;y<2048;){
        const length=130+r()*250;
        c.fillStyle='hsl('+(33+r()*6)+' 60% '+(56+r()*15)+'%)';
        c.fillRect(x,y,14,length+1);
        c.fillStyle='#53270852';c.fillRect(x,y,1,length);c.fillRect(x,y,13,1);
        for(let j=0;j<35;j++){
          const a=x+r()*11,b=y+r()*length;
          c.strokeStyle=j%3?'#4721081e':'#fffceb39';c.lineWidth=.4+r();
          c.beginPath();c.moveTo(a,b);c.quadraticCurveTo(a+r()*4,b+28,a,b+40+r()*65);c.stroke();
        }
        y+=length;
      }
    }
    const g=c.createLinearGradient(0,0,512,0);
    for(const [t,v] of [[0,'#4d2e2955'],[.07,'#fff5dc50'],[.22,'#ffc07618'],[.64,'#fff0c511'],[.91,'#fff5dc55'],[1,'#4d2e2933']])g.addColorStop(t,v);
    c.fillStyle=g;c.fillRect(0,0,512,2048);
    for(let j=0;j<5;j++){
      const y=260+j*370;
      const beam=c.createLinearGradient(0,y-62,0,y+62);
      beam.addColorStop(0,'#fff9dd00');beam.addColorStop(.5,'#fff9dd70');beam.addColorStop(1,'#fff9dd00');
      c.fillStyle=beam;c.fillRect(0,y-62,512,124);
    }
    c.fillStyle='#4c2414';
    for(let i=-3;i<=3;i++){
      const x=256+i*65.6,y=505-Math.abs(i)*38;
      c.beginPath();c.moveTo(x,y+22);c.lineTo(x-13,y);c.lineTo(x+13,y);c.fill();
      c.beginPath();c.ellipse(x,228,7,1.8,0,0,Math.PI*2);c.fill();
    }
  },.29);
}

export function reservoir(){
  const water=surface(512,512,(c,r)=>{
    c.fillStyle='#316e78';c.fillRect(0,0,512,512);
    for(let i=0;i<12000;i++){
      c.fillStyle=i%3?'#02374039':'#a6ede965';
      const x=r()*512,y=r()*512;
      c.beginPath();c.ellipse(x,y,r()*12+.25,r()*.94+.24,.21*Math.sin(y*.21+x*.01),0,7);c.fill();
    }
  },.23);
  water.map.repeat.set(7,8);
  water.bumpMap=water.map;water.bumpScale=.06;
  return water;
}

export function trackEdge(scene,trackAt,lapLength,trackY){
  const tyres=[],tufts=[];
  const dummy=new T.Object3D();
  for(let s=0;s<lapLength;s+=.77){
    const p=trackAt(s);
    const sign=Math.sign(p.bend);
    if(Math.abs(p.bend)>.026){
      const v=trackAt(s,sign*7.61);
      for(let j=0;j<4;j++){
        dummy.position.set(v.x,trackY(v.x,v.z)+.13+.211*j,v.z);
        dummy.rotation.y=s;dummy.updateMatrix();tyres.push(dummy.matrix.clone());
      }
    }
    for(const side of [-1,1]){
      const t=trackAt(s,side*(9.1+Math.sin(s*7)*.36));
      if(t.z<240||t.x>18)continue;
      dummy.position.set(t.x,0,t.z);
      dummy.rotation.y=s*112.36;dummy.scale.set(1,.87+.49*Math.sin(s*3.12),1);
      dummy.updateMatrix();tufts.push(dummy.matrix.clone());
      dummy.scale.setScalar(1);
    }
  }
  // The barriers wrap the entire circuit. Pack only the visible part
  // of each instance buffer before Three uploads it, including its colours.
  const batches=[];
  const instance=(geo,m,matrices,reach)=>{
    const o=new T.InstancedMesh(geo,m,matrices.length);
    matrices.forEach((matrix,i)=>o.setMatrixAt(i,matrix));
    o.computeBoundingSphere();
    o.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const centers=matrices.map(m=>new T.Vector3().setFromMatrixPosition(m));
    batches.push({o,matrices,centers,reach});
    o.receiveShadow=true;scene.add(o);return o;
  };
  const profile=[[.194,-.1],[.303,-.1],[.346,-.087],[.358,-.061],[.358,.06],[.346,.087],[.31,.1],[.19,.1],[.194,-.1]];
  const tyre=instance(new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),18),new T.MeshStandardMaterial({roughness:.87}),tyres,65);
  tyres.forEach((_,i)=>tyre.setColorAt(i,new T.Color((i>>4)%5===0?0x933825:0x28272b)));
  tyre.instanceColor.setUsage(T.DynamicDrawUsage);
  const paint=tyre.instanceColor.clone();
  const positions=[],colors=[];
  for(let i=0;i<33;i++){
    const x=Math.sin(i*17)*.42,z=Math.sin(i*9.7)*.38;
    positions.push(x-.026,0,z,x+.026,0,z,x+.092,.24+.15*Math.cos(i*2),z+.12);
    colors.push(.032,.06,.01,.035,.067,.018,.29,.38,.087);
  }
  const grass=new T.BufferGeometry();
  grass.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  grass.setAttribute('color',new T.Float32BufferAttribute(colors,3));grass.computeVertexNormals();
  instance(grass,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),tufts,30);
  const clip=new T.Matrix4(),view=new T.Frustum(),sphere=new T.Sphere(new T.Vector3(),1);
  return (camera,racing)=>{
    view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const {o,matrices,centers,reach} of batches){
      let n=0;
      for(let i=0;i<matrices.length;i++){
        if((racing||camera.position.y<16)&&camera.position.distanceToSquared(centers[i])>reach*reach)continue;
        sphere.center.copy(centers[i]);
        if(!view.intersectsSphere(sphere))continue;
        o.setMatrixAt(n,matrices[i]);
        if(o.instanceColor)o.instanceColor.copyAt(n,paint,i);
        n++;
      }
      o.count=n;
      if(!n)continue;
      for(const attr of [o.instanceMatrix,o.instanceColor]){
        if(!attr)continue;
        attr.clearUpdateRanges();
        attr.addUpdateRange(0,n*attr.itemSize);
        attr.needsUpdate=true;
      }
    }
  };
}
