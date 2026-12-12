import * as T from 'three';

// Branch sprays on the existing trunk skeleton. One atlas for all the broadleaf
// clusters, one material, no transparent sorting or new per-leaf scene nodes.
export function makeCrowns(scene,bases,wind){
  let seed=3417;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const cv=document.createElement('canvas');cv.width=cv.height=256;
  const ctx=cv.getContext('2d');
  for(let i=0;i<58;i++){
    const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*98;
    const x=128+r*Math.cos(a),y=128+r*Math.sin(a);
    for(let j=0;j<19;j++){
      const t=rnd()*Math.PI*2;
      const light=.86+.31*rnd()-.28*y/256;
      ctx.fillStyle='rgb('+[213,248,173].map(c=>Math.round(c*light))+')';
      ctx.beginPath();ctx.ellipse(x+Math.cos(t)*rnd()*25,y+Math.sin(t)*rnd()*23,2+rnd()*4,3+rnd()*6,t,0,Math.PI*2);ctx.fill();
    }
  }
  const atlas=new T.CanvasTexture(cv);atlas.colorSpace=T.SRGBColorSpace;
  const breeze={value:0};
  const mat=new T.MeshLambertMaterial({map:atlas,side:T.DoubleSide,alphaTest:.36});
  mat.onBeforeCompile=s=>{
    s.uniforms.breeze=breeze;
    s.vertexShader='uniform float breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 p=instanceMatrix[3].xz;
      float gust=sin(.62*breeze+dot(p,vec2(.043,.078)));
      transformed.x+=.028*sin(breeze+dot(p,vec2(.19,.23)))*(.85+.38*gust);
      transformed.y+=.012*sin(4.1*breeze+position.x*4.+p.y);
    `);
  };
  const tuft=new T.PlaneGeometry(1,1,3,3);
  const vertex=tuft.attributes.position;
  for(let i=0;i<vertex.count;i++){
    const x=vertex.getX(i),y=vertex.getY(i);
    vertex.setZ(i,.2-.59*(x*x+y*y));
  }
  tuft.computeVertexNormals();
  const cards=new T.InstancedMesh(tuft,mat,18*bases.length);
  cards.frustumCulled=false;cards.receiveShadow=true;scene.add(cards);
  const pose=new T.Object3D();
  let clustersIndex=0;
  const clusters=bases.map(({x,y,z,h,aspect})=>{
    const start=clustersIndex,flower=rnd()<.16;
    const spread=aspect*(flower?.39:.34)*h;
    for(let i=0;i<18;i++){
      const k=i%9,a=k*2.4+y+x+.61*(i>=9),rad=k/9;
      const side=rad*spread,stamp=h*(.252+rnd()*.105);
      pose.position.set(x+Math.cos(a)*side,y+h*(.898-rad*.234+.05*rnd()),z+Math.sin(a)*side);
      pose.scale.set(stamp*aspect,stamp*(aspect<.8?1.12:.78),stamp);
      pose.rotation.set(rnd()*1.11-.96,i*.97,.43-rnd()*.86);
      pose.updateMatrix();cards.setMatrixAt(clustersIndex,pose.matrix);
      const green=[0x719447,0x86af56,0x537841,0x668e47,0x7db343][i%5];
      cards.setColorAt(clustersIndex++,new T.Color(flower&&k<4?0xb092df:green));
    }
    return {start,sphere:new T.Sphere(new T.Vector3(x,y+h*.68,z),h*.69)};
  });
  const poses=cards.instanceMatrix.array.slice(),colors=cards.instanceColor.array.slice();
  cards.instanceMatrix.setUsage(T.DynamicDrawUsage);cards.instanceColor.setUsage(T.DynamicDrawUsage);
  return {cards,pack(camera,view,race,indoor){
    breeze.value=wind?performance.now()*.001:0;
    let count=0;
    if(!indoor)for(const {start,sphere} of clusters){
      if(sphere.center.distanceToSquared(camera.position)>(race?67:178)**2||!view.intersectsSphere(sphere))continue;
      const n=race||sphere.center.distanceToSquared(camera.position)>75**2?9:18;
      cards.instanceMatrix.array.set(poses.subarray(start*16,(start+n)*16),count*16);
      cards.instanceColor.array.set(colors.subarray(start*3,(start+n)*3),count*3);count+=n;
    }
    cards.count=count;
    if(!count)return;
    for(const a of [cards.instanceMatrix,cards.instanceColor]){
      a.clearUpdateRanges();a.addUpdateRange(0,count*a.itemSize);a.needsUpdate=true;
    }
  }};
}
