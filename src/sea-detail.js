import * as T from 'three';
import {waterY} from './regatta-motion.js';

// Periodic, filtered slope and foam maps. Generate once, keep the waves in
// world coordinates so reflections do not move with the chase camera.
export function seaTexture(){
  const n=256,buffer=new Float32Array(n*n),pixels=new Uint8Array(n*n*4);
  let seed=851;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
  for(let k=4;k<=128;k*=2){
    const a=Float32Array.from({length:k*k},random),w=(4/k)**.56;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x*k/n,v=y*k/n,i=Math.floor(u),j=Math.floor(v);
      const i1=(i+1)%k,j1=(j+1)%k;
      const dx=u-i,dy=v-j,fx=dx*dx*(3-2*dx),fy=dy*dy*(3-2*dy);
      buffer[y*n+x]+=w*((a[j*k+i]*(1-fx)+a[j*k+i1]*fx)*(1-fy)+(a[j1*k+i]*(1-fx)+a[j1*k+i1]*fx)*fy);
    }
  }
  const sample=(x,y)=>buffer[(x&255)+(y&255)*n];
  const byte=x=>Math.min(255,Math.max(0,128+x*127));
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const at=(y*n+x)*4;
    pixels[at]=byte(4*(sample(x+1,y)-sample(x-1,y)));
    pixels[at+1]=byte(4*(sample(x,y+1)-sample(x,y-1)));
    pixels[at+2]=byte(1.43*sample(x,y));pixels[at+3]=255;
  }
  const tex=new T.DataTexture(pixels,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

// Stations remain behind on the actual course, spreading and sinking as they age.
export function propWash(scene,grain){
  const rows=76,columns=13,stride=rows*columns,points=[];
  const geom=new T.BufferGeometry(),index=[];
  const xyz=new T.BufferAttribute(new Float32Array(stride*3),3).setUsage(T.DynamicDrawUsage);
  const uv=new T.BufferAttribute(new Float32Array(stride*2),2).setUsage(T.DynamicDrawUsage);
  geom.setAttribute('position',xyz);geom.setAttribute('uv',uv);
  for(let j=1;j<rows;j++)for(let i=1;i<columns;i++){
    const b=j*columns+i;
    index.push(b-1,b,b-columns,b-columns,b-columns-1,b-1);
  }
  geom.setIndex(index);
  const trail=new T.Mesh(geom,new T.ShaderMaterial({
    uniforms:{textureMap:{value:grain},time:{value:0}},
    depthWrite:false,transparent:true,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`varying vec2 coord,world;
      void main(){coord=uv;world=position.xz;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D textureMap;uniform float time;varying vec2 coord,world;
      void main(){
        float n=texture2D(textureMap,world*.18+vec2(.07,-.05)*time).b;
        float f=texture2D(textureMap,world*.62-.11*time).b;
        float age=coord.y,u=abs(coord.x+.17*(n-.5));
        float froth=(1.-smoothstep(.08,.25,abs(u-.72)))*.84+(1.-smoothstep(.03,.56,u))*(1.24-age);
        float a=smoothstep(.18,.84,n*.82+f*.42+froth*.66-.39)*(1.-smoothstep(.07,1.,age));
        gl_FragColor=vec4(mix(vec3(.12,.61,.65),vec3(.98,1.,1.),smoothstep(.05,.94,n+f*.5)),a*.92);
        #include <colorspace_fragment>
      }`
  }));
  trail.frustumCulled=false;scene.add(trail);
  let last=-1;
  return (s,t)=>{
    if(t<last){points.length=0;last=-1;}
    if(s.v>1.5&&t-last>.042){
      const c=Math.cos(s.heading),d=Math.sin(s.heading);
      points.unshift({x:s.x-1.38*c,z:s.z-1.38*d,c,d,t,v:s.v,lean:s.turn});last=t;
    }
    while(points.length&&(points.length>rows||t-points.at(-1).t>3.2))points.pop();
    trail.visible=points.length>1;
    if(!trail.visible)return;
    for(const [j,p] of points.entries()){
      const a=t-p.t;
      for(let i=0;i<columns;i++){
        const u=2*i/(columns-1)-1,lateral=u*(1+a*(1.1+.19*p.v))+a*p.lean*.62;
        const x=p.x-lateral*p.d,z=p.z+lateral*p.c;
        const ridge=Math.exp(-65*(Math.abs(u)-.71)**2)*.115*Math.min(1,p.v/18)*(1-a/3.2);
        xyz.setXYZ(j*columns+i,x,waterY(x,z,t)+.026+ridge,z);
        uv.setXY(j*columns+i,u,a/3.2);
      }
    }
    trail.material.uniforms.time.value=t;
    geom.setDrawRange(0,(points.length-1)*(columns-1)*6);xyz.needsUpdate=uv.needsUpdate=true;
  };
}
