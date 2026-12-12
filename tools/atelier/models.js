import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export const labels=['Clementine','Biscuit','Pip','Yara','Kofi','June','Naomi','Luca','Alba 66','Orbit','Sierra','Switchback'];
export const notes=['Ginger tabby','Fawn pug','Capuchin','Ceramicist','Radio host','Messenger','Botanist','Photographer','Electric roadster','Surf wagon','Trail 4×4','Gravel bike'];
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
function eye(p,x,y,z,r){
  egg(p,0x30221e,x,y,z,r*1.14,r*1.2,r*.64);
  egg(p,ink,x,y,z+.26*r,r*.81,r*.98,r*.6);
  egg(p,white,x-.27*r,y+.44*r,z+.78*r,.23*r);
}
function pet(root,id){
  const cat=id===0,dog=id===1,monkey=id===2;
  const fur=[0xe28a36,0xd1a06a,0x50281e][id],dark=[0x883d24,0x382528,0x301a1a][id];
  const face=cat?cream:dog?0x563b35:0xefad7f;
  const head=group(root,0,monkey?1.27:1.12,.34);
  egg(root,fur,0,.61,-.12,.46,.51,.63);
  egg(root,monkey?0xab6339:cream,0,.59,.185,.352,.447,.378);
  egg(head,fur,0,0,0,.581,.489,.482);
  const tail=group(root,.12,.53,-.54);
  if(dog)tor(tail,fur,.23,.22,-.12,.174,.07);
  else{
    pipe(tail,fur,.072,[0,0,0],[.38,.08,-.34],[.66,.52,-.31],[.88,.81,-.26],[.82,1.17,-.2]);
    egg(tail,cream,.82,1.17,-.2,.075,.124,.076);
    if(cat)for(let i=0;i<3;i++)egg(tail,dark,.875-.018*i,.83+.105*i,-.26+.019*i,.076,.032,.076);
  }
  for(const i of signs){
    if(cat){
      const ear=group(head,i*.355,.347,0);ear.rotation.z=-i*.36;
      mesh(ear,new T.ConeGeometry(.211,.464,24),fur,0,.097,0).scale.z=.59;
      mesh(ear,new T.ConeGeometry(.13,.298,24),0xd67a68,0,.09,.056).scale.z=.58;
      for(let k=0;k<3;k++){
        egg(head,dark,i*(.14+.072*k),.362-.041*k,.27,.031,.082,.067).rotation.z=i*.39;
        pipe(head,0xffe8bc,.005,[i*.192,-.15,.521],[i*.39,-.13-.058*k,.5],[i*.653,-.124-.089*k,.462]);
      }
    }else if(dog){
      egg(head,dark,i*.481,.173,.056,.171,.262,.19).rotation.z=i*.52;
      egg(head,dark,i*.201,.003,.4,.168,.178,.101);
      pipe(head,0x9f7148,.024,[i*.287,.226,.351],[i*.123,.292,.389],[0,.242,.422]);
    }else{
      egg(head,fur,i*.55,0,-.025,.19,.205,.113);
      egg(head,face,i*.58,0,.022,.133,.139,.084);
      egg(head,face,i*.177,.024,.322,.267,.291,.138);
      egg(head,dark,i*.071,.478,.103,.112,.128,.14).rotation.z=i*.39;
    }
    eye(head,i*.208,.026,dog?.486:.449,dog?.112:.093);
    egg(head,face,i*.099,-.147,.436,.168,.146,.115);
    if(monkey){
      pipe(root,fur,.099,[i*.333,.842,.092],[i*.53,.59,.198],[i*.424,.39,.497]);
      egg(root,face,i*.404,.37,.499,.102,.095,.13);
    }else{
      egg(root,fur,i*.237,.39,.315,.143,.36,.144);
      egg(root,cream,i*.242,.124,.37,.158,.117,.207);
      for(let n=-1;n<=1;n++)egg(root,cream,i*.243+n*.073,.084,.522,.061,.065,.074);
    }
    egg(root,fur,i*.329,.335,-.265,.235,.285,.314);
    if(monkey)pipe(root,fur,.117,[i*.272,.379,-.206],[i*.35,.184,.018],[i*.363,.117,.247]);
    egg(root,monkey?face:fur,i*.366,.125,monkey?.31:-.24,.159,.126,.269);
  }
  egg(head,cat?0xbd6057:ink,0,-.092,.555,dog?.133:.077,.061,.044);
  pipe(head,dark,.011,[-.136,-.207,.522],[0,-.236,.538],[.136,-.207,.522]);
  if(dog)egg(head,0xf2928a,.023,-.274,.485,.084,.092,.056);
  tor(root,cat?teal:dog?rose:honey,0,.815,.203,.385,.055).rotation.x=half;
  egg(root,honey,0,.754,.599,.084,.089,.025);
  return t=>{tail.rotation.z=Math.sin(t*2.4)*.148;head.rotation.z=Math.sin(t*1.05)*.091;head.rotation.y=.16*Math.sin(t*1.64);};
}

