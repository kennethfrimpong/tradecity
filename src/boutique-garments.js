import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { boutiqueTextile } from './boutique-textiles.js';
import { dyeBaseLayers } from './modest-clothing.js';

const solids = new Map();
const tone = (color, metalness = 0) => {
  const key = color + '/' + metalness;
  if (!solids.has(key)) solids.set(key, new THREE.MeshStandardMaterial({ color, metalness, roughness: .82 - metalness * .7, side: THREE.DoubleSide }));
  return solids.get(key);
};
function garment(avatar) {
  const { body } = avatar;
  const base = body.getObjectByName('Clothing');
  const { skeleton } = base;
  const joints = new Map(skeleton.bones.map((bone, index) => [bone.name, index]));
  const bone = name => new THREE.Vector3().setFromMatrixPosition(skeleton.boneInverses[joints.get(name)].clone().invert());
  const hips = bone('Hips').y;
  const shoulder = bone('Spine1').y + .17;
  const coordinates=base.geometry.getAttribute('position');
  const boneIds=base.geometry.getAttribute('skinIndex');
  const boneWeights=base.geometry.getAttribute('skinWeight');
  const index=base.geometry.index;
  let hipWidth=0, hipFront=0, hipBack=0;
  for (let i = 0; i < coordinates.count; i++) {
    if (Math.abs(coordinates.getY(i) - hips) > .09 || Math.abs(coordinates.getX(i)) > .39) continue;
    hipWidth = Math.max(hipWidth,Math.abs(coordinates.getX(i)));
    hipFront = Math.max(hipFront,coordinates.getZ(i));
    hipBack = Math.min(hipBack,coordinates.getZ(i));
  }
  const widthFit=THREE.MathUtils.clamp(hipWidth / .216, .96, 1.19);
  const depthFit=THREE.MathUtils.clamp((hipFront - hipBack) / .285, .92, 1.21);
  const waistCenter=(hipFront + hipBack) / 2;
  const torso = y => {
    const middle = THREE.MathUtils.smoothstep(y, hips-.03, hips+.22);
    const top = THREE.MathUtils.smoothstep(y, hips+.17, shoulder);
    return [[joints.get('Hips'), joints.get('Spine'), joints.get('Spine1'), 0], [1-middle, middle*(1-top), middle*top, 0]];
  };
  const legs = (y, x) => {
    if(y>=hips)return torso(y);
    const blend = THREE.MathUtils.smoothstep(hips - y, .045, .39);
    const side = THREE.MathUtils.smoothstep(x,-.14,.14);
    const knee = .79 * (1-THREE.MathUtils.smoothstep(y,.29,.62));
    const far = blend * Math.min(side,1-side) * .69;
    const left = x >= 0;
    const own = blend - far;
    return [[joints.get('Hips'),joints.get(left?'LeftUpLeg':'RightUpLeg'),joints.get(left?'LeftLeg':'RightLeg'),joints.get(left?'RightUpLeg':'LeftUpLeg')],
      [1-blend,own*(1-knee),own*knee,far]];
  };
  const hems=[];
  function flexibleHem(mesh) {
    const position=mesh.geometry.attributes.position;
    const stride=new Float32Array(position.count*3), sit=new Float32Array(position.count*3);
    for(let i=0;i<position.count;i++){
      const x=position.getX(i), y=position.getY(i), z=position.getZ(i)-waistCenter;
      const hem=THREE.MathUtils.smoothstep(hips-y,.07,.53);
      const face=Math.min(1,Math.abs(z)/.15);
      stride[i*3]=x*.14*hem;
      stride[i*3+1]=hem*.016*face;
      stride[i*3+2]=Math.sign(z)*face*(.077+.071*(1-Math.min(1,Math.abs(x)/.23)))*hem;
      // Let the lap move forward during a sit while the back falls naturally.
      sit[i*3]=x*.13*hem;
      sit[i*3+1]=hem*.064;
      sit[i*3+2]=hem*(.13+z*.25);
    }
    mesh.geometry.morphTargetsRelative=true;
    mesh.geometry.morphAttributes.position=[new THREE.Float32BufferAttribute(stride,3),new THREE.Float32BufferAttribute(sit,3)];
    mesh.updateMorphTargets();
    hems.push(mesh);
  }
  const knees=['LeftLeg','RightLeg'].map(name=>body.getObjectByName(name));
  const localKnees=[new THREE.Vector3(),new THREE.Vector3()];
  let opening=0, lap=0;
  function tickCloth(dt, seated) {
    if(!hems.length)return;
    knees.forEach((knee,i)=>body.worldToLocal(knee.getWorldPosition(localKnees[i])));
    const target=seated ? 0 : THREE.MathUtils.smoothstep(Math.abs(localKnees[0].z-localKnees[1].z),.045,.33);
    opening=THREE.MathUtils.damp(opening,target,12,dt);
    lap=THREE.MathUtils.damp(lap,seated ? 1 : 0,10,dt);
    for(const hem of hems) {
      hem.morphTargetInfluences[0]=opening;
      hem.morphTargetInfluences[1]=lap;
    }
  }
  function piece(points, indices, mat, weights = (x, y) => torso(y)) {
    const positions = [], uvs = [], jointIds = [], skin = [];
    for (const [x,y,z,u,v,attached] of points) {
      positions.push(x,y,z); uvs.push(u ?? 0,v ?? 0);
      const [ids, strengths] = attached ?? weights(x,y);
      jointIds.push(...ids); skin.push(...strengths);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(jointIds, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skin, 4));
    geo.setIndex(indices); geo.computeVertexNormals();
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.userData.boutiqueLayer = true;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    base.parent.add(mesh); mesh.bind(skeleton, base.bindMatrix);
    return mesh;
  }
  function rings(profile, material, weight, folds = 12, scale=2.1) {
    const points=[], indices=[], steps=96;
    for (const [row, [y, width, depth]] of profile.entries()) {
      for (let side=0; side<=steps; side++) {
        const u=side/steps, angle=(u-.5)*2*Math.PI;
        const hem=THREE.MathUtils.smoothstep(hips-y,.015,.32);
        const fold = 1 + (.008+.029*hem) * (Math.cos(angle*folds)+.21*Math.cos(angle*folds*2));
        const sin=Math.sin(angle), cos=Math.cos(angle);
        const shape=1-.28*hem;
        const x = Math.sign(sin)*Math.abs(sin)**shape*width*fold*widthFit;
        const z = Math.sign(cos)*Math.abs(cos)**shape*depth*fold*depthFit + waistCenter;
        points.push([x,y,z,u,scale*(y-hips)]);
        if (row && side) {
          const i=points.length-1, previous=i-steps-1;
          indices.push(previous-1,previous,i,previous-1,i,i-1);
        }
      }
    }
    const mesh=piece(points,indices,material,weight);
    if(profile[0][0]<hips-.1)flexibleHem(mesh);
    return mesh;
  }
  function continuousWrapper(material, edge) {
    const columns=112, rows=45;
    const underarm=bone('RightArm').y-(['reader','customer'].includes(avatar.model)?.055:.095);
    const leftShoulder=bone('LeftArm');
    function surface(theta,v,extra){
      const fold = Math.cos(theta*9+v*2.8)*.011 + Math.cos(theta*17-v*3)*.0035;
      const across=(Math.sin(theta)+1)*.5;
      const shoulderLine=THREE.MathUtils.lerp(underarm,leftShoulder.y+.045,Math.pow(across,1.45));
      const hem=.168+.075*(.5-.5*Math.sin(theta+.21));
      const y=THREE.MathUtils.lerp(hem,shoulderLine,v)+.019*Math.sin(theta*2+.82)*(1-v);
      const lower=1-THREE.MathUtils.smoothstep(v,.30,.76);
      const hanging=Math.pow(Math.max(0,Math.cos(theta+.24)),5)*(.013+.027*Math.sin(v*2.02));
      const width=THREE.MathUtils.lerp(.217,.252,lower)*widthFit+fold+extra;
      const depth=THREE.MathUtils.lerp(.166,.181,lower)*depthFit+fold+hanging+extra;
      const gather=THREE.MathUtils.smoothstep(v,.79,1)*Math.pow(across,3);
      return [Math.sin(theta)*(width-.044*gather),y-.020*gather,Math.cos(theta)*depth+waistCenter+.009];
    }
    const skin=(x,y)=>{
      if(y>=hips-.035)return torso(y);
      const side=x<0?'Right':'Left';
      const thigh=joints.get(side+'UpLeg'), calf=joints.get(side+'Leg');
      const blend=THREE.MathUtils.smoothstep(hips-y,.035,.43)*(.35+.65*THREE.MathUtils.smoothstep(Math.abs(x),.015,.18));
      const knee=1-THREE.MathUtils.smoothstep(y,.263,.534);
      return [[joints.get('Hips'),thigh,calf,0],[1-blend,blend*(1-knee),blend*knee,0]];
    };
    function cloth(start,end,steps,mat,extra=0){
      const vertices=[],indices=[];
      for(let row=0;row<=steps;row++)for(let col=0;col<=columns;col++){
        const u=col/columns, theta=THREE.MathUtils.lerp(-Math.PI-.37,Math.PI-.28,u);
        const v=THREE.MathUtils.lerp(start,end,row/steps);
        const [x,y,z]=surface(theta,v,extra);
        const repeat=THREE.MathUtils.lerp(1.58,1.49,Math.sin(theta)*.5+.5);
        vertices.push([x,y,z,u,(y-.16)*repeat]);
        if(row&&col){
          const i=vertices.length-1,prev=i-columns-1;
          indices.push(prev-1,prev,i,prev-1,i,i-1);
        }
      }
      const mesh=piece(vertices,indices,mat,skin);
      if(start<.3)flexibleHem(mesh);
    }
    cloth(0,1,rows,material);
    cloth(0,.017,2,edge,.0026);
    cloth(.977,1,3,edge,.0022);
    // Fold the free end over the shoulder. An open tube alone ends in a
    // pointed rim beside the neck, with no cloth spanning front to back.
    const verts=[], faces=[];
    const shoulderFaces=[];
    for(const mesh of [body.getObjectByName('Body'),body.getObjectByName('WrapperSkin')]){
      const geo=mesh.geometry, pos=geo.attributes.position;
      for(let i=0;i<geo.index.count;i+=3){
        const ids=[geo.index.getX(i),geo.index.getX(i+1),geo.index.getX(i+2)];
        if(ids.every(id=>pos.getX(id)<.065 || pos.getY(id)<leftShoulder.y-.28 || pos.getY(id)>leftShoulder.y+.16))continue;
        shoulderFaces.push(ids.map(id=>new THREE.Vector3().fromBufferAttribute(pos,id)));
      }
    }
    const ray=new THREE.Ray(), hit=new THREE.Vector3();
    for(let row=0;row<=32;row++) for(let col=0;col<=14;col++){
      const u=col/14, t=row/32, angle=THREE.MathUtils.lerp(-.32,Math.PI+.32,t);
      const x=leftShoulder.x*.81+(u-.5)*.103;
      ray.origin.set(x,leftShoulder.y-.104,.008);
      ray.direction.set(0,Math.sin(angle),Math.cos(angle));
      let distance=Infinity;
      for(const [a,b,c] of shoulderFaces){
        if(ray.intersectTriangle(a,b,c,false,hit))distance=Math.min(distance,ray.origin.distanceTo(hit));
      }
      // Tuck the ends against the main wrap on either side of the shoulder.
      const end=THREE.MathUtils.smoothstep(Math.abs(2*t-1),.55,1);
      const radius=THREE.MathUtils.lerp(THREE.MathUtils.clamp(distance,.090,.155),.152,end);
      ray.at(radius+.009+.002*Math.cos(u*18),hit);
      verts.push([hit.x,hit.y,hit.z,.69+u*.13,.34+t*.43]);
      if(row&&col){const i=verts.length-1;faces.push(i-16,i-15,i,i-16,i,i-1);}
    }
    piece(verts,faces,material);
  }
  const sleeves=['Left','Right'].map(side=>({
    arm:bone(side+'Arm'), elbow:bone(side+'ForeArm'),
  })).sort((a,b)=>a.arm.x-b.arm.x);
  function place(x,y,side,lift) {
    let face, depth=-Infinity;
    for(let i=0;i<index.count;i+=3){
      const a=index.getX(i), b=index.getX(i+1), c=index.getX(i+2);
      const ax=coordinates.getX(a),ay=coordinates.getY(a),bx=coordinates.getX(b),by=coordinates.getY(b),cx=coordinates.getX(c),cy=coordinates.getY(c);
      if(x<Math.min(ax,bx,cx)||x>Math.max(ax,bx,cx)||y<Math.min(ay,by,cy)||y>Math.max(ay,by,cy))continue;
      const denominator=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
      if(Math.abs(denominator)<1e-9)continue;
      const w0=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/denominator;
      const w1=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/denominator;
      const w2=1-w0-w1;
      if(Math.min(w0,w1,w2)<-.0001)continue;
      const z=w0*coordinates.getZ(a)+w1*coordinates.getZ(b)+w2*coordinates.getZ(c);
      if(side*z>depth){depth=side*z;face=[[a,w0],[b,w1],[c,w2]];}
    }
    if(!face)return null;
    const weights=new Map();
    for(const [vertex,multiplier] of face){
      for(let i=0;i<4;i++){
        const joint=boneIds.getComponent(vertex,i);
        weights.set(joint,(weights.get(joint)??0)+boneWeights.getComponent(vertex,i)*multiplier);
      }
    }
    const influences=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4);
    while(influences.length<4)influences.push([0,0]);
    const total=influences.reduce((sum,pair)=>sum+pair[1],0)||1;
    return [x,y,side*(depth+lift),[influences.map(pair=>pair[0]),influences.map(pair=>pair[1]/total)]];
  }
  function trim(from,to,width,material,{side=1,fold=.002,columns=3,rows=20,mesh}={}){
    const {points,indices}=mesh??{points:[],indices:[]};
    const grid=[];
    const along=new THREE.Vector2(to[0]-from[0],to[1]-from[1]);
    const across=new THREE.Vector2(-along.y,along.x).normalize();
    for(let row=0;row<=rows;row++) for(let col=0;col<=columns;col++){
      const u=col/columns, v=row/rows;
      const x=from[0]+along.x*v+across.x*width*(u-.5);
      const y=from[1]+along.y*v+across.y*width*(u-.5);
      const placement=place(x,y,side,.0028+fold*Math.sin(Math.PI*u));
      const cursor=row*(columns+1)+col;
      if(placement){
        const [px,py,pz,skin]=placement;
        grid[cursor]=points.length;points.push([px,py,pz,u,v,skin]);
      }
      if(!row||!col)continue;
      const cell=[cursor-columns-2,cursor-columns-1,cursor-1,cursor].map(i=>grid[i]);
      if(cell.every(i=>i!==undefined))indices.push(cell[0],cell[1],cell[2],cell[1],cell[3],cell[2]);
    }
    if(!mesh&&indices.length)piece(points,indices,material);
  }
  function stitch(from,to,material){
    const mesh={points:[],indices:[]};
    for(let i=0;i<13;i++){
      const range=[i/13,(i+.45)/13];
      const points=range.map(t=>from.map((value,axis)=>THREE.MathUtils.lerp(value,to[axis],t)));
      trim(points[0],points[1],.0023,material,{rows:1,columns:1,fold:.006,mesh});
    }
    if(mesh.indices.length)piece(mesh.points,mesh.indices,material);
  }
  function fastening(x,y,radius,material){
    const center=place(x,y,1,.007);
    if(!center)return;
    const points=[[...center.slice(0,3),.5,.5,center[3]]], indices=[];
    for(let i=0;i<=16;i++){
      const angle=i*Math.PI/8, dx=Math.cos(angle),dy=Math.sin(angle);
      points.push([x+radius*dx,y+radius*dy,center[2]-.0035,dx*.5+.5,dy*.5+.5,center[3]]);
      if(i)indices.push(0,i,i+1);
    }
    piece(points,indices,material);
  }
  return { hips, shoulder, legs, rings, trim, stitch, fastening, continuousWrapper, sleeves, tickCloth };
}

