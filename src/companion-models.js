import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {hideTexture} from './wildlife-surface.js';
const ink=0x181821,cream=0xffedd0,white=0xfffbef,honey=0xffae24,rose=0xf7614b,teal=0x127c73;
const half=Math.PI/2,pi=Math.PI,signs=[-1,1];
const mat=c=>c?.isMaterial?c:new T.MeshStandardMaterial({color:c,roughness:.64});
function add(parent,obj,x=0,y=0,z=0){
  parent.add(obj);obj.position.set(x,y,z);obj.castShadow=obj.receiveShadow=true;return obj;
}
const group=(p,...v)=>add(p,new T.Group(),...v);
const mesh=(p,g,c,...v)=>add(p,new T.Mesh(g,mat(c)),...v);
function egg(p,c,x,y,z,w,h=w,d=w){
  const o=mesh(p,new T.SphereGeometry(1,w<.06?9:18,w<.06?7:14),c,x,y,z);o.scale.set(w,h,d);return o;
}
function pipe(p,c,r,...nodes){
  return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(nodes.map(a=>new T.Vector3(...a))),14,r,7),c);
}
function tor(p,c,x,y,z,r,t){return mesh(p,new T.TorusGeometry(r,t,14,54),c,x,y,z);}
// Groom short, directional hairs over the pet's ellipsoids. The tabby
// markings follow the local anatomy instead of a repeated flat texture.
function coat(mesh,shade,mark,style,amount=2900){
  let seed=398;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const g=new T.BufferGeometry(),pos=[],rgb=[],normals=[];
  const base=new T.Color(shade),dark=new T.Color(mark),dye=new T.Color();
  for(let i=0;i<amount*.48;i++){
    const a=rand()*2*pi,y=2*rand()-1,r=Math.sqrt(1-y*y),x=r*Math.sin(a),z=r*Math.cos(a);
    const len=.032+rand()*.056,w=.008+rand()*.014;
    const stripe=style==='tabby'&&((z<.47&&Math.cos(z*18+y*3)>.45)||(y>.42&&z>0&&Math.cos(x*23+y*2)>.47));
    const mask=style==='mask'&&z>.45&&y<.15;
    const blaze=style==='cream'&&y<-.12&&z>.53;
    dye.copy(base).lerp(dark,stripe?.96:mask?.74:blaze?.83:.23*rand()).multiplyScalar(.66+.44*rand());
    pos.push(x*.998-w*Math.cos(a),y*.998,z*.998+w*Math.sin(a),x*.998+w*Math.cos(a),y*.998,z*.998-w*Math.sin(a),
      x*(1+len*.72),y*(1+len*.62)-len*.65,z*(1+len*.85)-len*.43);
    for(const f of [.8,.85,1.18]){rgb.push(dye.r*f,dye.g*f,dye.b*f);normals.push(x,y,z);}
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  const hair=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.95,emissive:0x21160e}));
  mesh.add(hair);
  return mesh;
}
function eye(p,x,y,z,r,cat){
  const socket=group(p,x,y,z);p=socket;x=y=z=0;
  const iris=new T.MeshPhysicalMaterial({color:cat?0x9ca345:0x6d401b,roughness:.16,clearcoat:1});
  const glass=new T.MeshPhysicalMaterial({color:0x100d0d,roughness:.07,clearcoat:1});
  egg(p,0x261714,x,y,z,r*1.12,r*1.03,r*.67);
  egg(p,iris,x,y,z+.18*r,r*.94,r*.94,r*.63);
  egg(p,glass,x,y,z+.62*r,r*(cat?.33:.69),r*.846,r*.35);
  egg(p,white,x-.27*r,y+.4*r,z+.92*r,.127*r);
  egg(p,white,x+.31*r,y+.39*r,z+.834*r,.058*r);
  return socket;
}
export function pet(root,id,walking=false){
  const legs=[],eyes=[];
  const cat=id===0,dog=id===1,monkey=id===2;
  const fur=[0xcb7734,0xc39a6d,0x482b20][id],dark=[0x643315,0x291f1e,0x221815][id];
  const face=cat?0xffe4be:dog?0x403332:0xb47551;
  const whiteFur=dog?0xe0bd8a:0xffe7c3;
  const patch=hideTexture(fur,cat?0xe2a35c:dog?0xf1d9b1:0x6b4433);
  const fleece=new T.MeshStandardMaterial({map:patch,roughness:.96,bumpMap:patch,bumpScale:.015});
  const head=group(root,0,monkey?1.38:dog?1.02:1.24,.36);
  head.name='Head';
  head.scale.setScalar(monkey?.665:dog?.81:.72);
  const body=coat(egg(root,fleece,0,.6,-.115,.394,.501,.58),fur,dark,cat?'tabby':'',8500);
  body.rotation.x=.53;
  coat(egg(root,fleece,0,.84,.202,.337,.432,.351),fur,whiteFur,'cream',6200);
  coat(egg(root,monkey?0xa86743:whiteFur,0,.76,.399,.26,.376,.199),monkey?0x9e6435:whiteFur,fur,'',4500);
  coat(egg(head,fleece,0,0,0,.535,.477,.463),fur,dark,cat?'tabby':dog?'mask':'',15300);
  const tail=group(root,.105,.37,-.477);
  if(dog){
    pipe(tail,fleece,.081,[0,0,0],[.16,.11,-.25],[.4,.35,-.3],[.367,.51,-.229],[.2,.478,-.18],[.23,.359,-.21]);
    egg(tail,fleece,.23,.359,-.21,.083);
  }else{
    const path=[[0,0,0],[.26,-.229,-.39],[.58,-.215,-.31],[.758,.14,-.15],[.784,.45,-.2],[.693,.632,-.13],[.611,.673,-.052]];
    const line=new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v)));
    mesh(tail,new T.TubeGeometry(line,60,.074,14),fleece);
    if(cat)for(let i=1;i<6;i++)mesh(tail,new T.TubeGeometry(new T.CatmullRomCurve3([0,.018,.036].map(k=>line.getPointAt(i*.15+k))),5,.076,14),dark);
    egg(tail,cat?whiteFur:dark,...path.at(-1),.079);
  }
  for(const i of signs){
    if(cat){
      const ear=group(head,i*.336,.346,-.018);ear.rotation.z=-i*.36;
      mesh(ear,new T.ConeGeometry(.227,.544,32),fleece,0,.126,0).scale.z=.535;
      mesh(ear,new T.ConeGeometry(.167,.397,32),0xc47468,0,.13,.052).scale.z=.52;
      pipe(ear,0xf9c993,.02,[-.159,.018,.08],[0,.329,.052],[.159,.018,.08]);
      for(let k=0;k<5;k++){
        pipe(head,0xffe8bc,.0037,[i*.15,-.145-k*.02,.534],[i*.365,-.122-.043*k,.57],[i*(.705-.018*k),-.065-.08*k,.469]);
        egg(head,dark,i*(.126+.028*(k%2)),-.131-.022*k,.544,.011);
      }
      for(let j=0;j<3;j++)pipe(head,dark,.016,[i*(.076+.084*j),.406,.208],[i*(.084+.076*j),.341,.312],[i*(.058+.08*j),.232+.032*j,.401-.025*j]);
      for(let j=0;j<2;j++)pipe(head,dark,.014,[i*.318,-.062-j*.051,.351],[i*.41,-.039-j*.039,.281],[i*.486,-.019-j*.034,.174]);
    }else if(dog){
      const ear=egg(head,dark,i*.453,.165,.117,.15,.235,.173);ear.rotation.z=i*.54;
      pipe(head,0x49342a,.032,[i*.33,.258,.269],[i*.45,.135,.282],[i*.496,.04,.231]);
      egg(head,dark,i*.219,.016,.369,.176,.177,.109);
      for(let j=0;j<3;j++)pipe(head,0x906441,.019,[i*.318,.164+j*.053,.334-j*.038],[i*.163,.228+j*.053,.383-j*.045],[0,.175+j*.058,.434-j*.036]);
      pipe(head,face,.056,[i*.258,-.073,.391],[i*.132,.016,.465],[0,-.007,.496]);
    }else{
      egg(head,fur,i*.49,0,-.025,.174,.197,.107);
      egg(head,face,i*.547,0,.021,.121,.139,.084);
      pipe(head,dark,.02,[i*.512,.079,.111],[i*.585,.047,.103],[i*.548,-.056,.117]);
      coat(egg(head,0xeac898,i*.203,.024,.29,.271,.327,.161),0xebc897,fur,'',1800);
      egg(head,face,i*.171,.027,.393,.194,.156,.083);
      pipe(head,dark,.027,[i*.052,.166,.431],[i*.205,.188,.449],[i*.315,.127,.406]);
    }
    eyes.push(eye(head,i*(monkey?.168:.208),.018,dog?.446:monkey?.448:.408,dog?.104:cat?.09:.08,cat));
    egg(head,face,i*.097,-.165,.436,dog?.181:.149,dog?.17:.127,.124);
    if(walking){
      for(const front of [true,false]){
        const joint=group(root,i*(front?.208:.251),front?.68:.56,front?.308:-.33);
        const h=joint.position.y;
        const leg=group(joint);
        const foot=group(leg,0,-h+.078,.031);
        const paw=monkey?face:front?whiteFur:fleece;
        coat(egg(leg,fleece,0,-h*.24,0,front?.12:.161,h*.42,front?.13:.19),fur,dark,cat?'tabby':'',1500);
        egg(leg,fleece,0,-h*.62,.012,.081,h*.33,.088);
        egg(foot,paw,0,0,.025,.115,.076,.144);
        for(let j=-1;j<=1;j++)egg(foot,paw,.057*j,-.016,.122-.019*j*j,.045,.044,.058);
        legs.push({joint,leg,foot,front,side:i,h});
      }
    }else{
    if(monkey){
      pipe(root,fleece,.093,[i*.268,.96,.192],[i*.434,.61,.218],[i*.421,.312,.489]);
      egg(root,face,i*.405,.28,.484,.085,.097,.103);
      for(let j=-2;j<=2;j++)pipe(root,face,.019,[i*.407+j*.03,.256,.516],[i*.4+j*.034,.195,.546],[i*.38+j*.032,.166+.008*j*j,.532]);
    }else{
      coat(egg(root,fleece,i*.202,.446,.374,.115,.402,.122),fur,dark,cat?'tabby':'');
      egg(root,whiteFur,i*.208,.105,.431,.129,.09,.163);
      for(let n=-1;n<=1;n++)egg(root,whiteFur,i*.208+n*.068,.081,.533,.057,.061,.079);
    }
    coat(egg(root,fleece,i*.285,.341,-.244,.213,.312,.306),fur,dark,cat?'tabby':'');
    egg(root,monkey?face:fleece,i*.343,.118,monkey?.22:-.172,.127,.103,.255);
    if(monkey){
      pipe(root,fleece,.108,[i*.272,.379,-.206],[i*.35,.184,.018],[i*.363,.117,.247]);
      for(let j=-2;j<=2;j++)egg(root,face,i*.343+j*.043,.091,.44-.008*j*j,.029,.04,.058);
    }
    }
  }
  const nose=egg(head,cat?0xac5851:dog?ink:0x613729,0,-.103,.556,dog?.125:.078,.056,.045);
  for(const side of signs)egg(nose,0x1d1010,side*.455,-.16,.801,.239,.29,.209);
  pipe(head,dark,.009,[0,-.142,.56],[0,-.193,.554],[0,-.229,.537]);
  pipe(head,dark,.01,[-.133,-.219,.541],[-.061,-.241,.547],[0,-.229,.537],[.061,-.241,.547],[.133,-.219,.541]);
  if(dog)egg(head,0xc96567,0,-.302,.495,.068,.078,.053);
  tor(root,cat?teal:dog?rose:honey,0,.882,.248,.335,.029).rotation.x=half;
  egg(root,honey,0,.831,.598,.053,.058,.014);
  if(walking){
    if(monkey)coat(egg(root,fleece,0,1.071,.296,.227,.301,.219),fur,dark,'',2100);
    tail.position.set(.06,.57,-.54);body.rotation.x=.18;
    tail.rotation.x=dog?0:.27;
    body.position.y=.68;
  }
  const base=monkey?1.38:dog?1.02:1.24;
  return (t,gait=0,phase=0,react=0)=>{
    const bounce=Math.sin(phase*2)*.033*gait;
    tail.rotation.z=Math.sin(t*(dog?6:2.4))*(.11+.24*gait+.33*react);
    tail.rotation.y=.18*Math.sin(t*2.2)+gait*.24*Math.sin(phase);
    head.rotation.z=Math.sin(t*1.05)*.055+react*(dog?.38:.17);
    head.rotation.y=.217*Math.sin(t*1.4)*(1-gait);
    head.rotation.x=bounce-.22*react+gait*.082;
    head.position.y=base-(walking&&monkey?.038:0)+.012*Math.sin(3*t)+bounce+react*(monkey?.094:.035);
    head.position.z=.36+gait*(monkey?.064:.099);
    body.scale.x=.394+.009*Math.sin(3*t);
    body.position.y=(walking?.68:.6)+bounce;
    const blink=1-.96*Math.max(0,1-Math.abs((t+id*.71)%4.2-3.8)*12);
    for(const socket of eyes)socket.scale.y=blink;
    for(const {joint,leg,foot,front,side,h} of legs){
      const p=phase+(front?0:Math.PI)+(side>0?0:Math.PI);
      const raise=Math.max(0,Math.sin(p))*.129*gait+(front&&side>0?react*(monkey?.41:.19):0);
      const reach=.249*Math.cos(p)*gait+(front&&side>0?react*.22:0);
      const stretch=h-.078-raise;
      joint.rotation.x=-Math.atan2(reach,stretch);
      leg.scale.y=Math.hypot(reach,stretch)/(h-.078);
      foot.rotation.x=-joint.rotation.x;
    }
  };
}