function person(root,id){
  const [skin,hair,cloth,leg,accent]=[
    [0x87462d,0x271923,0xf6b032,0x21424d,0x14a99a],
    [0x5b3026,0x241e24,0x42377d,0x29303e,0xff7840],
    [0xe8a377,0x40241e,0x077776,0x293749,0xfd6c37],
    [0x9b5735,0x291926,0xc65b45,0x5e372d,0xffd179],
    [0xb87c5c,0xe7dee0,0x2962a3,0x36303b,0xf58d2a]
  ][id];
  const torso=group(root,0,.89,0),head=group(torso,0,.803,.022);
  box(torso,cloth,0,.282,0,.54,.55,.33,.135);
  link(torso,skin,[0,.453,0],[0,.739,0],.087);
  tor(torso,accent,0,.517,0,.125,.038).rotation.x=half;
  egg(head,skin,0,0,0,.219,.267,.206);
  egg(head,hair,0,.092,-.04,.228,.203,.213);
  egg(head,skin,0,-.029,.199,.039,.042,.047);
  pipe(head,0x582927,.008,[-.063,-.104,.181],[.001,-.122,.19],[.061,-.092,.182]);
  for(const i of signs){
    egg(head,skin,.215*i,-.008,0,.042,.064,.046);
    eye(head,.082*i,.013,.188,.021);
    pipe(head,hair,.012,[i*.042,.064,.197],[i*.086,.075,.186],[i*.129,.066,.157]);
    if(id===0||id===3)tor(head,accent,i*.222,-.094,.01,.043,.008);
    if(id===1||id===4)tor(head,id===4?ink:metal,.085*i,0,.216,.065,.008);
    const x=i*.14;
    link(root,leg,[x*.91,.932,0],[x,.51,.009],.133,.116);
    link(root,leg,[x,.56,0],[x*1.26,.149,0],.117,.092);
    box(root,cream,x*1.26,.054,.045,.214,.098,.361,.046);
    box(root,id===2?accent:leg,x*1.26,.139,.042,.203,.162,.349,.076);
    for(let k=0;k<3;k++)box(root,white,x*1.26,.205-k*.01,.057+k*.041,.121,.014,.018);
    const arm=group(torso,i*.257,.415,0);
    egg(arm,cloth,0,0,0,.091,.097,.109);
    link(arm,cloth,[0,0,0],[i*.088,-.293,.022],.102,.083);
    egg(arm,cloth,i*.088,-.287,.022,.084);
    link(arm,skin,[i*.088,-.29,.021],[i*.074,-.509,.153],.069,.051);
    egg(arm,skin,i*.073,-.535,.169,.061,.089,.072);
    egg(arm,skin,i*.034,-.517,.202,.029,.05,.027);
    tor(arm,i===1?accent:metal,i*.079,-.462,.121,.055,.016).rotation.x=1.075;
  }
  if(id===1||id===4)box(head,ink,0,0,.219,.05,.017,.01);
  if(id===0||id===3){
    for(let j=0;j<30;j++){
      const a=j*2.4,u=.147+.06*Math.cos(j);
      egg(head,hair,Math.sin(a)*u,.166+.071*Math.cos(j),Math.cos(a)*u-.062,.086);
    }
    if(!id){
      egg(head,hair,0,.348,-.075,.17,.178,.161);
      tor(head,accent,0,.245,-.06,.162,.023).rotation.x=half;
      box(torso,leg,0,.209,.171,.366,.493,.054,.035);
      box(torso,0x345869,0,.223,.206,.223,.154,.033,.022);
      for(const i of signs)link(torso,leg,[.13*i,.37,.18],[.171*i,.544,.058],.031);
    }else{
      egg(head,0xb58846,0,.211,-.01,.418,.031,.392);
      egg(head,0xd7a45a,0,.261,-.01,.266,.127,.235);
      tor(head,leg,0,.24,-.01,.244,.023).rotation.x=half;
      for(let k=0;k<7;k++)egg(torso,0x549749,.362+.068*Math.sin(k*2.4),-.01+.096*Math.cos(k),.25,.047,.121,.032).rotation.z=k;
      link(torso,0xdd8146,[.367,-.22,.22],[.367,-.081,.22],.069,.101);
    }
  }else if(id===1){
    egg(head,hair,0,.205,-.014,.24,.146,.227);
    const band=tor(head,ink,0,.066,-.019,.276,.023);band.scale.y=1.16;
    for(const a of signs)egg(head,accent,.247*a,.014,0,.058,.111,.098);
    for(let j=0;j<6;j++)box(torso,accent,.045*j-.11,.32,.173,.026,.06+.14*Math.abs(Math.sin(j)),.021);
  }else{
    egg(head,id===2?accent:leg,0,.207,0,.241,.111,.236);
    egg(head,id===2?accent:leg,0,.159,.191,.236,.026,.191);
    if(id===2){
      box(torso,accent,0,.207,-.244,.53,.66,.28,.064);
      link(torso,ink,[-.149,.524,.132],[.228,.085,.17],.026);
      box(torso,accent,.16,.12,.201,.245,.18,.096,.03);
    }else{
      egg(head,hair,0,-.14,.132,.15,.095,.068);
      box(torso,ink,0,.21,.216,.305,.204,.123,.027);
      for(const i of signs)link(torso,ink,[i*.106,.536,.09],[i*.124,.23,.236],.013);
      for(const [c,z,r] of [[metal,.282,.097],[ink,.309,.088],[glass,.331,.065]])link(torso,c,[0,.216,z],[0,.216,z+.029],r);
    }
  }
  return t=>{head.rotation.y=Math.sin(t*.85)*.18;torso.rotation.z=.023*Math.sin(t*1.3);};
}