const styles = {
  'kaba-coral': ['#b84e48', '#763443', 0],
  'fugu-indigo': ['#334561', '#262c3a', 1],
  'kente-occasion': ['#303140', '#282931', 2],
  'linen-court': ['#d5c0a3', '#444b42', 3],
  'street-assistant': ['#b9a075', '#425147', 4],
  'venue-bouncer': ['#404852', '#282932', 5],
  'vip-detail': ['#283550', '#222938', 6],
  'vip-trailing': ['#383842', '#2a2c34', 7],
  'ankara-dashiki': ['#126056', '#2d4145', 8],
  'accra-kente-drape': ['#2b2939', '#312832', 9],
  'mens-kente-wrapper': ['#252c3d', '#272b33', 10],
};

function fittedTextile(avatar, style, hips, shoulder, sleeves, edition, hiddenLegs) {
  const cloth = avatar.body.getObjectByName('Clothing');
  const material = cloth.material.clone();
  const [top, bottom, design] = style;
  material.map=null;
  const textile=boutiqueTextile(edition?.key ?? ['coral','indigo','gold','linen','linen','twill','twill','twill','ankara','royal','wrapper'][design]);
  dyeBaseLayers(avatar.body,top,bottom);
  cloth.material = material;
  cloth.userData.boutiqueTextile = true;
  material.roughness = .87;
  material.customProgramCacheKey = () => 'tradecity-boutique-textile';
  const directions=sleeves.map(({arm,elbow})=>elbow.clone().sub(arm).normalize());
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,{
      jacket: {value:new THREE.Color(top)}, trousers: {value:new THREE.Color(bottom)},
      textileMap:{value:textile.map}, design: {value:design}, waist: {value:hips}, shoulders: {value:shoulder}, hiddenLegs: { value: hiddenLegs },
      armL:{value:sleeves[0].arm}, armR:{value:sleeves[1].arm}, armAxisL:{value:directions[0]}, armAxisR:{value:directions[1]},
    });
    shader.vertexShader = 'varying vec3 clothPoint;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nclothPoint=position;');
    shader.fragmentShader = `varying vec3 clothPoint;
      uniform vec3 jacket, trousers;
      uniform sampler2D textileMap;
      uniform vec3 armL, armR, armAxisL, armAxisR;
      uniform float design, waist, shoulders, hiddenLegs;
      float seam(float d, float width) { return 1.0 - smoothstep(width, width + .004, abs(d)); }
    ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float x = clothPoint.x, y = clothPoint.y, z = clothPoint.z;
      float a = abs(x), t = clamp((y-waist)/max(.10, shoulders-waist),0.,1.);
      if (hiddenLegs > 0. && y > hiddenLegs && y < waist && a < .30) discard;
      float upper = smoothstep(waist-.035,waist+.02,y);
      float front = smoothstep(.062,.103,z);
      float wrap = atan(x,z - .025) / 6.283 + .5;
      float woven = .982 + .021 * sin(x * 480. + z * 251.) * sin(y * 620.);
      float side = step(0.0,x);
      vec3 arm = clothPoint - mix(armL,armR,side);
      vec3 armAxis = mix(armAxisL,armAxisR,side);
      vec3 radial = normalize(cross(armAxis,vec3(0.,0.,1.)));
      float along = dot(arm,armAxis);
      vec2 armUV = vec2(atan(dot(arm,radial),arm.z)/6.283+.5,along*3.2);
      float sleeve = smoothstep(.035,.10,along)*smoothstep(.195,.285,a)*step(waist+.054,y);
      vec2 clothUV=mix(vec2(wrap,(y-waist)*2.1),armUV,sleeve);
      vec3 threads = texture2D(textileMap,clothUV).rgb;
      vec3 fabric = mix(trousers,jacket,upper);
      if (design < .5) {

        fabric = mix(fabric,threads,upper);
        fabric = mix(fabric,vec3(.24,.060,.064),front*seam(y-(shoulders-.058),.008)*step(a,.141));
      } else if (design < 1.5) {
        fabric = mix(fabric,threads,upper);
        fabric = mix(fabric,vec3(.64,.52,.30),front*seam(a-(.019+.050*max(0.,t-.65)),.004)*step(.61,t));
        fabric = mix(fabric,jacket*.64,seam(along-.161,.008)*sleeve*.73);
      } else if (design < 2.5) {
        float diagonal = mix(-.20,.181,t);
        float panel = step(abs(x-mix(-diagonal,diagonal,front)),.072+z*.046)*step(waist-.065,y);
        float sash = step(abs(y-(waist-.043)),.035);
        fabric = mix(fabric,threads,max(panel,sash)*step(a,.29));
      } else if (design < 7.5) {
        fabric = mix(fabric,design<4.5?mix(jacket,threads,.42):mix(jacket,threads,.20),upper);
        float band = front*upper*step(a,.178);
        float lapel = (t-.34)*.157;
        float opening = step(.34,t)*step(a,max(.012,lapel));
        vec3 lining = design > 5.5 ? vec3(.72,.73,.67) : vec3(.17,.16,.13);
        if (design > 4.5 && design < 5.5) lining = vec3(.019,.022,.028);
        fabric = mix(fabric,lining,opening*band);
        float edge = seam(a-lapel-.023,.009)*step(.35,t)*step(t,.99);
        fabric = mix(fabric,jacket*.53,edge*band);
        if (design > 5.5) {
          fabric = mix(fabric,vec3(.025,.034,.052),step(a,.017)*step(.49,t)*step(t,.94)*band);
        }
        float pocketX = design > 3.5 && design < 5.5 ? -.106 : .105;
        float welt = seam(y-(waist+.116+shoulders*.075),.005)*step(abs(x-pocketX),.041);
        fabric = mix(fabric,design > 5.5 ? vec3(.65,.68,.65) : jacket*.44,welt*band);
        float button = seam(length(vec2((x-.015)*.87,y-(waist+.032))),.007)
          + seam(length(vec2((x-.015)*.87,y-(waist+.124))),.007);
        fabric = mix(fabric,design < 4.5 ? vec3(.42,.27,.125) : jacket*.55,button*band);
      } else if(design < 8.5) {
        float chest = front * (1. - smoothstep(.09,.145,abs(x)/(max(.35,t)))) * step(.32,t);
        fabric = mix(fabric,mix(jacket,threads,.68+chest*.26),upper);
        float vneck = seam(a-(.035+.09*max(0.,t-.44)),.012)*step(.45,t)*front;
        fabric = mix(fabric,vec3(.66,.36,.112),vneck);
        fabric = mix(fabric,jacket*.68,seam(along-.152,.009)*sleeve*.76);
      }
      diffuseColor.rgb = fabric * woven;
    `);
  };
}

