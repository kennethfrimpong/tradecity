// Junction residents. Coordinates on the face are measured down from the crown
// in a 627px atlas cell. All of the sculpting below is in millimetres.
import * as T from 'three';
import { fitStreetProp } from './street-props.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const profiles = {
  kobby: {cell:0, center:316, eye:271, spacing:92, nose:367, mouth:450, chin:594, depth:19, alar:47,
    width:[0,108,155,184,199,202,192,188,182,174,161,121,68,0], scale:.378, hair:0x21191a, skin:0x794134, cut:'coils'},
  mei: {cell:1, center:315, eye:287, spacing:81, nose:403, mouth:469, chin:583, depth:15, alar:35,
    width:[0,113,149,177,187,185,181,184,170,155,132,89,48,0], scale:.375, hair:0x201b1e, skin:0xf0b993, cut:'knot'},
  dev: {cell:2, center:319, eye:277, spacing:88, nose:374, mouth:455, chin:598, depth:22, alar:40,
    width:[0,107,157,177,191,194,189,189,179,170,156,123,72,0], scale:.38, hair:0x2a2423, skin:0xb97f65, cut:'sweep'},
  iris: {cell:3, center:322, eye:286, spacing:83, nose:385, mouth:466, chin:591, depth:20, alar:31,
    width:[0,111,152,172,186,186,179,186,175,161,138,100,57,0], scale:.37, hair:0x73341e, skin:0xeeb398, cut:'waves'},
};
// Pixel landmarks on the two 3 x 3 sheets, normalised into the original
// sculpt space. Each row is centre, eyes, pupil span/2, nose, lips, jaw,
// bridge depth, nostril spacing, skull width, mandible width, hair and skin.
const sheets={
  junction:new URL('./assets/people/junction.webp',import.meta.url).href,
  district:new URL('./assets/people/district.webp',import.meta.url).href,
  citizens:new URL('./assets/people/citizens.webp',import.meta.url).href,
};
function sheet(name,entries){
  entries.forEach(([id,x,eye,spacing,nose,mouth,chin,depth,alar,w,j,cut,hair,skin,dark],cell)=>{
    const width=[0,105,154,180,193,191,184,189,183,w>1?176:165,145,107,61,0]
      .map((n,i)=>n*(i<8?w:j));
    profiles[id]={sheet:name,cell,center:x*1.5,eye:eye*1.5,spacing:spacing*1.5,nose:nose*1.5,
      mouth:mouth*1.5,chin:chin*1.5,depth,alar,width,cut,hair,skin,dark,scale:.373};
  });
}
sheet('district',[
  ['tola',210,191,63,248,304,402,16,46,1.02,1.08,'crown',0x241718,0x9c5940,true],
  ['jin',212,181,57,252,309,395,18,32,.99,1.04,'part',0x211f23,0xeab596],
  ['arthur',210,174,58,238,292,402,23,39,1.03,1.07,'silver',0xb6aea6,0xd59b82],
  ['nila',211,188,59,258,311,390,20,33,.95,.97,'waves',0x251519,0xc88f6c],
  ['bento',213,172,60,236,297,397,20,41,.99,1.05,'crop',0x25191a,0xb77653],
  ['maame',212,185,63,244,308,403,16,51,1.01,1.04,'coils',0xc7c1bc,0x94563e,true],
  ['cleo',215,193,62,266,322,406,21,35,.96,.96,'knot',0x291a18,0xd5a080],
  ['benji',211,174,68,234,302,406,19,51,1.04,1.11,'buzz',0x2a1a18,0x693a2e,true],
  ['moana',214,187,61,261,312,406,17,44,1.03,1.04,'ponytail',0x221d1b,0xc28363],
]);
sheet('citizens',[
  ['iden',211,194,62,252,314,406,18,42,.98,1.01,'crop',0x171419,0x824a34,true],
  ['keiko',212,197,55,267,325,399,16,35,.97,.97,'knot',0x3c302c,0xd9a480],
  ['flynn',209,196,57,268,319,407,23,31,.97,1.01,'coils',0x884524,0xe6aa8e],
  ['zadie',215,196,61,258,314,398,18,42,.95,.99,'crown',0x21181b,0x804432,true],
  ['rami',214,180,58,246,307,404,24,32,1,1.03,'sweep',0x201b1d,0xc48e73],
  ['marisol',216,190,59,256,310,393,17,37,1.02,1.06,'waves',0x251917,0xd39472],
  ['prakash',214,180,59,252,308,392,23,40,1.02,1.04,'silver',0xcac3bd,0xb77d58],
  ['greta',209,184,60,250,308,389,21,31,.96,.96,'part',0xc3aea1,0xe3b49f],
  ['dani',213,184,59,256,312,404,17,43,1.04,1.08,'sweep',0x211b1b,0xc18b70],
]);

