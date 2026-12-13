import * as T from 'three';
import {plantainLeaf} from './wura-leaf.js';

// UVs on the first sheet are small continuous patches of cooked surface.
// On the second they follow each ingredient's silhouette. Keep a gutter
// inside each cell so the neighbouring food never bleeds onto a cut edge.
const maps={
  surface:new URL('./assets/wura/surfaces.webp',import.meta.url).href,
  cut:new URL('./assets/wura/garnishes.webp',import.meta.url).href,
};
const textures=new Map();
const settings={
  surface:[.54,.005],cut:[.48,.004],glaze:[.34,.004],liner:[.6,.006],
  plain:[.61,0],silk:[.42,0],
};
function applyTexture(mesh,key,detail,refresh){
  if(key==='plain'||key==='silk')return;
  const material=mesh.material;
  function use(map){
    material.map=map;
    if(detail){material.bumpMap=map;material.bumpScale=settings[key][1];}
    material.needsUpdate=true;
  }
  if(key==='liner'){use(plantainLeaf());return;}
  // Don't download food textures when the bowls are outside the camera.
  mesh.onBeforeRender=()=>{
    mesh.onBeforeRender=()=>{};
    const src=maps[key==='glaze'?'surface':key];
    if(!textures.has(src)){
      const callbacks=new Set();
      const map=new T.TextureLoader().load(src,()=>{
        for(const fn of callbacks)fn();
        callbacks.clear();
      },undefined,()=>{callbacks.clear();textures.delete(src);});
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      textures.set(src,{map,callbacks});
    }
    const {map,callbacks}=textures.get(src);
    if(!map.image&&refresh)callbacks.add(refresh);
    use(map);
  };
}

// Height samples taken while plating provide contact shadows beneath loose
// grains, the raised edges of a cut and across the folded corners of the leaf.
function occlusion(sheets,detail){
  const n=detail?132:48;
  const px=(n-12)/2.6,centre=n/2;
  const heights=new Float32Array(n*n);
  const cell=(x,z)=>Math.round(centre+x*px)+n*Math.round(centre+z*px);
  for(const {positions:p} of sheets.values())for(let i=0;i<p.length;i+=3){
    const index=cell(p[i],p[i+2]);
    heights[index]=Math.max(heights[index],p[i+1]);
  }
  const rays=[1,n,-1,-n,n+1,n-1,1-n,-n-1];
  return (x,y,z)=>{
    const j=cell(x,z);
    let blocked=0;
    for(const ray of rays){
      const near=(heights[j+ray]-y)*px,far=(heights[j+3*ray]-y)*px;
      blocked+=Math.min(1,Math.max(0,near*.65-.16,far*.24-.18));
    }
    // Broad soft shadow on the liner plus a contact band right at the foot.
    let contact=1;
    if(y<.12){
      let horizon=0;
      for(const ray of rays)horizon+=Math.max(0,Math.min(1,(heights[j+ray*4]-y-.03)*8));
      contact=1-.68*Math.min(1,horizon*.27);
    }
    return Math.max(.17,(1-blocked*.098)*contact);
  };
}

const white=new T.Color(0xffffff);
export function kitchen(detail){
  const sheets=new Map();
  // One draw per finish. Individual kernels and noodles share indexed buffers.
  function grid(key,columns,rows,fn){
    if(!sheets.has(key))sheets.set(key,{positions:[],colors:[],uv:[],indices:[]});
    const b=sheets.get(key),base=b.positions.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
      const [x,y,z,u,v,value=1,c=white]=fn(i/columns,j/rows);
      b.positions.push(x,y,z);
      b.uv.push(u,1-v);
      b.colors.push(c.r*value,c.g*value,c.b*value);
      if(i<columns&&j<rows){
        const a=base+i+j*(columns+1),l=a+columns+1;
        b.indices.push(a,a+1,l,l,a+1,l+1);
      }
    }
  }
  function finish(refresh){
    const root=new T.Group(),shade=occlusion(sheets,detail);
    for(const [key,{positions:p,colors,uv,indices}] of sheets){
      for(let i=0;i<p.length;i+=3){
        const f=shade(p[i],p[i+1],p[i+2]);
        colors[i]*=f;colors[i+1]*=f;colors[i+2]*=f;
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      g.setIndex(indices);g.computeVertexNormals();
      const material=new T.MeshStandardMaterial({vertexColors:true,roughness:settings[key][0],side:T.DoubleSide});
      const mesh=new T.Mesh(g,material);
      mesh.name=key;mesh.receiveShadow=true;mesh.castShadow=key!=='liner';
      applyTexture(mesh,key,detail,refresh);
      root.add(mesh);
    }
    return root;
  }
  return {grid,detail,finish};
}
export const tau=2*Math.PI;
export function dice(seed){
  return ()=> (seed=seed*16807%2147483647)/2147483647;
}
// A grain, crumb or bean, aligned to its own patch of food.
export function kernel(grid,x,y,z,rx,ry,rz,b,shade,slope=0){
  const cs=Math.cos(b),sn=Math.sin(b);
  grid('plain',5,3,(u,v)=>{
    const a=u*tau,t=v*Math.PI,l=rx*Math.cos(t),r=Math.sin(t),m=rz*Math.cos(a)*r;
    return [x+l*cs-m*sn,y+ry*Math.sin(a)*r+slope*l,z+l*sn+m*cs,0,0,.89+.17*Math.sin(a),shade];
  });
}