// The stock rigs omit skin inside each outfit. These fitted panels share the
// original body's UVs and its bone weights at every exposed cut edge.
const wrapperSkinUrl=new URL('./assets/boutique/wrapper-skin.glb',import.meta.url);
let wrapperSkins;
async function fitWrapperSkin(avatar) {
  wrapperSkins ??= new GLTFLoader().loadAsync(wrapperSkinUrl.href).catch(error=>{
    wrapperSkins=undefined;
    throw error;
  });
  const source=(await wrapperSkins).scene.getObjectByName(avatar.model);
  const skin=avatar.body.getObjectByName('Body');
  const geo=source.geometry;
  if (!geo.hasAttribute('skinIndex')) {
    geo.setAttribute('skinIndex',geo.getAttribute('_bones'));
    geo.setAttribute('skinWeight',geo.getAttribute('_blend'));
  }
  const panel=new THREE.SkinnedMesh(geo,skin.material);
  panel.name='WrapperSkin';
  panel.castShadow=panel.receiveShadow=true;
  panel.frustumCulled=false;
  skin.parent.add(panel);
  panel.bind(skin.skeleton,skin.bindMatrix);
  skin.userData.modestLayers.undershirtCoverage.value=0;
  avatar.body.getObjectByName('Clothing').visible=false;
}