const rows=[0,30,65,110,165,220,275,330,390,445,495,543,578,600];
const front=[-5,45,70,84,91,95,94,96,95,98,94,95,88,74];
const rear=[-5,-52,-76,-89,-97,-99,-98,-94,-85,-69,-41,-3,37,74];
const {smoothstep,lerp}=T.MathUtils;
const tau=Math.PI*2;
function sample(values,t){
  let k=1;
  while(k<rows.length-1 && t>rows[k])k++;
  const f=(t-rows[k-1])/(rows[k]-rows[k-1]);
  const a=values[k-1],b=values[k];
  const m=(b-(values[k-2]??a))*.5,n=((values[k+1]??b)-a)*.5;
  return lerp(a,b,f*f*(3-2*f))+f*(1-f)*(m*(1-f)-n*f);
}
function sculpt(p,x,y){
  const u=Math.abs(x), eye=u-p.spacing;
  const brush=(dx,dy,w,h)=>Math.exp(-((dx/w)**2+(dy/h)**2));
  return  5*brush(eye,y-p.eye+57,62,34)                // brow ridge
        - 9*brush(eye,y-p.eye,62,38)
        + 4*brush(eye,y-p.eye,37,20)
        + 5*brush(u-113,y-p.eye-63,58,48)             // cheekbones
        - 4*brush(u-147,y-p.mouth+10,40,71)
        + 12*brush(x,y-p.eye-44,27,73)                // bridge
        + p.depth*brush(x,y-p.nose+9,32,31)
        + 8*brush(u-p.alar,y-p.nose,21,21)
        - 4*brush(u-p.alar*.72,y-p.nose-9,12,9)
        - 2*brush(x,y-p.mouth+39,10,22)
        + 5*brush(u-15,y-p.mouth+12,47,13)            // cupid's bow
        - 2*brush(x,y-p.mouth,74,5)
        + 6*brush(x,y-p.mouth-17,53,14)
        - 2*brush(u-78,y-p.mouth+5,14,15)
        + 4*brush(x,y-p.chin+55,66,29);
}

// A closed ring around the skull. Bring the underside of the jaw forward
// gradually so the nape meets the base rig even during head turns.
function skull(p,a,t){
  const c=Math.cos(a), s=Math.sin(a),y=t*p.chin/600;
  const half=sample(p.width,t),x=half*s;
  const depth=sample(front,t),back=sample(rear,t);
  let z=lerp(back,depth,(c+1)/2);
  if(c>0) z+=(depth-back)*.11*c*s*s+sculpt(p,x,y)*smoothstep(c,.22,.65);
  // Round off the skull pole and flatten the under-chin silhouette.
  const dome=Math.max(0,1-t/80);
  return [x*p.scale,-(y+29*dome**2)*p.scale,z];
}

function grid(n,m,point){
  const xyz=[],uv=[],rgb=[],ix=[];
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const [x,y,z,u,v,r,g,b]=point(i/n,j/m);
    xyz.push(x*.001,y*.001,z*.001);uv.push(u,v);
    if(r!==undefined)rgb.push(r,g,b);
    const a=j*(n+1)+i;
    if(i<n&&j<m)ix.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(rgb.length)geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setIndex(ix);geo.computeVertexNormals();return geo;
}
function atlas(p,x,y){
  const n=p.sheet?3:2;
  return [((p.cell%n)+(p.center+x)/627)/n,1-(Math.floor(p.cell/n)+y/627)/n];
}
function head(p,far){
  const face=grid(far?28:88,far?24:76,(u,v)=>{
    // Bias vertices toward the eyes, nostrils and lips.
    const a=(u-.5)*tau-.6*Math.sin(u*tau-Math.PI), t=600*v;
    const [x,y,z]=skull(p,a,t);
    const side=smoothstep(Math.abs(a),1.12,1.55);
    const jaw=smoothstep(t,475,575);
    const sx=lerp(x/p.scale*(.995-.1*jaw),Math.sign(x)*86,side);
    const sy=lerp(-y/p.scale-9*jaw,360,side);
    // The underside folds into the throat. Keep it behind the beard line.
    const under=smoothstep(t,493,598);
    return [x,y+2*under,z-3*under,...atlas(p,sx,sy)];
  });
  const ears=[-1,1].map(sign=>grid(far?8:24,far?6:18,(u,v)=>{
    const a=sign*(u-.5)*tau, h=(v-.5)*Math.PI, f=Math.sin(h);
    const w=Math.cos(h)*Math.sin(a),edge=w*.82-f*.2;
    const x=sample(p.width,330)*p.scale+4+11*edge;
    const z=8+12*Math.cos(a)*Math.cos(h)-4*Math.exp(-6*(w*w+f*f));
    return [sign*x,-(p.eye+55+69*f)*p.scale,z,...atlas(p,sign*(199+11*edge),329+47*f)];
  }));
  const throat=grid(far?12:36,far?6:16,(u,v)=>{
    const a=(u-.5)*tau;
    const w=p.cut==='coils'||p.cut==='sweep'?38:30;
    const jaw=smoothstep(v,.35,.63)*(1-smoothstep(v,.8,1));
    const taper=1-.49*smoothstep(v,p.cut==='sweep' ? .805 : .75,1);
    return [(w+4)*Math.sin(a)*taper,-115-v*(w===30?115:126),-6+16*jaw+(w+10+(w===30?9:15)*jaw)*Math.cos(a)*taper,
      ...atlas(p,101+Math.sin(a)*12,365+22*v)];
  });
  // Ambient occlusion beneath the chin and behind the ears.
  for(const part of [face,throat,...ears]){
    const pos=part.attributes.position,colors=[];
    for(let i=0;i<pos.count;i++){
      const v=part===throat ? (p.cut==='waves'||p.cut==='knot' ? .89 : .64):part===face?1-.3*smoothstep(-pos.getY(i),.196,.225):.87;
      colors.push(v,v,v);
    }
    part.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  }
  const geometry=mergeGeometries([face,throat,...ears]);
  for(const part of [face,throat,...ears])part.dispose();
  return geometry;
}

