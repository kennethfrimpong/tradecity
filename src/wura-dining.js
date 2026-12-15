import {openingSoon} from './accra-brand-catalog.js';
import {openingFrontage} from './opening-frontage.js';
import * as T from 'three';
import {waakyeDoorway as door,waakyeShop} from './district.js';
import {shopServiceArea} from './shop-reach.js';
import {tables,places} from './wura-tables.js';
import {interior,diningRoom} from './wura-interiors.js';
import {portion} from './wura-food.js';

// A polished stone with long mineral bands. The same slab is cut for the portals,
// dining tables and service ledge. World-space UVs keep the grain continuous.
function limestone(){
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d'),pic=ctx.createImageData(512,512);
  let seed=5;
  for(let i=0;i<512*512;i++){
    const x=i%512*Math.PI/256,y=(i>>9)*Math.PI/256;
    const band=y*8+Math.sin(x*2+y*3)*.33+Math.sin(5*x+y)*.2;
    seed=seed*16807%2147483647;
    const l=seed/2147483647*12-8-15*Math.pow(Math.abs(Math.sin(band)),26)+4*Math.cos(band*3);
    pic.data.set([236+l,219+l,198+l,255],4*i);
  }
  ctx.putImageData(pic,0,0);
  const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshStandardMaterial({map,roughness:.55,emissive:0x24190e});
  mat.userData.uvScale=.41;
  return mat;
}
function lettering(text,small=false,ink='#fff3da'){
  const canvas=document.createElement('canvas');
  canvas.width=1536;canvas.height=256;
  const c=canvas.getContext('2d');
  c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';
  c.font=small?'600 114px sans-serif':'normal 196px Georgia,serif';
  c.fillText(text,768,139,1500);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
}

