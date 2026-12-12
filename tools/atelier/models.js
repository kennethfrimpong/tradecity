import {local,hunter} from './locals.js';
import {hideTexture} from '../../src/wildlife-surface.js';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export const labels=['Clementine','Biscuit','Pip','Yara','Kofi','June','Naomi','Luca','Alba 66','Orbit','Sierra','Switchback','Ironclaw','Nightweaver','Undertow'];
export const notes=['Ginger tabby','Fawn pug','Capuchin','Ceramicist','Radio host','Messenger','Botanist','Photographer','Electric roadster','Surf wagon','Trail 4×4','Gravel bike','Giant crab · Pincer','Giant spider · Skitter','Giant octopus · Stretch'];
const ink=0x181821,cream=0xffedd0,white=0xfffbef,honey=0xffae24,rose=0xf7614b,teal=0x127c73;
const half=Math.PI/2,pi=Math.PI,signs=[-1,1],mats=new Map();
const mat=c=>{
  if(c?.isMaterial)return c;
  if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.64}));
  return mats.get(c);
};
const metal=new T.MeshStandardMaterial({color:0xc7ced4,metalness:.89,roughness:.26});
const glass=new T.MeshStandardMaterial({color:0x193b4b,metalness:.54,roughness:.18});
function add(parent,obj,x=0,y=0,z=0){
  parent.add(obj);obj.position.set(x,y,z);obj.castShadow=obj.receiveShadow=true;return obj;
}
const group=(p,...v)=>add(p,new T.Group(),...v);
const mesh=(p,g,c,...v)=>add(p,new T.Mesh(g,mat(c)),...v);
function egg(p,c,x,y,z,w,h=w,d=w){
  const o=mesh(p,new T.SphereGeometry(1,26,18),c,x,y,z);o.scale.set(w,h,d);return o;
}
function box(p,c,x,y,z,w,h,d,r=.04){
  return mesh(p,new RoundedBoxGeometry(w,h,d,4,Math.min(r,w/2,h/2,d/2)),c,x,y,z);
}
function link(p,c,a,b,r,r2=r){
  const A=new T.Vector3(...a),B=new T.Vector3(...b);
  const o=mesh(p,new T.CylinderGeometry(r2,r,A.distanceTo(B),20),c);
  o.position.lerpVectors(A,B,.5);
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize());return o;
}
function pipe(p,c,r,...nodes){
  return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(nodes.map(a=>new T.Vector3(...a))),24,r,10),c);
}
function tor(p,c,x,y,z,r,t){return mesh(p,new T.TorusGeometry(r,t,14,54),c,x,y,z);}
// Groom short, directional hairs over the pet's ellipsoids. The tabby
// markings follow the local anatomy instead of a repeated flat texture.
function coat(mesh,shade,mark,style,amount=2900){
  let seed=398;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const g=new T.BufferGeometry(),pos=[],rgb=[],normals=[];
  const base=new T.Color(shade),dark=new T.Color(mark),dye=new T.Color();
  for(let i=0;i<amount;i++){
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
  const iris=new T.MeshPhysicalMaterial({color:cat?0x9ca345:0x6d401b,roughness:.16,clearcoat:1});
  const glass=new T.MeshPhysicalMaterial({color:0x100d0d,roughness:.07,clearcoat:1});
  egg(p,0x261714,x,y,z,r*1.12,r*1.03,r*.67);
  egg(p,iris,x,y,z+.18*r,r*.94,r*.94,r*.63);
  egg(p,glass,x,y,z+.62*r,r*(cat?.33:.69),r*.846,r*.35);
  egg(p,white,x-.27*r,y+.4*r,z+.92*r,.127*r);
  egg(p,white,x+.31*r,y+.39*r,z+.834*r,.058*r);
}
function pet(root,id){
  const cat=id===0,dog=id===1,monkey=id===2;
  const fur=[0xcb7734,0xc39a6d,0x482b20][id],dark=[0x643315,0x291f1e,0x221815][id];
  const face=cat?0xffe4be:dog?0x403332:0xb47551;
  const whiteFur=dog?0xe0bd8a:0xffe7c3;
  const patch=hideTexture(fur,cat?0xe2a35c:dog?0xf1d9b1:0x6b4433);
  const fleece=new T.MeshStandardMaterial({map:patch,roughness:.96,bumpMap:patch,bumpScale:.015});
  const head=group(root,0,monkey?1.38:dog?1.02:1.24,.36);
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
    eye(head,i*(monkey?.168:.208),.018,dog?.446:monkey?.448:.408,dog?.104:cat?.09:.08,cat);
    egg(head,face,i*.097,-.165,.436,dog?.181:.149,dog?.17:.127,.124);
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
  const nose=egg(head,cat?0xac5851:dog?ink:0x613729,0,-.103,.556,dog?.125:.078,.056,.045);
  for(const side of signs)egg(nose,0x1d1010,side*.455,-.16,.801,.239,.29,.209);
  pipe(head,dark,.009,[0,-.142,.56],[0,-.193,.554],[0,-.229,.537]);
  pipe(head,dark,.01,[-.133,-.219,.541],[-.061,-.241,.547],[0,-.229,.537],[.061,-.241,.547],[.133,-.219,.541]);
  if(dog)egg(head,0xc96567,0,-.302,.495,.068,.078,.053);
  tor(root,cat?teal:dog?rose:honey,0,.882,.248,.335,.029).rotation.x=half;
  egg(root,honey,0,.831,.598,.053,.058,.014);
  return t=>{
    tail.rotation.z=Math.sin(t*2.4)*.11;
    head.rotation.z=Math.sin(t*1.05)*.055;head.rotation.y=.217*Math.sin(t*1.4);
    head.position.y=(monkey?1.38:dog?1.02:1.24)+.012*Math.sin(3*t);
    body.scale.x=.394+.009*Math.sin(3*t);
  };
}
function wheel(p,x,y,z,r,bike=false){
  const hub=group(p,x,y,z),width=bike?.026:r*.33;
  tor(hub,ink,0,0,0,r-width/2,width/2);
  tor(hub,metal,0,0,0,r-width*.86,bike?.008:.023);
  const count=bike?28:10;
  if(bike){
    for(const side of signs){
      tor(hub,0xa07447,0,0,side*.009,r-.014,.005);
      tor(hub,metal,0,0,side*.018,.07,.004);
      link(hub,metal,[0,0,side*.012],[0,0,side*.021],.048);
      for(let j=0;j<8;j++){
        const a=j*pi/4;
        link(hub,metal,[Math.cos(a)*.04,Math.sin(a)*.04,.018*side],[Math.cos(a+.16)*.07,Math.sin(a+.16)*.07,.018*side],.003);
      }
    }
  }else{
    for(let k=0;k<48;k++){
      const a=k*pi/24;
      box(hub,0x282629,r*.991*Math.cos(a),r*.991*Math.sin(a),0,.011,.019,width*.69,.004).rotation.z=a;
    }
  }
  for(let i=0;i<count;i++){
    const a=i*pi*2/count;
    link(hub,bike?metal:0xbdb4a8,[0,0,0],[(r-width*.84)*Math.cos(a),(r-width*.84)*Math.sin(a),0],bike?.0028:.022);
  }
  link(hub,ink,[0,0,-width*.59],[0,0,width*.59],r*.17);
  if(!bike){
    link(hub,ink,[0,0,-.086],[0,0,.086],r*.93);
    for(const side of signs){
      const h=group(hub,0,0,side*.098);
      tor(h,0x403d3d,0,0,0,r*.771,.012);
      tor(h,metal,0,0,0,r*.694,.013);
      link(h,0x777572,[0,0,-side*.009],[0,0,side*.003],r*.48);
      box(h,0x9a211c,-r*.37,0,.012*side,.046,.096,.03,.014);
      tor(h,metal,0,0,0,r*.597,.025);
      for(let i=0;i<7;i++){
        const a=i*pi*2/7;
        link(h,metal,[0,0,0],[r*.56*Math.cos(a),r*.56*Math.sin(a),0],.038,.026);
      }
      egg(h,ink,0,0,0,.074,.074,.05);
      egg(h,honey,0,0,.052*side,.029);
      for(let j=0;j<5;j++)egg(h,metal,.053*Math.sin(j*pi*.4),.053*Math.cos(j*pi*.4),.04*side,.009);
    }
  }
}
function vehicle(root,id){
  const road=id===0,van=id===1;
  const paint=new T.MeshPhysicalMaterial({color:[0xd33427,0x27aaa0,0xecaf32][id],clearcoat:1,metalness:.29,roughness:.24});
  const w=road?.835:.873,r=road?.32:van?.35:.436,top=road?.736:van?1.16:1.055;
  const f=road?1.27:van?1.35:1.346;
  box(root,ink,0,r+.069,0,3.85,.18,w*1.89,.085);
  box(root,paint,0,(top+r)/2,0,4.06,top-r,w*2,road?.194:.098);
  const roof=road?1.213:van?2.05:1.837;
  const left=road?-1.279:-1.967,edge=road?1.09:van?1.95:1.09;
  const L=left+(road?.71:.139),R=edge-(road?.636:van?.256:.371);
  const W=w-.063,h=roof-top;
  box(root,van?cream:road?paint:ink,(L+R)/2,roof,0,R-L+.14,.117,2*W,.082);
  box(root,glass,(L+R)/2,top+h/2,0,R-L,h,2*W-.058,.095);
  for(const [lo,hi] of [[edge,R],[left,L]]){
    const pane=box(root,glass,(lo+hi)/2,top+h/2,0,.067,Math.hypot(hi-lo,h),2*W-.05,.04);
    pane.rotation.z=-Math.atan2(hi-lo,h);
  }
  for(const i of signs){
    const side=i*W;
    const window=new T.Shape();
    window.moveTo(left,top);window.lineTo(edge,top);window.lineTo(R,roof);window.lineTo(L,roof);window.closePath();
    const pane=mesh(root,new T.ShapeGeometry(window),glass,0,0,side-i*.018);
    pane.material.side=T.DoubleSide;
    for(const a of [[left,L],[edge,R],[-.257,-.312],...(road?[]:[[-1.113,-1.12]])])
      link(root,van?cream:ink,[a[0],top,side],[a[1],roof,side],.043);
    box(root,van?cream:ink,(left+edge)/2,top,side,edge-left,.068,.102);
    box(root,metal,-.137,top-.134,w*i,.154,.036,.034);
    box(root,ink,0,r+.063,w*i,3.16,.086,.084);
    box(root,paint,edge-.241,top+.099,i*(w+.064),.186,.109,.195);
    // Window gaskets, hinges, cut lines and rocker panels.
    for(const x of (road?[-.53,.834]:[-1.075,-.26,.912])){
      const lower=r+.143;
      link(root,0x31272a,[x,top-.036,i*(w+.001)],[x-.046,lower,i*(w+.001)],.006);
    }
    link(root,ink,[left+.09,top+.05,side+i*.013],[edge-.075,top+.05,side+i*.013],.013);
    link(root,metal,[-.813,r+.146,i*(w+.004)],[.84,r+.146,i*(w+.004)],.012);
    box(root,ink,edge-.237,top+.096,i*(w+.061),.201,.122,.207);
    box(root,paint,edge-.18,top+.101,i*(w+.067),.121,.121,.208);
    box(root,metal,edge-.342,top+.1,i*(w+.067),.006,.085,.145);
    // Windshield wiper arms follow the rake of the front glass.
    const baseX=edge-.009,topX=T.MathUtils.lerp(edge,R,.22);
    link(root,ink,[baseX,top+.031,i*.372],[topX+.03,top+h*.22,.205+i*.416],.012);
    link(root,ink,[topX+.03,top+h*.22,i*.37-.048],[topX+.03,top+h*.22,.371+i*.37],.014);
    for(const j of signs){
      const x=f*j;
      wheel(root,x,r,i*(w-.008),r);
      const arch=mesh(root,new T.TorusGeometry(r+.044,.041,10,36,pi),road?paint:ink,x,r,w*i);
      arch.scale.z=1.57;
    }
    if(road){
      egg(root,paint,1.375,.65,.582*i,.667,.165,.25);
      egg(root,white,1.962,.624,.588*i,.095,.064,.179);
      box(root,cream,1.448,.74,.113*i,1,.013,.088);
      box(root,cream,-1.656,.735,.113*i,.547,.015,.088);
    }else{
      link(root,metal,[2,.84,.614*i],[2.061,.84,.614*i],.144);
      link(root,white,[2.056,.84,.614*i],[2.071,.84,.614*i],.111);
      box(root,rose,2.041,.608,.646*i,.03,.049,.145);
      box(root,ink,-.29,roof+.099,i*.528,2.47,.08,.056);
    }
    box(root,rose,-2.02,top-.155,.588*i,.072,.107,.3);
  }
  box(root,metal,0,.419,0,4.214,.11,w*2+.02,.046);
  for(const i of signs){
    box(root,ink,2.075*i,.41,0,.088,.161,.509,.014);
    box(root,i>0?white:0xf0be39,2.122*i,.41,0,.009,.128,.458,.003);
    for(let j=0;j<7;j++)box(root,ink,2.128*i,.41,-.153+j*.051,.005,.061,.023,.001);
    link(root,metal,[-1.968,.304,.585*i],[-2.12,.304,.585*i],.043);
    link(root,ink,[-2.117,.304,.585*i],[-2.126,.304,.585*i],.03);
  }
  box(root,ink,2.032,road?.53:.794,0,.071,road?.159:.303,.82);
  for(let i=-3;i<=3;i++)box(root,metal,2.076,road?.53:.794,i*.099,.012,road?.139:.253,.022);
  if(van){
    egg(root,honey,.131,roof+.207,0,1.75,.076,.357);
    for(const x of [-.75,.799]){
      box(root,ink,x,roof+.128,0,.06,.052,1.15);
      pipe(root,ink,.015,[x,roof+.134,-.366],[x,roof+.281,-.246],[x,roof+.29,.006],[x,roof+.277,.225],[x,roof+.134,.361]);
    }
    box(root,cream,0,top-.063,0,4.045,.108,w*2+.019);
  }else if(!road){
    box(root,ink,-.597,roof+.224,0,1.639,.243,1.36,.089);
    for(let i=-2;i<=2;i++)egg(root,white,.237,roof+.231,i*.217,.051,.078,.08);
    tor(root,ink,-2.086,.934,0,.343,.112).rotation.y=half;
    link(root,metal,[-2.12,.934,0],[-2.21,.934,0],.264);
  }
}
function bike(root){
  const a=[-.562,.372,0],b=[.562,.372,0],c=[-.052,.316,0],d=[-.187,.797,0],e=[.36,.777,0],f=[.406,.669,0];
  wheel(root,...a,.37,true);wheel(root,...b,.37,true);
  for(const [x,y] of [[a,c],[a,d],[c,d],[d,e],[e,f],[c,f]])link(root,teal,x,y,.024);
  for(const i of signs)link(root,rose,[b[0],b[1],.039*i],f,.017);
  link(root,metal,d,[-.22,.944,0],.019);
  egg(root,ink,-.198,.949,0,.122,.033,.078);
  link(root,metal,e,[.336,.892,0],.019);
  link(root,ink,[.336,.892,0],[.425,.911,0],.018);
  link(root,ink,[.425,.911,-.183],[.425,.911,.183],.015);
  for(const i of signs){
    const z=.194*i;
    pipe(root,ink,.019,[.422,.911,z],[.54,.867,z],[.533,.767,z],[.413,.751,z]);
    link(root,metal,[c[0],c[1],i*.034],[c[0]+i*.113,c[1]-.091*i,i*.042],.014);
    box(root,ink,c[0]+i*.113,c[1]-.091*i,i*.081,.075,.02,.073);
  }
  tor(root,metal,...c,.081,.011).position.z=.029;
  for(const i of signs)link(root,ink,[a[0],a[1]+i*.046,.029],[c[0],c[1]+i*.081,.029],.005);
  // A connected down-tube bottle cage, luggage straps, brake lines and derailleur.
  link(root,metal,[-.021,.403,0],[.146,.565,0],.038);
  link(root,teal,[.112,.531,0],[.165,.583,0],.028);
  for(const i of signs){
    pipe(root,ink,.006,[.111,.448,i*.019],[.052,.508,i*.049],[.001,.461,i*.042],[-.026,.404,0]);
    link(root,ink,[.092,.77,i*.031],[.092,.658,i*.031],.009);
    link(root,ink,[.244,.77,i*.031],[.244,.658,i*.031],.009);
    link(root,ink,[.514,.887,.19*i],[.553,.792,.194*i],.009);
    pipe(root,ink,.004,[.52,.89,.19*i],[.454,.864,.11*i],[.315,.788,.05*i],[.413,.63,.019*i]);
    box(root,rose,c[0]+i*.113,c[1]-.091*i,i*.118,.048,.01,.006,.002);
  }
  for(let j=0;j<4;j++)tor(root,metal,-.562,.372,.035+j*.007,.053-j*.007,.004);
  link(root,ink,[-.562,.372,.054],[-.528,.289,.054],.014);
  tor(root,metal,-.528,.289,.055,.027,.006);
  link(root,ink,[-.528,.262,.055],[c[0],c[1]-.081,.029],.004);
  for(let j=0;j<5;j++)link(root,metal,[c[0],c[1],.029],[c[0]+Math.cos(.4*pi*j)*.079,c[1]+Math.sin(.4*pi*j)*.079,.029],.007);
  box(root,honey,.167,.655,0,.199,.102,.083);
}
export function make(id){
  const root=new T.Group();
  if(id>=12)return hunter(id-12);
  if(id>=3&&id<8)return local(id-3);
  const tick=id<3?pet(root,id):id<11?vehicle(root,id-8):bike(root);
  const bounds=new T.Box3().setFromObject(root,true);
  const center=bounds.getCenter(new T.Vector3()),span=bounds.getSize(new T.Vector3());
  const scale=2/Math.max(span.y,span.x*.72);
  root.scale.setScalar(scale);root.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
  const mount=new T.Group();mount.add(root);
  return {mount,tick,height:span.y*scale};
}