function wheel(p,x,y,z,r,bike=false){
  const hub=group(p,x,y,z),width=bike?.026:r*.33;
  tor(hub,ink,0,0,0,r-width/2,width/2);
  tor(hub,metal,0,0,0,r-width*.86,bike?.008:.023);
  const count=bike?20:10;
  for(let i=0;i<count;i++){
    const a=i*pi*2/count;
    link(hub,bike?metal:0xbdb4a8,[0,0,0],[(r-width*.84)*Math.cos(a),(r-width*.84)*Math.sin(a),0],bike?.0028:.022);
  }
  link(hub,ink,[0,0,-width*.59],[0,0,width*.59],r*.17);
  if(!bike){
    link(hub,ink,[0,0,-.086],[0,0,.086],r*.93);
    for(const side of signs){
      const h=group(hub,0,0,side*.098);
      tor(h,cream,0,0,0,r*.726,.017);
      tor(h,metal,0,0,0,r*.597,.025);
      for(let i=0;i<7;i++){
        const a=i*pi*2/7;
        link(h,metal,[0,0,0],[r*.56*Math.cos(a),r*.56*Math.sin(a),0],.038,.026);
      }
      egg(h,ink,0,0,0,.074,.074,.05);
      egg(h,honey,0,0,.04*side,.029);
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
    box(root,metal,0,.419,0,4.214,.11,w*2+.02,.046);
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
  link(root,cream,[-.025,.444,0],[.062,.553,0],.046);
  box(root,honey,.167,.655,0,.199,.102,.083);
}
export function make(id){
  const root=new T.Group();
  const tick=id<3?pet(root,id):id<8?person(root,id-3):id<11?vehicle(root,id-8):bike(root);
  const bounds=new T.Box3().setFromObject(root);
  const center=bounds.getCenter(new T.Vector3()),span=bounds.getSize(new T.Vector3());
  const scale=2/Math.max(span.y,span.x*.72);
  root.scale.setScalar(scale);root.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
  const mount=new T.Group();mount.add(root);
  return {mount,tick,height:span.y*scale};
}