function hair(p,far){
  const base=new T.Color(p.hair), parts=[];
  const curled=p.cut==='coils'||p.cut==='crown',long=p.cut==='waves'||p.cut==='ponytail';
  const swept=['sweep','part','silver'].includes(p.cut), cropped=['buzz','crop'].includes(p.cut);
  const volume=p.cut==='crown'?22:p.cut==='part'?13:0;
  parts.push(grid(far?32:104,far?9:28,(u,v)=>{
    const a=(u-.5)*tau, c=Math.cos(a), s=Math.sin(a);
    const strand=27*a+v*(swept?7:2)+.4*Math.sin(64*a);
    const hairline=lerp(440,curled?65:swept?71:94,smoothstep(c,-.34,.94))
      + 6*Math.sin(7*a)+2*Math.sin(14*a)+9*Math.cos(a*5);
    const t=v*(hairline+(swept?-4:cropped?10:2)*c);
    const [x,y,z]=skull(p,a,t);
    const f=1-v**6;
    const lift=(cropped?2:swept?19+(p.cut==='part'?-1:1)*8*s*v:curled?12:10)*f+volume*f;
    const r=(cropped?1.5:curled?7+volume*.6:8)*f+.5+Math.sin(strand)*.77;
    const l=.83+.22*Math.cos(strand)+.14*Math.sin(5*a)+.24*Math.sin(3*strand+v*6);
    const flow=a+.35*v*(swept?1:.2)+.03*Math.sin(5*a+v*2);
    const quiff=swept?(p.cut==='part'?-12:9)*(1-v**2)*Math.sin(a-.3)*v:0;
    return [x*(1+r/72)+quiff,y+lift*(1-t/290)+quiff*.6,z*(1+r/85),flow,v,base.r*l,base.g*l,base.b*l];
  }));
  if(curled&&!far){
    for(let i=0;i<205;i++){
      const a=i*2.39996,c=Math.cos(a),h=Math.sqrt((i+.5)/205);
      const t=h*(c>0?237-182*c:237-103*c);
      const [x,y,z]=skull(p,a,t);
      const g=new T.SphereGeometry(.0105+.002*Math.sin(7*i),6,4);
      g.translate(x*(1.1+volume*.008)*.001,(y+9-h*8+volume*(1-h*.36))*.001,z*(1.1+volume*.007)*.001);
      const colors=[];
      for(let k=0;k<g.attributes.position.count;k++){
        const l=.95+.32*Math.sin(i*3+k);
        colors.push(base.r*l,base.g*l,base.b*l);
      }
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));parts.push(g);
    }
  }
  if(p.cut==='knot'||long){
    parts.push(grid(far?16:64,far?10:32,(u,v)=>{
      const a=u*tau,h=(v-.5)*Math.PI,w=Math.cos(h),wave=Math.sin(17*a+v*5);
      const r=p.cut==='ponytail'?39+8*Math.sin(h*2):long?79+8*Math.sin(h*3):48;
      const l=.9+.26*wave;
      return [(r+2*wave)*Math.sin(a)*w,-(long?130:22)-(long?126:49)*Math.sin(h),
        (p.cut==='ponytail'?-106:-76)+(long?53:46)*Math.cos(a)*w+3*wave*w,a+.03*Math.sin(h*3+a*4),v,base.r*l,base.g*l,base.b*l];
    }));
  }
  const geometry=mergeGeometries(parts);
  for(const part of parts)part.dispose();
  return geometry;
}

