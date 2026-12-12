import * as T from 'three';

// Seamless, seeded freckles, plates and fine grain. CPU-built once per animal,
// no extra files or per-frame shader noise, including on low-end phones.
export function hideTexture(base,patch,seed=17){
  const side=192,bytes=new Uint8Array(side*side*4);
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const layers=[6,17,48,96].map(n=>{
    const samples=Float32Array.from({length:n*n},rand);
    const read=(x,y)=>samples[x%n+n*(y%n)];
    return (u,v)=>{
      const x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y);
      const a=T.MathUtils.smoothstep(x-i,0,1),b=T.MathUtils.smoothstep(y-j,0,1);
      return (1-b)*((1-a)*read(i,j)+a*read(i+1,j))+b*((1-a)*read(i,j+1)+a*read(i+1,j+1));
    };
  });
  const a=new T.Color(base).convertLinearToSRGB(),b=new T.Color(patch).convertLinearToSRGB(),c=new T.Color();
  for(let i=0;i<side*side;i++){
    const u=(i%side)/side,v=Math.floor(i/side)/side;
    const spot=.46*layers[0](u,v)+.29*layers[1](u,v)+.15*layers[2](u,v)+.1*layers[3](u,v);
    c.copy(a).lerp(b,T.MathUtils.smoothstep(spot,.4,.69)).multiplyScalar(.84+.23*rand());
    for(let j=0;j<3;j++)bytes[4*i+j]=Math.min(255,255*(j===0?c.r:j===1?c.g:c.b));
    bytes[4*i+3]=255;
  }
  const map=new T.DataTexture(bytes,side,side);
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;map.wrapS=map.wrapT=T.RepeatWrapping;
  map.minFilter=T.LinearMipMapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}

// Tufts share one buffer and follow their limb's transform. Root-to-tip
// gradient softens the silhouette without translucent layers or sorting.
export function bristles(count,limb=false){
  let seed=907;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const points=[],colors=[];
  for(let i=0;i<count;i++){
    const a=rand()*Math.PI*2,y=rand()*2-1,x=Math.sin(a),z=Math.cos(a);
    const radius=limb?.655-y*.345:Math.sqrt(1-y*y);
    const w=limb?.032:.008,r=radius*.99,h=limb?y*.49:y;
    const l=limb?.16+rand()*.28:.055+.069*rand();
    points.push(x*r-w*z,h,z*r+w*x,x*r+w*z,h,z*r-w*x,x*(radius+l),h+(limb?.055:y*l),z*(radius+l)+(limb?0:.046));
    const v=.17+rand()*.5;
    colors.push(.018,.012,.008,.04,.017,.012,v,v*.52,v*.28);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  return g;
}