export function buildWura(b,scene,logo){
  const {box,mesh,block,wall,cylinder,line,ellipsoid}=b;
  const flat={shadow:false},stone=limestone();
  const finish=(color,roughness=.52,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const lacquer=finish(0xbb0923,.31),oxblood=finish(0x600e1d,.42),velvet=finish(0xa71c34,.83);
  velvet.side=T.DoubleSide;
  const brass=finish(0xe7ac60,.33,.56),bronze=finish(0x553122,.4,.42);
  const wood=finish(0x603420,.68),espresso=finish(0x271417),china=finish(0xfff6e8,.26);
  const glow=new T.MeshBasicMaterial({color:0xffdf9e,toneMapped:false});
  const glass=new T.MeshStandardMaterial({color:0xffefdc,roughness:.15,transparent:true,opacity:.095,depthWrite:false});
  const name=lettering('Waakye Wura');
  function lamp(x,y,z,intensity,radius){
    const light=new T.PointLight(0xffdfb7,intensity,radius,1.72);
    light.position.set(x,y,z);scene.add(light);
  }
  const trim=(x,y,z,w,h,d,m)=>box(x,y,z,w,h,d,m,flat);
  const sign=(x,y,z,w,mat)=>mesh(new T.PlaneGeometry(w,w/6),mat,x,y,z,flat);
  const rim=(x,y,z,r,thick,mat)=>mesh(new T.TorusGeometry(r,thick,6,32),mat,x,y,z,{shadow:false,rotation:[Math.PI/2,0,0]});

  // A taller colonnade meets the existing adjoining shop walls. Keep the same
  // clear doorway and an unobstructed view through both dining room windows.
  for(const x of [-5.12,5.62])wall(x,2.26,-2.60,.27,4.52,10.58,stone);
  wall(.25,2.26,-7.89,10.86,4.52,.26,stone);
  wall(.25,4.40,-2.51,11,.24,10.98,espresso);
  wall(.25,4.34,2.71,11.03,1.58,.52,stone);
  trim(.25,5.12,2.75,11.15,.1,.6,brass);
  trim(.25,4.28,3,10.58,1.32,.12,lacquer);
  for(let i=-37;i<=37;i++){
    const x=.25+i*.14;
    if(Math.abs(i)>21)trim(x,4.28,3.07,.06,1.32,.05,oxblood);
  }
  sign(.45,4.28,3.105,5.24,name);
  if(logo){
    logo.emissiveMap=logo.map;logo.emissive.set(0xaaaaaa);
    for(const s of [-1,1]){
      const x=.25+4.03*s;
      trim(x,4.26,3.135,1.03,1.03,.07,brass);
      mesh(new T.PlaneGeometry(.96,.96),logo,x,4.26,3.18,flat);
    }
  }
  for(const [a,d] of [[-5.23,-4.52],[-1.64,door.left],[door.right,2.52],[5,5.74]]){
    const x=(a+d)/2;
    wall(x,1.82,door.z,d-a,3.64,.47,stone);
    trim(x,.23,2.94,d-a,.46,.05,bronze);
    trim(x,2.03,2.965,.11,1.65,.11,brass);
    trim(x,2.03,3.03,.067,1.42,.04,glow);
  }
  for(const [a,d] of [[-4.52,-1.64],[2.52,5]]){
    const x=(a+d)/2;
    wall(x,.19,door.z,d-a,.38,.42,oxblood);
    trim(x,1.95,door.z,d-a,3.14,.022,glass);
    block(x,door.z,d-a,.12,.38,3.6,true);
    for(const xx of [a,x,d])trim(xx,1.95,2.86,.05,3.16,.06,brass);
    for(const y of [.42,2.82,3.48])trim(x,y,2.86,d-a,.048,.08,brass);
    for(const s of [-1,1])mesh(new T.TorusGeometry((d-a)*.25,.018,5,24,Math.PI),brass,x+s*(d-a)*.25,2.82,2.86,flat);
  }
  for(const x of [door.left,door.right])trim(x,1.78,2.8,.064,3.56,.36,brass);
  box(.45,3.39,3.56,5.84,.26,1.87,oxblood);
  trim(.45,3.37,4.52,5.9,.08,.06,brass);
  for(let i=-10;i<=10;i++)trim(.45+i*.272,3.237,3.55,.21,.05,1.78,wood);
  for(const x of [-1.72,2.62]){
    line([x,4.82,3.02],[x,3.47,4.39],.024,brass);
    trim(x,3.2,3.58,.041,.032,1.62,glow);
  }
  lamp(.45,3.06,3.64,13,6.4);
  if(openingSoon(waakyeShop.id)){
    openingFrontage(b,{x:(door.left+door.right)/2,z:door.z+.04,width:door.right-door.left,height:3.52,
      colour:oxblood,trim:brass,metal:espresso,brand:waakyeShop.id});
    // Back the display windows so the closed restaurant never appears to be serving.
    for(const [x,w] of [[-3.08,2.88],[3.76,2.48]])trim(x,1.96,door.z-.05,w,3.16,.025,oxblood);
    return ()=>{};
  }
  // Delivery plaque sits flush with the window apron, out of the sightline.
  trim(3.76,.66,2.95,2.14,.42,.064,oxblood);
  const area=shopServiceArea(waakyeShop);
  if(area)sign(3.76,.66,2.99,2.04,lettering(area.scope==='global'?'Worldwide':area.name+' delivery only',true));
  const room=diningRoom(location.search);
  const design=room==='classic'?null:interior(b,room,{stone,brass,bronze,glow,lacquer,china,espresso,oxblood});
  if(!design){
    trim(.25,-.046,-2.5,10.68,.102,10.66,stone);
    for(let i=-4;i<=4;i++)trim(.25+1.1*i,.006,-2.52,.012,.002,10.45,bronze);
    for(let i=-4;i<=4;i++)trim(.25,.006,-2.5+i*1.1,10.52,.002,.012,bronze);
    for(const s of [-1,1]){
      trim(.45+s*1.04,.01,-.4,.038,.004,6.36,brass);
      trim(.45+s*1.11,.01,-.4,.014,.004,6.36,bronze);
      const x=s<0?-4.94:5.44;
      trim(x,.64,-2.6,.083,1.28,10.2,wood);
      for(let i=0;i<67;i++)trim(x-s*.056,.68,2.4-i*.15,.047,1.2,.068,bronze);
      trim(x-s*.075,1.32,-2.6,.06,.041,10.2,glow);
      for(let i=0;i<4;i++){
        const z=1.09-i*2.3;
        trim(x-s*.06,2.71,z,.1,2.5,2.13,oxblood);
        // Radiating brass threads fan out like the veins on a folded leaf.
        for(let j=-7;j<=7;j++)line([x-s*.13,1.56,z],[x-s*.13,3.8-.018*j*j,z+.138*j],.011,brass,flat);
        ellipsoid(x-s*.16,2.4,z,.115,.18,.18,glow,flat);
      }
    }
    // Steam rising above a bowl inspired the varying height of these oval ribs.
    for(let i=0;i<19;i++){
      const t=i/18,r=1.01+t*1.23,y=3.5+.58*Math.sin(t*Math.PI*1.16);
      const hoop=new T.TorusGeometry(r,.035,6,64).scale(1,1.68,1);
      mesh(hoop,i%6===0?glow:brass,.35,y,-1.16,{rotation:[Math.PI/2,0,0],shadow:false});
    }
    for(const x of [-1.9,2.6])for(const z of [-2,0])line([x,3.2,z],[x,4.29,z],.011,bronze,flat);
    for(let i=-18;i<=18;i++)trim(.25+i*.28,4.21,-2.55,.165,.14,10.44,wood);
  }
  const padding=design?.chairs??velvet;
  const shade=document.createElement('canvas');shade.width=shade.height=96;
  const ctx=shade.getContext('2d'),soft=ctx.createRadialGradient(48,48,5,48,48,47);
  soft.addColorStop(0,'#230e05ad');soft.addColorStop(.53,'#1b070648');soft.addColorStop(1,'#1b070600');
  ctx.fillStyle=soft;ctx.fillRect(0,0,96,96);
  const contact=new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false});
  const shadow=(x,z,w,d)=>mesh(new T.PlaneGeometry(w,d),contact,x,.017,z,{rotation:[-Math.PI/2,0,0],shadow:false});
  for(const {x,z,number} of tables){
    shadow(x,z,2.05,2.45);
    cylinder(x,.38,z,.08,.12,.72,brass,flat,20);
    cylinder(x,.04,z,.32,.36,.06,bronze,flat,32);
    cylinder(x,.746,z,.575,.575,.084,stone,{},40);
    rim(x,.751,z,.577,.013,brass);
    block(x,z,1.17,1.04,0,.8,true);
    for(const s of [-1,1]){
      const zz=z+s*.76;
      shadow(x,zz,1.3,1.3);
      cylinder(x,.44,zz,.29,.27,.125,room==='palm'?velvet:padding,{},24);
      if(room==='palm')rim(x,.495,zz,.289,.006,china);
      rim(x,.403,zz,.278,.009,brass);
      if(design){
        const start=-1.18+(s<0?Math.PI:0);
        for(let j=0;j<=12;j++){
          const a=start+2.36*j/12;
          line([x+.284*Math.sin(a),.452,zz+.284*Math.cos(a)],
            [x+.31*Math.sin(a),.922,zz+.31*Math.cos(a)],.014,padding,flat);
        }
        mesh(new T.TorusGeometry(.31,.011,6,40,2.36).rotateZ(-1.18),brass,x,.921,zz,
          {rotation:[Math.PI/2,0,s*Math.PI/2],shadow:false});
      }
      mesh(new T.CylinderGeometry(.31,.28,.49,22,1,true,-1.18+(s<0?Math.PI:0),2.36),
        padding,x,.677,zz,{rotation:[0,0,0]});
      for(const dx of [-.18,.18])for(const dz of [-.16,.16])line([x+dx,.39,zz+dz],[x+dx*1.15,0,zz+dz*1.2],.02,brass);
      block(x,zz,.57,.54,0,.94);
      const p=places[(number-1)*2+Number(s>0)];
      if(!p.resident)b.seat(p.x,p.y,p.z,p.facing,p.label,p.place);
      cylinder(x,.802,z+s*.31,.176,.145,.027,china,flat,24);
      rim(x,.816,z+s*.31,.173,.004,brass);
      for(const dx of [-.216,.216])trim(x+dx,.805,z+s*.31,.021,.013,.215,brass);
      // Folded napkin, ring and stemware are kept outside the reach of the seated rig.
      trim(x-s*.27,.8,z+s*.32,.07,.013,.17,room==='palm'?velvet:oxblood);
      trim(x-s*.27,.809,z+s*.32,.078,.006,.027,brass);
      // Glasses move with the diners' hands. The service layer places them
      // on these coasters when they aren't raised for a toast.
      cylinder(x-s*.288,.797,z+s*.144,.057,.058,.011,bronze,flat,18);
    }
    cylinder(x,.817,z,.075,.08,.05,brass,flat);
    cylinder(x,.891,z,.047,.055,.113,glow,flat);
    rim(x,.954,z,.047,.005,brass);
    // A small bud vase to one side of the table lamp.
    cylinder(x+.16,.89,z,.036,.076,.19,china,flat,20);
    for(let j=-2;j<=2;j++){
      const dx=x+.16+j*.029,dz=z+.035*Math.cos(3*j),h=1.13-.02*Math.abs(j);
      line([x+.16,.932,z],[dx,h,dz],.004,wood,flat);
      ellipsoid(dx,h,dz,.036,.031,.031,j%2?lacquer:oxblood,flat);
      ellipsoid(dx,h+.02,dz,.022,.019,.023,velvet,flat);
    }
    if(design)design.pendant(x,z);
    else{
      line([x,4.26,z],[x,2.21,z],.012,brass);
      cylinder(x,2.235,z,.14,.28,.2,brass,flat,32);
      ellipsoid(x,2.12,z,.173,.137,.173,glow,flat);
    }
  }
  const lightPower=room==='palm'?17:room==='gallery'?14:room==='ember'?7:10;
  lamp(-2.7,2.64,-.64,lightPower,6);lamp(3.1,2.64,-.65,lightPower,6);


  // The chef works behind the same counter the guest can reach from the street.
  shadow(.7,-4.91,8.92,1.62);
  box(.7,.47,-5.31,6.4,.94,1.29,oxblood);
  box(.7,.96,-5.31,6.61,.098,1.37,stone);
  if(!design){
    for(let i=0;i<68;i++)trim(-2.44+i*.094,.523,-4.65,.054,.767,.064,lacquer);
    for(const y of [.11,.87])trim(.7,y,-4.609,6.41,.035,.043,brass);
    trim(.7,.916,-4.62,6.41,.017,.032,glow);
  }
  block(.70,-5.31,6.53,1.38,0,1.04,true);
  for(let i=0;i<6;i++){
    const x=-1.92+i*.93;
    const bowl=[[0,0],[.195,0],[.259,.028],[.289,.059],[.34,.146],[.32,.146],[.267,.079],[0,.071]];
    mesh(new T.LatheGeometry(bowl.map(p=>new T.Vector2(...p)),32),bronze,x,1.009,-5.2,flat);
    for(const s of [-1,1])rim(x+s*.336,1.14,-5.2,.055,.009,brass);
    rim(x,1.061,-5.2,.284,.008,brass);
    rim(x,1.147,-5.2,.338,.017,brass);
    const serving=portion(['rice-1','egg','plantain','spaghetti','wele','gari'][i],false);
    const bounds=new T.Box3().setFromObject(serving);
    serving.scale.multiplyScalar(.51/Math.max(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z));
    serving.rotation.y=(i%3-1)*.19;
    serving.position.set(x,1.11,-5.2);scene.add(serving);
  }
  for(let i=0;i<7;i++)cylinder(3.33,1.039+i*.023,-5.29,.178,.14,.034,china,flat,24);
  if(design){
    if(room!=='palm')sign(.42,2.73,-7.27,room==='gallery'?2.69:3.64,room==='gallery'?lettering('Waakye Wura',false,'#930b1b'):name);
  }else{
    for(const x of [-3.29,4.1]){
      trim(x,2.3,-7.61,1.39,3.66,.2,wood);
      for(let i=0;i<5;i++){
        const y=1.06+.56*i;
        trim(x,y,-7.38,1.4,.063,.45,brass);trim(x,y-.04,-7.31,1.32,.02,.11,glow);
        for(let j=-1;j<=1;j++){
          const h=.21+.083*((j+1+i)%3);
          cylinder(x+j*.39,y+h*.5+.034,-7.35,.103,.116,h,j?china:lacquer,flat,14);
          cylinder(x+j*.39,y+h+.048,-7.35,.115,.115,.029,brass,flat);
        }
      }
    }
    trim(.42,2.85,-7.66,5.62,2.83,.1,oxblood);
    sign(.42,2.78,-7.58,4.01,name);
    trim(.42,2.3,-7.54,3.12,.023,.06,brass);
  }
  trim(.42,.78,-7.29,8.71,.132,.78,stone);
  trim(.42,.38,-7.36,8.61,.76,.58,wood);
  for(const x of [-2.22,-1.51,2.35,3.09]){
    cylinder(x,1,-7.23,.238,.213,.32,bronze,flat,28);
    cylinder(x,1.174,-7.23,.25,.26,.037,brass,flat,28);
    cylinder(x,1.216,-7.23,.047,.067,.063,bronze,flat);
  }
  for(const x of [-1.87,-1.35,2.2,2.72]){
    line([x,4.19,-5.14],[x,2.48,-5.14],.012,bronze);
    cylinder(x,2.44,-5.14,.063,.186,.22,brass,flat,24);
    cylinder(x,2.32,-5.14,.165,.126,.049,glow,flat,24);
  }
  lamp(.58,2.84,-4.64,18,9);
  // Single transparent draw call for drifting wisps across the hot pass.
  const points=new T.BufferGeometry(),coords=new Float32Array(3*30);
  points.setAttribute('position',new T.BufferAttribute(coords,3));
  const steam=new T.Points(points,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying float a;void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      a=sin(clamp((position.y-1.22)/.59,0.,1.)*3.14);
      gl_Position=projectionMatrix*p;gl_PointSize=clamp(100./-p.z,2.,72.);
    }`,
    fragmentShader:`varying float a;void main(){
      gl_FragColor=vec4(1.,.95,.86,.18*a*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5))));
    }`
  }));
  steam.frustumCulled=false;scene.add(steam);
  let time=0;
  return (dt,player)=>{
    steam.visible=Math.abs(player.x)<8&&player.z<7&&player.z>-9;
    if(!steam.visible)return;
    time+=dt;
    for(let i=0;i<30;i++){
      const f=(i*.227+time*.52)%1;
      coords[i*3]=-1.92+i%6*.93+Math.sin(i+time*3)*(.06+.108*f);
      coords[i*3+1]=1.22+.59*f;
      coords[i*3+2]=-5.2+.063*Math.cos(i*2+time);
    }
    points.attributes.position.needsUpdate=true;
  };
}
