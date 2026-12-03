import * as THREE from 'three';

export const cityPets = [
  { id:'kofi',name:'Kofi',breed:'Ginger tabby',style:'Market apron',color:'#b85c35',fur:0xbf682f,light:0xfae0b6,mark:0x813a25,iris:0x9c9d51,
    cloth:0x578366,seam:0xd1bc82,trouser:0x302c35,shoe:0x3d241b,body:1,head:1,cat:true,
    lines:['Fresh mangoes just came in. Want me to save you one?','Two for you, and one for the walk home.'] },
  { id:'esi',name:'Esi',breed:'Tuxedo cat',style:'Racing jacket',color:'#798fbb',fur:0x242b39,light:0xf3e6d9,mark:0x342e45,iris:0xddad43,
    cloth:0x435682,seam:0xdb8b57,trouser:0x352f41,shoe:0x443748,body:.89,head:.96,cat:true,
    lines:['I saved us a table under the lights. Chess or Oware?','Give me one minute. I want to see how this round ends.'] },
  { id:'sena',name:'Sena',breed:'West African village dog',style:'Workwear jacket',color:'#b7864e',fur:0xb48653,light:0xf0d2a3,mark:0x624735,iris:0x9a6e40,
    cloth:0x356d7a,seam:0xd8b373,trouser:0x403a33,shoe:0x332621,body:1.03,head:.94,
    lines:['Park entrance? Take the next left. I’m going that way too.','Market Lane is quicker on foot when the bus queue gets long.'] },
  { id:'biscuit',name:'Biscuit',breed:'Floppy-eared spaniel mix',style:'Coffeehouse vest',color:'#ab7768',fur:0xe0bc8a,light:0xfff1d6,mark:0x693e2d,iris:0x9f693b,
    cloth:0x7d4843,seam:0xe7b67b,trouser:0x33453e,shoe:0x422d28,body:1.19,head:1.06,floppy:true,
    lines:['I can make that iced. Have you tried it with a little ginger?','I’ll bring it over when it’s ready. Go claim a seat in the shade.'] },
];

const m = (color, roughness=.81) => new THREE.MeshStandardMaterial({color,roughness});
const sphere = new THREE.SphereGeometry(1,32,20);
const box = new THREE.BoxGeometry(1,1,1);
const v = (x,y,z) => new THREE.Vector3(x,y,z);

function mesh(parent, geometry, material, x,y,z) {
  const node=new THREE.Mesh(geometry,material);
  node.position.set(x,y,z); node.castShadow=true;
  parent.add(node);
  return node;
}
function oval(parent,material,x,y,z,a,b,c) {
  const node=mesh(parent,sphere,material,x,y,z);
  node.scale.set(a,b,c);
  return node;
}
function block(parent,material,x,y,z,a,b,c) {
  const node=mesh(parent,box,material,x,y,z);
  node.scale.set(a,b,c);
  return node;
}
function curve(parent,material,points,radius) {
  const path=new THREE.CatmullRomCurve3(points.map(point=>v(...point)));
  return mesh(parent,new THREE.TubeGeometry(path,18,radius,6,false),material,0,0,0);
}
function earShape() {
  const outline=new THREE.Shape();
  outline.moveTo(-.12,-.04);
  outline.bezierCurveTo(-.14,.04,-.075,.23,-.045,.27);
  outline.bezierCurveTo(-.023,.296,.022,.28,.053,.22);
  outline.quadraticCurveTo(.125,.09,.125,-.045);
  outline.quadraticCurveTo(0,-.093,-.12,-.04);
  return new THREE.ExtrudeGeometry(outline,{depth:.025,bevelThickness:.029,bevelSize:.023,bevelSegments:4,curveSegments:10});
}
const ear = earShape();
const shoelaces = m(0xd7c6a0);
const dark = m(0x251e23,.57);
const eyeWhite = m(0xf8e7c5,.48);
const catchlight = new THREE.MeshBasicMaterial({color:0xfff6e9});
const bronze = new THREE.MeshStandardMaterial({color:0xc99d53,roughness:.43,metalness:.42});

function seamPanel(parent,materials,x,y,z,width,height) {
  const panel=block(parent,materials.cloth,x,y,z,width,height,.024);
  block(parent,materials.seam,x,y+height*.44,z+.014,width*.93,.009,.005);
  for(let i=0;i<5;i++) block(parent,materials.thread,x+width*(i-2)*.16,y-height*.43,z+.014,.014,.005,.005);
  return panel;
}
function textile(base) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff'; ctx.fillRect(0,0,128,128);
  for(let i=0;i<128;i+=4){
    ctx.fillStyle=i%12?'#d4d4d4':'#aaaaaa';ctx.fillRect(i,0,1,128);
    ctx.fillStyle='#eeeeee';ctx.fillRect(0,i+2,128,1);
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.repeat.set(3,2);
  return new THREE.MeshStandardMaterial({color:base,map,bumpMap:map,bumpScale:.012,roughness:.93});
}

