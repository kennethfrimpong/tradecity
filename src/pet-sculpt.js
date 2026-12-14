import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {fitStreetProp} from './street-props.js';

const tau=Math.PI*2,vec=(...p)=>new T.Vector3(...p),sides=[-1,1];
const cream=0xffedcf,soot=0x251c24,gold=0xe7ad56,black=0x120e18;
const coats={
  Bella: [0xf5d5a8,0xc08c63,0xfff0da,0x915034],
  Max: [0x312c35,0xb37446,0xc88955,0x98562b],
  Milo: [0xaa714a,0x41291f,0xffe6c1,0x839c45],
  Luna: [0x383345,0x191522,0x51475c,0xe5a943],
  Charlie: [0xc77535,0x72341e,0xfff4e1,0x71432c],
  Daisy: [0xfff0de,0x30292e,0xfff6e4,0x73894d],
  Coco: [0xc3aba2,0x916961,0xffecdf,0x774739],
  Rocky: [0xcd6530,0x884026,0xffdeb6,0x69391c]
};
export const pawColor=name=>coats[name][2];
const rgb=c=>new T.Color(c);
function mount(parent,point){
  const part=new T.Group();part.position.copy(point);parent.add(part);return part;
}
// Paint at the vertices and bake all rigid parts of a joint into one draw.
function builder(){
  const pieces=[];
  let seed=94;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function add(g,paint,shape=null){
    const geo=g.index?g.toNonIndexed():g;
    if(g!==geo)g.dispose();
    geo.deleteAttribute('uv');
    if(geo.hasAttribute('color')){
      pieces.push(geo);return geo;
    }
    const p=geo.attributes.position,c=new Float32Array(p.count*3);
    const v=vec(),base=typeof paint==='function'?null:rgb(paint);
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i);
      (base??paint(v.x,v.y,v.z)).toArray(c,i*3);
      if(shape){shape(v);p.setXYZ(i,v.x,v.y,v.z);}
    }
    geo.setAttribute('color',new T.BufferAttribute(c,3));
    pieces.push(geo);return geo;
  }
  function oval(paint,at,size,turn=0,tufts=0,shape=null){
    const [x,y,z]=at,[w,h,d]=size,n=tufts>=4000?32:w<.018?8:w<.08?12:16;
    const sphere=new T.SphereGeometry(1,n,Math.floor(n*.67));
    // Keep the smooth normals of a shared surface when reshaping a cheek or ear.
    const g=add(sphere,paint,shape);
    if(shape){
      const normal=g.attributes.normal;
      const p=vec(),u=vec(),b=vec(),du=vec(),db=vec();
      for(let i=0;i<normal.count;i++){
        p.fromBufferAttribute(normal,i);
        u.set(0,1,0);if(Math.abs(p.y)>.99)u.set(1,0,0);
        u.cross(p).normalize();b.crossVectors(p,u);
        du.copy(p).addScaledVector(u,.002).normalize();
        db.copy(p).addScaledVector(b,.002).normalize();
        shape(du);shape(db);shape(p);
        du.sub(p).cross(db.sub(p)).normalize();normal.setXYZ(i,du.x,du.y,du.z);
      }
    }
    g.scale(w,h,d);g.rotateZ(turn);g.translate(x,y,z);
    if(!tufts)return;
    const pos=[],normals=[],colors=[],dot=vec(),normal=vec(),tan=vec(),tip=vec(),tint=rgb(0);
    const fixed=typeof paint==='function'?null:rgb(paint);
    for(let i=0;i<tufts*.52;i++){
      const a=random()*tau,b=random()*2-1,r=Math.sqrt(1-b*b);
      dot.set(Math.sin(a)*r,b,Math.cos(a)*r);
      tint.copy(fixed??paint(dot.x,dot.y,dot.z)).multiplyScalar(.68+random()*.57);
      if(shape)shape(dot);
      normal.set(dot.x/w,dot.y/h,dot.z/d).normalize();
      dot.set(dot.x*w,dot.y*h,dot.z*d);
      const length=(.005+random()*.006)*(w<.11?.62:1);
      tan.set(Math.cos(a),0,-Math.sin(a)).multiplyScalar(length*.17);
      tip.copy(dot).addScaledVector(normal,length*.75);tip.y-=length*.5;tip.z-=length*.32;
      pos.push(dot.x-tan.x,dot.y,dot.z-tan.z,dot.x+tan.x,dot.y,dot.z+tan.z,tip.x,tip.y,tip.z);
      for(let j=0;j<3;j++){normals.push(normal.x,normal.y,normal.z);colors.push(tint.r,tint.g,tint.b);}
    }
    const fuzz=new T.BufferGeometry();
    for(const [key,values] of Object.entries({position:pos,normal:normals,color:colors}))fuzz.setAttribute(key,new T.Float32BufferAttribute(values,3));
    fuzz.rotateZ(turn);fuzz.translate(x,y,z);pieces.push(fuzz);
  }
  function tube(c,r,...pts){
    add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>vec(...p))),Math.max(6,pts.length*3),r,6),c);
  }
  function finish(parent,gloss=false){
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:gloss?.14:.83,side:T.DoubleSide});
    const mesh=new T.Mesh(mergeGeometries(pieces),material);
    for(const g of pieces)g.dispose();
    pieces.length=0;mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
    return mesh;
  }
  return {oval,tube,finish,add};
}