export function portraitGeometry(id,far=false){
  const profile=profiles[id];
  return [head(profile,far),hair(profile,far)];
}

const faces=new Map(),trimmed=new WeakMap();
const materials=new Map();
const hairMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,side:T.DoubleSide});
// Fine strands catch light up close. Fade the weave before it aliases at a distance.
hairMaterial.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 hairFlow;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nhairFlow=uv;');
  shader.fragmentShader='varying vec2 hairFlow;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float grain=hairFlow.x*137.+sin(hairFlow.y*5.+hairFlow.x*23.);
    diffuseColor.rgb*=1.+.32*sin(grain)*(1.-smoothstep(.7,3.,fwidth(grain)));
  `);
};
function neck(geo){
  if(trimmed.has(geo))return trimmed.get(geo);
  const p=geo.attributes.position;
  if(!geo.boundingBox)geo.computeBoundingBox();
  const crown=geo.boundingBox.max.y;
  const mesh=new T.BufferGeometry();
  for(const [attr,data] of Object.entries(geo.attributes))mesh.setAttribute(attr,data);
  const index=geo.index.array,kept=[];
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2];
    const z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
    const y=(p.getY(a)+p.getY(b)+p.getY(c))/3;
    const x=Math.abs(p.getX(a)+p.getX(b)+p.getX(c))/3;
    const cheek=smoothstep(x,.056,.07);
    if(y<crown-.155-.04*cheek-.085*smoothstep(z,.068,.11))kept.push(a,b,c);
  }
  // The stock jaw is wider than the throat. Tuck its remaining edge inside
  // the new neck without moving the collar, shoulders or their skin weights.
  const vertices=p.clone();
  for(let i=0;i<p.count;i++){
    const d=crown-p.getY(i);
    if(d>.245)continue;
    const pinch=1-.20*(1-smoothstep(d,.18,.22));
    vertices.setX(i,p.getX(i)*pinch);
    vertices.setZ(i,.032+(p.getZ(i)-.032)*pinch);
  }
  mesh.setAttribute('position',vertices);
  mesh.setIndex(kept);trimmed.set(geo,mesh);
  return mesh;
}

export async function fitPortrait(body,id){
  const p=profiles[id];
  const skin=body.getObjectByName('Body');
  if(!p||!skin?.isSkinnedMesh)return;
  const key=p.sheet??'junction';
  if(!materials.has(key)){
    materials.set(key,new T.TextureLoader().loadAsync(sheets[key]).then(map=>{
      map.colorSpace=T.SRGBColorSpace;
      map.anisotropy=4;
      return new T.MeshStandardMaterial({map,vertexColors:true,roughness:.84,side:T.DoubleSide});
    }).catch(()=>{materials.delete(key);return null;}));
  }
  const material=await materials.get(key);
  if(!material)return; // Keep the original clothed character if offline.
  if(!faces.has(id))faces.set(id,[portraitGeometry(id),portraitGeometry(id,true)]);
  const portrait=new T.LOD();
  portrait.name='Junction portrait';
  for(const [level,[face,style]] of faces.get(id).entries()){
    const detail=new T.Group();
    detail.add(new T.Mesh(face,material),new T.Mesh(style,hairMaterial));
    for(const part of detail.children)part.castShadow=part.receiveShadow=true;
    portrait.addLevel(detail,level===0?0:4.5,.12);
  }
  for(const name of ['Hair','Eyes','Brows'])body.getObjectByName(name).visible=false;
  const source=skin.geometry;
  skin.geometry=neck(source);
  // coverBaseWardrobe gives each rig a separate skin material.
  skin.material.color.set(p.skin);
  const base=new T.Color((p.sheet?p.dark:p.cut==='coils')?0x713f30:0xf3cfad);
  skin.material.color.r/=base.r;
  skin.material.color.g/=base.g;
  skin.material.color.b/=base.b;
  const bone=skin.skeleton.bones.indexOf(body.getObjectByName('Head'));
  const center=new T.Vector3().setFromMatrixPosition(skin.skeleton.boneInverses[bone].clone().invert());
  portrait.position.set(0,source.boundingBox.max.y,center.z);
  fitStreetProp(body,'Head',portrait);
}