export async function addBoutiqueGarment(avatar, id, edition) {
  const original = styles[id];
  const style = edition?.colors && original ? [edition.colors[0],original[1],original[2]] : original;
  if (!style) return avatar;
  const g = garment(avatar);
  const {hips:h,shoulder:s} = g;
  // The long wraps provide their own coverage. Keep the boots and lower
  // lining, and cull the stock rig's hidden thighs where the skins overlap.
  const hiddenLegs = ({ 'kaba-coral':.32, 'accra-kente-drape':.42, 'mens-kente-wrapper':.31 })[id] ?? 0;
  avatar.body.getObjectByName('Body').userData.modestLayers.hiddenLegs.value = hiddenLegs;
  if (id === 'mens-kente-wrapper') {
    await fitWrapperSkin(avatar);
    dyeBaseLayers(avatar.body, style[0], style[1]);
  } else {
    fittedTextile(avatar,style,h,s,g.sleeves,edition,hiddenLegs);
  }
  if (id==='kaba-coral') {
    const printed=boutiqueTextile('coral'), piping=tone('#92515b');
    const skirt=[[.242,.254,.192],[.274,.252,.191],[.42,.246,.192],[.58,.229,.186],[h-.145,.232,.183],[h-.048,.231,.179],[h+.044,.215,.167],[h+.082,.204,.155]];
    const weight=(x,y)=>g.legs(y,x);
    g.rings(skirt,printed,weight,18);
    g.rings([[.241,.255,.193],[.254,.255,.193]],piping,weight,18);
    g.rings([[h+.039,.219,.171],[h+.060,.213,.165],[h+.077,.209,.160]],piping,weight,18);
    g.trim([-.107,s-.089],[.107,s-.089],.019,piping);
    for(const sign of [-1,1])g.trim([sign*.105,s-.087],[sign*.105,s-.026],.014,piping);
    for(let i=0;i<4;i++)g.fastening(0,s-.118-i*.036,.0057,tone('#c58c4e',.44));
  }
  if (id==='fugu-indigo') {
    const stripes=boutiqueTextile(edition?.key ?? 'indigo');
    const hem=h-.205, weight=(x,y)=>g.legs(y,x);
    g.rings([[hem,.274,.180],[hem+.024,.271,.179],[h-.11,.258,.173],[h+.008,.233,.158],[h+.091,.207,.148]],stripes,weight,18);
    g.rings([[hem-.003,.275,.181],[hem+.010,.274,.181]],tone('#978462'),weight,18);
    const edge=tone('#bbaa82');
    g.trim([-.031,s-.023],[0,s-.183],.012,edge);
    g.trim([.031,s-.023],[0,s-.183],.012,edge);
    g.trim([.071,s-.164],[.142,s-.164],.014,edge);
    g.stitch([.071,s-.151],[.142,s-.151],tone('#e0cb9d'));
  }
  if(id==='kente-occasion'){
    const kente=boutiqueTextile('gold'), edge=tone('#ba8836',.14);
    const end=[.132,s+.037], start=[-.182,h-.017];
    g.trim(start,end,.174,kente,{columns:12,rows:38,fold:.017});
    g.trim([.182,h+.004],[-.136,s+.037],.163,kente,{side:-1,columns:11,rows:38,fold:.013});
    g.trim([-.157,h-.043],[.173,s+.009],.006,edge,{rows:32,fold:.010});
    g.trim([-.205,h+.028],[.087,s+.038],.006,edge,{rows:32,fold:.010});
    g.trim([-.194,h-.049],[.195,h-.049],.065,kente,{columns:6,fold:.009});
    g.fastening(-.078,h-.034,.015,tone('#c9a151',.63));
    g.fastening(-.078,h-.034,.008,tone('#695d40',.38));
  }
  if(id==='ankara-dashiki'){
    const wax=boutiqueTextile(edition?.key ?? 'ankara'), binding=tone(edition?.colors?.[0] ?? '#0f564e'), brass=tone('#d9a059',.22);
    const hem=h-.165, weight=(x,y)=>g.legs(y,x);
    g.rings([[hem,.249,.168],[hem+.027,.248,.168],[h-.07,.240,.166],[h+.043,.219,.151],[h+.085,.207,.148]],wax,weight,10);
    g.rings([[hem-.005,.250,.170],[hem+.013,.249,.170]],binding,weight,10);
    g.rings([[hem+.004,.251,.171],[hem+.008,.250,.171]],brass,weight,10);
    const yokeStart=s+.007, point=s-.225;
    for(const sign of [-1,1]){
      g.trim([sign*.100,yokeStart],[0,point],.042,binding,{rows:29,columns:6,fold:.004});
      g.trim([sign*.094,yokeStart],[0,point+.012],.006,brass,{rows:28,fold:.008});
      g.trim([sign*.126,yokeStart-.015],[sign*.004,point-.03],.009,brass,{rows:31});
      g.stitch([sign*.115,yokeStart-.015],[sign*.004,point-.015],tone('#ead5a0'));
    }
    g.fastening(0,point-.032,.009,brass);
  }
  if(id==='accra-kente-drape'){
    const cloth=boutiqueTextile('royal'), selvedge=tone('#a76d35',.26);
    const foldWeight=(x,y)=>g.legs(y,x);
    g.rings([[.301,.268,.185],[.333,.266,.184],[.455,.249,.175],[h-.21,.244,.176],[h-.055,.239,.178],[h+.07,.218,.161],[h+.109,.207,.148]],cloth,foldWeight,9,1.43);
    g.rings([[.297,.270,.186],[.313,.270,.187]],selvedge,foldWeight,9);
    g.trim([-.182,h+.062],[.128,s+.044],.320,cloth,{columns:20,rows:47,fold:.027});
    g.trim([.181,h+.059],[-.133,s+.044],.28,cloth,{side:-1,columns:18,rows:42,fold:.022});
    for(const side of [-1,1])g.trim([-.190+side*.048,h+.07],[.124+side*.048,s+.035],.008,selvedge,{rows:40,fold:.026});
    g.fastening(.055,s-.114,.015,tone('#b89c58',.57));
  }
  if(id==='mens-kente-wrapper')g.continuousWrapper(boutiqueTextile(edition?.key ?? 'wrapper'),tone(edition?.colors?.[2] ?? '#764446',.12));
  if (style[2]>=3 && style[2]<=7) {
    const linen=id==='linen-court'||id==='street-assistant';
    const piping=tone(linen?'#ac967b':id==='venue-bouncer'?'#454852':'#202936');
    const thread=tone(linen?'#e4c9a1':'#627185');
    const metal=tone(linen?'#b79058':'#5d6975',.52);
    for(const sign of [-1,1]){
      g.trim([sign*.025,h+.102],[sign*.113,s-.033],.016,piping,{fold:.006});
      g.trim([sign*.065,h-.016],[sign*.134,h-.014],.010,piping);
      g.stitch([sign*.065,h-.026],[sign*.134,h-.024],thread);
    }
    for(let i=0;i<3;i++)g.fastening(.017,h+.119-i*.058,i===0?.008:.006,metal);
    const pocket=id==='street-assistant'||id==='venue-bouncer'?-1:1;
    const accent=id==='linen-court'?'#496664':id==='street-assistant'?'#c09b52':id==='venue-bouncer'?'#a3abb2':'#c2b79b';
    g.trim([pocket*.081,s-.144],[pocket*.141,s-.144],id==='venue-bouncer'?.026:.014,tone(accent,.36),{fold:.006});
    if(id==='venue-bouncer')g.trim([-.103,s-.145],[-.125,s-.146],.004,tone('#4b545b'));

  }
  if (id==='street-assistant') {
    const folio=new THREE.Mesh(new THREE.BoxGeometry(.15,.20,.027),tone('#684535'));
    folio.userData.boutiqueLayer=true;
    folio.position.set(.037,-.072,.033);
    avatar.body.getObjectByName('LeftForeArm').add(folio);
  }
  if (id.startsWith('vip-')) {
    const earpiece=new THREE.Mesh(new THREE.SphereGeometry(.009,10,8),tone('#44454c',.25));
    earpiece.userData.boutiqueLayer=true;
    earpiece.position.set(.079,.064,.011);
    avatar.body.getObjectByName('Head').add(earpiece);
  }
  const animate=avatar.animate;
  avatar.animate=(dt,...args)=>{
    animate(dt,...args);
    g.tickCloth(dt,args[2]>.4 || args[5]===1 || args[5]===2);
  };
  return avatar;
}

export function disposeBoutiqueGarment(avatar) {
  avatar.body.traverse(node => {
    if (node.userData.boutiqueLayer) node.geometry.dispose();
    if (node.userData.boutiqueTextile) node.material.dispose();
  });
}