export function animalFeatures(avatar,name,customFace){
  const cat=['Milo','Luna','Daisy'].includes(name),bunny=name==='Coco',beagle=name==='Charlie',squirrel=name==='Rocky';
  const [fur,mark,bib,iris]=coats[name];
  const face=new T.Group(),tail=new T.Group(),ears=[],eyes=[];
  // Centred in the body bind pose. +Z points out from the muzzle.
  face.position.set(0,1.632,.048);
  const {oval,tube,finish,add}=builder();
  const base=rgb(fur),patch=rgb(mark),white=rgb(bib),amber=rgb(0xe39349);
  if(customFace)face.add(customFace);
  else {
  function pigment(x,y,z){
    if(name==='Daisy'){
      if(x<-.12&&y>.28+x*.6)return patch;
      if(x>.24&&y>-.03&&z>.08)return amber;
    }
    if(name==='Milo'&&(y>.48&&Math.cos(20*x+y*3)>.44||Math.abs(x)>.72&&Math.cos(20*y+3*x)>.38))return patch;
    if(beagle&&Math.abs(x)<.13+.19*Math.max(0,-y)&&z>.05)return white;
    if(name==='Max'&&y<-.23&&x*x>.28&&z>0)return patch;
    if(y<-.44+(bunny?.22:0)&&z>.1)return white;
    return base;
  }
  const dog=!cat&&!bunny&&!squirrel;
  const width=cat?(name==='Luna'?.196:.209):bunny?.196:squirrel?.181:beagle?.197:.188;
  const skull=v=>{
    v.x*=1-(cat?.16:.07)*v.y-.12*v.y*v.y;
    if(dog)v.z+=.2*Math.max(0,v.z)*Math.exp(-5*v.x*v.x-7*(v.y+.3)**2);
  };
  oval(pigment,[0,.006,0],[width,beagle?.2:.19,.173],0,5400,skull);
  const snout=cat?.164:bunny?.168:beagle?.222:squirrel?.185:.192;
  const eyeX=cat?.081:bunny?.085:.076;
  if(dog){
    const bridge=name==='Charlie'?bib:fur;
    oval(bridge,[0,-.041,snout-.026],[.068,.064,.078],0,380,v=>{v.x*=1-.19*v.y;});
  }
  for(const side of sides){
    // Shape the jowl into the skull, with short tufts along a cat's cheek line.
    const fluffy=squirrel||bunny;
    const cheek=name==='Daisy'?(side<0?mark:0xdf9149):fur;
    oval(cheek,[side*.091,-.053,.069],[fluffy?.105:cat?.107:.087,fluffy?.095:.079,.082],side*.18,510,
      v=>{v.x*=.92+.12*v.y;v.z-=.24*side*v.x;});
    if(cat)for(let j=0;j<3;j++){
      const spot=j===2&&name==='Daisy'?bib:cheek;
      oval(spot,[side*(.179-.011*j),-.028-.028*j,.038],[.045-j*.005,.022,.038],-.22*side,110,
        v=>{v.y*=1-.76*side*v.x;v.z*=1-.6*side*v.x;});
    }
    const sock=side*eyeX;
    const eye=mount(face,vec(sock,.021,.154));
    eyes.push(eye);
    const lens=builder(),r=cat?.043:bunny?.045:.041;
    lens.oval(soot,[0,.001,-.004],[r*1.14,r*1.13,.026],-side*.11);
    const eyePaint=rgb(iris);
    lens.oval((x,y)=>eyePaint.clone().multiplyScalar(.92-.65*y+.085*Math.sin(17*x)),[0,0,.003],[r,r,.025]);
    lens.oval(black,[-side*.003,.003,.012],[r*(cat?.49:.74),r*.84,.022]);
    lens.oval(0xfff9e1,[-.011,.018,.033],[.008,.008,.004]);
    lens.oval(0xb6e8ff,[.012,-.008,.034],[.0036,.0036,.0024]);
    lens.finish(eye,true);
    tube(cat?mark:soot,.0034,[sock-side*r,.032,.155],[sock,.021+r*1.09,.162],
      [sock+side*r*.82,.021+r*.84,.149],[sock+side*r*1.23,.033,.135]);
    if(!cat)oval(name==='Max'?mark:bib,[sock,.08,.144],[.031,.011,.011],-side*.24,75);
    if(name==='Milo'||squirrel)for(let j=0;j<2;j++)
      tube(mark,.0045,[side*.138,-.03-j*.02,.139],[side*.17,-.009-j*.024,.11],[side*.184,.006-j*.023,.085]);
    const pad=cat?.051:bunny?.055:.061;
    oval(bib,[side*.039,-.062,snout],[pad,.049,cat?.047:.066],-side*.13,420);
    if(dog)for(let j=0;j<3;j++){
      const x=.055+.014*(j%2),y=-.062-.012*(j>>1);
      oval(0x785049,[side*x,y,snout+(j===1?.057:.063)],[.0027,.0027,.0027]);
    }
    if(cat||bunny||squirrel)for(let j=0;j<3;j++){
      const x=.055+.012*j,y=-.057-.008*j;
      oval(mark,[side*x,y,snout+.046],[.003,.003,.003]);
      tube(0xfae3c8,.00094,[side*x,y,snout+.043],[side*.143,y+.013-j*.012,snout+.055],[side*(.252-j*.008),y+.029-j*.029,snout+.031]);
    }
    const ear=mount(face,vec(side*(beagle?.144:bunny?.112:.118),beagle?.094:.129,-.014));
    ears.push(ear);
    const auricle=builder();
    const earCoat=name==='Daisy'?(side<0?mark:0xe8994c):beagle?mark:fur;
    if(beagle||bunny){
      const l=bunny?.218:.155;
      auricle.oval(earCoat,[side*(bunny?.1:.079),-l*.63,0],[bunny?.084:.079,l,.052],side*.21,700,v=>{v.x*=1-v.y*.22;});
      auricle.oval(bunny?0xd88f8a:0x8d4527,[side*(bunny?.11:.09),-l*.69,.031],[.052,l*.78,.024],side*.21,160);
    }else{
      const l=cat?.091:squirrel?.077:.119,angle=-side*(squirrel?.18:cat?.42:.51);
      const taper=v=>{v.x*=1-v.y*.55;v.z*=1-v.y*.28;};
      auricle.oval(earCoat,[side*.029,l*.48,0],[.072,l,.048],angle,530,taper);
      auricle.oval(name==='Max'?0xa26960:0xeaa18e,[side*.031,l*.49,.029],[.048,l*.75,.026],angle,100,taper);
      if(cat||dog)for(let k=0;k<3;k++){
        auricle.oval(name==='Luna'?0x70637a:bib,[side*(.013+k*.012),.011,.055],[.008,.023-.003*k,.005],-side*(.6-.18*k),40,
          v=>{v.x*=1-.62*v.y;});
      }
      if(squirrel)for(let k=0;k<4;k++)
        auricle.tube(mark,.004,[side*.027,.08,0],[side*(.036+k*.006),.145-k*.009,-.017],[side*(.045+k*.009),.17-k*.008,-.03]);
    }
    auricle.finish(ear);
  }
  oval(bib,[0,-.099,snout-.037],[.063,.036,.068],0,200);
  const noseZ=snout+(cat?.049:.064);
  oval(cat||bunny?name==='Luna'?0x98616f:0xd37c76:soot,[0,-.038,noseZ],[cat||bunny?.029:.038,.022,.024],0,0,v=>{v.x*=1+v.y*.37;});
  oval(0xffdcbe,[-.009,-.031,noseZ+.021],[.007,.0026,.0023]);
  if(dog)for(const side of sides)oval(0x0f0b14,[side*.017,-.042,noseZ+.019],[.008,.005,.004],side*.4);
  tube(soot,.0023,[0,-.055,noseZ],[0,-.077,noseZ-.004],[0,-.085,noseZ-.01]);
  for(const side of sides)tube(soot,.0024,[0,-.085,noseZ-.01],[side*.019,-.093,noseZ-.009],[side*.041,-.081,noseZ-.005]);
  if(bunny)for(const side of sides)oval(cream,[side*.010,-.101,noseZ-.011],[.009,.015,.006]);
  if(name==='Bella'||name==='Daisy'){
    const bow=name==='Daisy'?gold:0xed4978;
    for(const side of sides)oval(bow,[.105+side*.041,.15+side*.011,.121],[.048,.036,.019],side*.25);
    oval(cream,[.105,.15,.139],[.018,.019,.014]);
  }else if(name==='Luna'){
    const crest=[];
    for(let i=-3;i<=3;i++){
      const x=i*.037,y=.171+(i%2===0?.047:.012)-x*x*2;
      crest.push([x,y,.104-x*x*3]);oval(i===0?0xf896b9:gold,crest.at(-1),[.011,.015,.01]);
    }
    tube(gold,.006,...crest);tube(gold,.006,[-.13,.137,.043],[0,.166,.112],[.13,.137,.043]);
  }else if(name==='Milo'){
    const hat=0xd99643;
    const cap=add(new T.SphereGeometry(1,30,12,0,tau,0,Math.PI/2),hat);
    cap.scale(.176,.094,.151);cap.translate(0,.134,.002);
    oval(hat,[0,.137,.141],[.163,.012,.098],-.035);
    oval(cream,[0,.227,.002],[.012,.007,.012]);
    tube(cream,.003,[0,.14,.15],[0,.197,.121],[0,.225,.035]);
  }else if(name==='Max'||squirrel){
    for(let i=0;i<18;i++){
      const a=tau*i/18,x=.079*Math.sin(a),z=.08*Math.cos(a);
      tube(i%3?0x382428:0x543331,.014,[x*.72,.152,z*.76],[x*.89,.207,z*.86],[x,.213+.016*Math.sin(4*a),z],[x+.017,.18+.012*Math.cos(i),z*1.27]);
    }
    oval(0x352529,[0,.17,0],[.091,.052,.097]);
  }
  finish(face);
  }
  fitStreetProp(avatar.body,'Head',face);
  tail.position.set(0,.955,-.126);
  if(customFace)tail.scale.setScalar(.77);
  if(bunny)oval(cream,[0,.01,-.042],[.105,.108,.105],0,950);
  else if(squirrel){
    oval(fur,[0,.193,-.16],[.136,.303,.145],0,1750);
    oval(fur,[0,.443,-.246],[.15,.167,.212],.12,1400);
    oval(bib,[0,.435,-.382],[.101,.092,.112],0,650);
  }else{
    // A continuous tapered sweep. The beagle carries a white flag and the
    // shorter Chihuahua tails curl back towards the haunch instead.
    const path=cat?[[0,0,0],[0,.036,-.19],[.044,.22,-.29],[.105,.46,-.276],[.164,.56,-.189],[.19,.533,-.12]]:
      beagle?[[0,0,0],[0,.057,-.156],[.033,.172,-.245],[.051,.32,-.285],[.026,.416,-.265]]:
      [[0,0,0],[0,.038,-.167],[.051,.144,-.252],[.084,.283,-.218],[.113,.31,-.131],[.143,.248,-.094]];
    const curve=new T.CatmullRomCurve3(path.map(p=>vec(...p)));
    const segments=32,g=new T.TubeGeometry(curve,segments,1,10);
    const p=g.attributes.position,n=g.attributes.normal,colors=[],center=vec(),pt=vec();
    for(let i=0;i<p.count;i++){
      const t=Math.floor(i/11)/segments;
      curve.getPointAt(t,center);
      const radius=(cat?.042:.049)*(1-.55*t)*Math.sqrt(Math.min(1,(1-t)*11));
      pt.fromBufferAttribute(n,i).multiplyScalar(radius).add(center);
      p.setXYZ(i,pt.x,pt.y,pt.z);
      const color=name==='Milo'?(Math.cos(t*13*Math.PI)>.04?patch:base):
        name==='Daisy'?(t>.85?white:t>.47?patch:amber):t>.73?white:base;
      colors.push(color.r,color.g,color.b);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    add(g);
  }
  finish(tail);fitStreetProp(avatar.body,'Hips',tail);
  const rest=tail.quaternion.clone(),offset=new T.Quaternion(),motion=new T.Euler();
  let time=0,lag=0;
  return {parts:[face,tail],tick(dt,speed,turn,seated){
    time+=dt;
    const run=Math.min(speed*.3,1);
    lag=T.MathUtils.damp(lag,T.MathUtils.clamp(turn*.08,-.55,.55),7,dt);
    const blink=1-.965*Math.max(0,1-Math.abs((time+name.charCodeAt(1)*.51)%3.7-3.41)*13);
    if(customFace)customFace.morphTargetInfluences[0]=1-blink;
    else for(let i=0;i<2;i++){
      eyes[i].scale.y=blink;
      const twitch=Math.pow(Math.max(0,Math.cos(time*2.44+i*3.2)),18);
      ears[i].rotation.z=sides[i]*(.027*Math.sin(time*2)+.14*twitch+run*(bunny?.24:.086)*Math.cos(time*14+i*.55));
      ears[i].rotation.x=-run*.21+.043*Math.sin(time*3.3+i);
    }
    motion.set(-.08*run+.07*Math.sin(time*3),lag+(.26+run*.3)*Math.sin(time*(cat?2.4:4.8)),0);
    tail.quaternion.copy(rest).multiply(offset.setFromEuler(motion));tail.visible=seated<.35;
  }};
}