export function createCityPet(pet) {
  const group=new THREE.Group(), hips=new THREE.Group(), head=new THREE.Group();
  const body=pet.body, headSize=pet.head;
  const fur=m(pet.fur), light=m(pet.light), mark=m(pet.mark), iris=m(pet.iris,.35);
  const cloth=textile(pet.cloth), seam=m(pet.seam), thread=m(pet.seam), trouser=m(pet.trouser), shoe=m(pet.shoe);
  const sleeve=pet.floppy?textile(0xb9a17e):cloth;
  thread.color.multiplyScalar(.67);
  const trim={cloth,seam,thread};
  const skin=m(pet.cat?0x9f6465:0x906157);
  const broad=pet.floppy?.31:.265;
  group.add(hips);
  const torso=mesh(hips,new THREE.LatheGeometry([
    [.12,-.3],[.208,-.276],[.242,-.215],[.241,-.044],[.259,.14],[.251,.235],[.205,.292],[.11,.321],[0,.324],
  ].map(([x,y])=>new THREE.Vector2(x,y)),32),cloth,0,1.084,0);
  torso.scale.set(body,1,.72);
  oval(hips,trouser,0,.825,0,.216*body,.13,.154);
  oval(hips,fur,0,1.389,0,.128,.16,.123);
  oval(hips,seam,0,1.371,.005,.147,.039,.127);
  const zip=curve(hips,thread,[[0,.825,.167],[0,1.017,.183],[0,1.22,.192],[0,1.326,.153]],.008);
  oval(hips,bronze,0,1.226,.197,.012,.022,.008);
  for(const sign of [-1,1]) {
    const chest=seamPanel(hips,trim,sign*.12*body,1.19,.158,.105,.08);
    chest.rotation.y=sign*.39;
    const hip=seamPanel(hips,trim,sign*.144*body,.965,.143,.11,.093);
    hip.rotation.y=sign*.44;
  }
  if(pet.id==='kofi'){
    zip.visible=false;
    const apron=textile(0xb18953);
    const bib=oval(hips,apron,0,1.096,.181,.176,.28,.031);
    bib.rotation.x=-.065;
    for(const sign of [-1,1])curve(hips,seam,[[sign*.128,1.014,.203],[sign*.108,1.249,.209],[sign*.082,1.381,.106]],.013);
    seamPanel(hips,{...trim,cloth:apron},0,1.035,.208,.235,.13);
    curve(hips,seam,[[-.233,.896,.052],[-.133,.895,.168],[0,.899,.194],[.133,.895,.168],[.233,.896,.052]],.012);
  }
  if(pet.id==='esi'){
    for(const sign of [-1,1]){
      curve(hips,seam,[[sign*.1,1.285,.16],[sign*.17,1.255,.17],[sign*.24,1.217,.105]],.016);
      curve(hips,seam,[[sign*.025,.845,.172],[sign*.102,.853,.174],[sign*.217,.865,.084]],.015);
    }
  }
  if(pet.floppy){
    for(const y of [.945,1.042,1.142,1.235]){
      curve(hips,thread,[[-.267,y,.083],[-.153,y+.022,.157],[0,y+.026,.192],[.153,y+.022,.157],[.267,y,.083]],.005);
    }
  }

  head.position.set(0,1.538,.018);
  head.scale.setScalar(headSize);hips.add(head);
  oval(head,fur,0,.129,-.015,broad,.274,.233);
  oval(head,pet.id==='esi'?light:fur,0,.008,.074,broad*.79,.174,.188);
  const ears=[];
  for(const sign of [-1,1]){
    const join=new THREE.Group();
    join.position.set(sign*(pet.floppy?.213:.181),pet.floppy?.236:.297,-.042);
    head.add(join); ears.push(join);
    if(pet.floppy){
      const outside=oval(join,mark,sign*.078,-.141,.025,.092,.211,.074);
      outside.rotation.z=sign*.23;
      oval(join,fur,sign*.097,-.163,.074,.059,.14,.036).rotation.z=sign*.26;
    }else{
      const outer=mesh(join,ear,fur,0,0,0);
      const inside=mesh(join,ear,skin,0,.017,.037);
      inside.scale.set(.63,.66,.45);
      if(!pet.cat){
        outer.scale.set(1,.82,.92);
        inside.scale.multiply(new THREE.Vector3(1,.82,.92));
      }
    }
  }
  const eyes=[];
  for(const sign of [-1,1]){
    const eye=new THREE.Group();
    eye.position.set(sign*.112,.175,.191);
    eye.rotation.y=sign*.26;head.add(eye);eyes.push(eye);
    oval(eye,mark,0,0,.001,.083,.059,.029);
    oval(eye,eyeWhite,0,.001,.013,.068,.047,.026);
    oval(eye,iris,sign*.007,0,.034,.036,.042,.011);
    oval(eye,dark,sign*.006,0,.044,pet.cat?.012:.023,.029,.006);
    oval(eye,catchlight,-.006,.015,.051,.008,.008,.003);
    curve(head,mark,[[sign*.056,.245,.198],[sign*.113,.261,.184],[sign*.168,.246,.16]],.014);
  }

  const muzzleDepth=pet.cat?.277:pet.floppy?.312:.409;
  const jaw=new THREE.Group();
  jaw.position.set(0,-.005,.16);head.add(jaw);
  oval(head,dark,0,.011,muzzleDepth-.018,.094,.041,.044);
  oval(jaw,light,0,-.007,muzzleDepth-.171,.093,.037,.064);
  if(!pet.cat)oval(head,fur,0,.069,.223,.121,.108,muzzleDepth-.19);
  oval(head,light,0,.056,muzzleDepth-.055,.135,.086,pet.cat?.095:.128);
  for(const sign of [-1,1]){
    oval(head,light,sign*.06,.049,muzzleDepth-.002,.076,.061,.067);
    for(let i=0;i<3;i++)oval(head,mark,sign*(.077+i*.015),.058+(i%2)*.016,muzzleDepth+.057-i*.005,.006,.006,.003);
    if(pet.cat){
      for(let i=0;i<3;i++)curve(head,light,[
        [sign*.107,.056,muzzleDepth+.043],[sign*.225,.064-i*.013,muzzleDepth+.017],[sign*(.353-i*.019),.088-i*.048,muzzleDepth-.046],
      ],.003);
      if(pet.id==='kofi')for(let i=0;i<3;i++)curve(head,mark,[
        [sign*(.243-i*.02),.194+i*.011,.079],[sign*(.235-i*.019),.171+i*.01,.114],[sign*(.213-i*.014),.156+i*.006,.134],
      ],.008);
    }
  }
  if(pet.id==='kofi'){
    for(const sign of [-1,1])curve(head,mark,[[sign*.085,.342,.081],[sign*.049,.324,.142],[sign*.03,.28,.167]],.012);
    curve(head,mark,[[0,.377,.048],[0,.337,.139],[0,.302,.172]],.008);
  }
  if(!pet.cat){
    oval(head,pet.floppy?mark:light,0,.136,.207,.036,.124,.023);
    if(pet.floppy)oval(head,mark,-.18,.084,.161,.067,.098,.05);
  }
  oval(head,pet.cat?skin:dark,0,.091,muzzleDepth+.036,.058,pet.cat?.024:.034,.037);
  oval(head,m(pet.cat?0xd29a91:0x625052,.48),-.013,.103,muzzleDepth+.066,.021,.006,.006);

  const arms=[],legs=[];
  for(const sign of [-1,1]){
    const arm=new THREE.Group();arm.position.set(sign*.247*body,1.29,-.008);hips.add(arm);
    const elbow=new THREE.Group();elbow.position.y=-.232;arm.add(elbow);
    oval(arm,sleeve,sign*.014,-.101,0,.078,.163,.085);
    oval(elbow,sleeve,0,-.062,.011,.069,.144,.074);
    oval(elbow,seam,0,-.171,.015,.069,.027,.072);
    oval(elbow,fur,0,-.206,.023,.071,.093,.071);
    for(let i=0;i<3;i++)oval(elbow,light,(i-1)*.031,-.253,.064,.022,.029,.022);
    arms.push({arm,elbow,sign});
    const trousers=sweptLeg(group,trouser,body);
    const foot=new THREE.Group();group.add(foot);
    oval(foot,shoe,0,.081,.078,.107,.079,.188);
    oval(foot,thread,0,.038,.083,.112,.036,.194);
    oval(foot,shoe,0,.123,.019,.076,.068,.105);
    for(let i=0;i<3;i++)curve(foot,shoelaces,[[-.044,.131,.091+i*.023],[0,.149,.091+i*.023],[.044,.131,.091+i*.023]],.004);
    legs.push({trousers,foot,sign});
  }
  const tail=new THREE.Group();
  tail.position.set(0,.856,-.143);hips.add(tail);
  const tailLength=pet.cat?.78:pet.floppy?.37:.59;
  const tailPath=[[0,0,0],[0,.10,-.32],[.031,tailLength*.61,-.47],[.099,tailLength*.87,-.418],[.157,tailLength,-.359]];
  curve(tail,fur,tailPath,.054);
  oval(tail,pet.cat&&pet.id==='kofi'?mark:fur,...tailPath.at(-1),.053,.056,.051);
  for(const point of pet.id==='kofi'?tailPath.slice(2,4):[]){
    oval(tail,mark,...point,.059,.029,.057).rotation.x=.19;
  }

  function pose({time=0,stride=0,gait=0,talk=0,gesture=0}={}) {
    const height=Math.sin(stride*2)*gait*.024;
    hips.position.y=height+Math.sin(time*2.1)*.008;
    hips.rotation.z=Math.sin(stride)*gait*.035;
    torso.rotation.y=Math.cos(stride)*gait*.045;
    head.rotation.set(-.015+Math.sin(time*2.6)*.024+talk*.04,Math.sin(time*1.3)*.065+gesture*.18,Math.sin(time*1.63)*.024);
    tail.rotation.y=Math.sin(time*(pet.cat?2.2:4.4)+.6)*(.23+gait*.21+gesture*.13);
    ears.forEach((item,i)=>{
      item.rotation.z=(i?1:-1)*(-.27+Math.sin(time*2.75+i*2)*(.045+gait*.055));
      item.rotation.x=Math.sin(time*2.2+i*3)*.052+talk*.11;
    });
    const blink=1-.94*Math.max(0,1-Math.abs((time%4.5)-3.2)*13);
    for(const eye of eyes)eye.scale.y=blink;
    jaw.rotation.x=talk*.42;
    jaw.position.y=-.005-talk*.024;
    for(const {arm,elbow,sign} of arms){
      const swing=Math.sin(stride)*gait*sign;
      arm.rotation.set(swing*.51-(sign>0?gesture*.76:0),0,sign*(.141+gesture*.10));
      elbow.rotation.x=-.18-Math.max(0,-swing)*.35-gesture*.31;
    }
    for(const {trousers,foot,sign} of legs){
      const phase=stride+(sign>0?Math.PI:0), x=sign*.126*body;
      const lift=Math.max(0,Math.cos(phase))*.115*gait, advance=Math.sin(phase)*.255*gait;
      const hip=v(x,.837+hips.position.y,0), knee=v(x*1.025,.467+lift*.38,advance*.46+.084);
      const ankle=v(x,.139+lift,advance);
      trousers(hip,knee,ankle);
      foot.position.set(x,lift,advance); foot.rotation.x=lift*2.5;
    }
  }
  pose();
  return {group,pose};
}