// Merge rigid details within each moving joint. The eyes, feet and tail
// remain independent, but toes, stripes and whiskers need no separate draws.
function batchJoint(joint){
  const bins=new Map();
  for(const mesh of [...joint.children]){
    if(!mesh.isMesh){batchJoint(mesh);continue;}
    if(mesh.children.length)continue;
    const m=mesh.material;
    const bucket=m.map||m.isMeshPhysicalMaterial?m:'solid';
    if(!bins.has(bucket))bins.set(bucket,[]);
    bins.get(bucket).push(mesh);
  }
  for(const [key,meshes] of bins){
    if(meshes.length<2)continue;
    const materials=new Set();
    const pieces=meshes.map(m=>{
      m.updateMatrix();const geo=m.geometry;geo.applyMatrix4(m.matrix);m.removeFromParent();
      if(key==='solid'){
        const rgb=new Float32Array(geo.attributes.position.count*3);
        for(let i=0;i<rgb.length;i+=3)m.material.color.toArray(rgb,i);
        geo.setAttribute('color',new T.BufferAttribute(rgb,3));
        materials.add(m.material);
      }
      return geo;
    });
    const geometry=mergeGeometries(pieces);
    add(joint,new T.Mesh(geometry,key==='solid'?new T.MeshStandardMaterial({vertexColors:true,roughness:.64}):key));
    for(const piece of pieces)piece.dispose();
    for(const material of materials)material.dispose();
  }
}
export const companionIds=['clementine-tabby','biscuit-pug','pip-capuchin'];
export function cityCompanion(scene,id){
  const index=companionIds.indexOf(id);
  if(index<0)throw new Error('Unknown companion');
  const group=new T.Group(),model=new T.Group();
  const tick=pet(model,index,true);
  batchJoint(model);model.scale.setScalar([.265,.318,.326][index]);
  scene.add(group);group.add(model);
  let t=0,phase=0,gait=0,reaction=0;
  return {group,direction:1,
    react(){reaction=1;},
    animate(dt,speed){
      t+=dt;
      gait=T.MathUtils.damp(gait,Math.min(1,speed/.72),10,dt);
      phase+=Math.min(24,speed/(model.scale.x*.242))*dt;
      reaction=Math.max(0,reaction-dt*.9);
      tick(t,gait,phase,Math.sin(Math.PI*reaction));
    },
    dispose(){
      group.removeFromParent();
      const materials=new Set(),maps=new Set();
      group.traverse(o=>{if(o.isMesh){o.geometry.dispose();materials.add(o.material);}});
      for(const m of materials){if(m.map)maps.add(m.map);m.dispose();}
      for(const map of maps)map.dispose();
    }
  };
}