function sweptLeg(parent,material,body) {
  const bands=11,sides=18;
  const positions=new THREE.Float32BufferAttribute(new Float32Array((bands+1)*(sides+1)*3),3);
  const geometry=new THREE.BufferGeometry();
  const triangles=[];
  for(let band=0;band<bands;band++)for(let side=0;side<sides;side++){
    const a=band*(sides+1)+side,b=a+sides+1;
    triangles.push(a,a+1,b,b,a+1,b+1);
  }
  geometry.setAttribute('position',positions);geometry.setIndex(triangles);
  mesh(parent,geometry,material,0,0,0).frustumCulled=false;
  const segment=new THREE.CatmullRomCurve3([v(0,0,0),v(0,0,0),v(0,0,0)],false,'catmullrom');
  const pivot=v(0,0,0), normal=v(0,0,0);
  return (hip,knee,ankle)=>{
    segment.points[0].copy(hip).y+=.055;
    segment.points[1].copy(knee);
    segment.points[2].copy(ankle).y-=.009;
    for(let band=0;band<=bands;band++){
      const t=band/bands,w=.109-t*.033;
      segment.getPoint(t,pivot);segment.getTangent(t,normal);
      for(let side=0;side<=sides;side++){
        const angle=side/sides*Math.PI*2,z=Math.sin(angle)*w;
        positions.setXYZ(band*(sides+1)+side,pivot.x+Math.cos(angle)*w*body,pivot.y+normal.z*z,pivot.z-normal.y*z);
      }
    }
    positions.needsUpdate=true;geometry.computeVertexNormals();
  };
}
