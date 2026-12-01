import * as THREE from 'three';

const profiles = {
  tradecity: { sky:'#e7c793', base:'#d3a66c', plant:'#52836a', water:'#519494', plaster:['#dc926c','#ecbd80','#ae7058','#809182','#edd8a4'], title:'MANGO JUNCTION', density:.53, rise:3, river:'coast' },
  lagos: { sky:'#a8ccc1', base:'#af997f', plant:'#417662', water:'#327c83', plaster:['#efc996','#c88164','#d39665','#869b91','#e6dac0'], title:'LAGOS', density:.85, rise:10, river:'coast' },
  london: { sky:'#c0cbd5', base:'#aaa58e', plant:'#517960', water:'#5b8a9d', plaster:['#b17a61','#bb8c6d','#e5d2b5','#a67f70','#cfbfb0'], title:'LONDON', density:.84, rise:3, river:'crossing' },
  'new-york': { sky:'#a0baca', base:'#a89b8c', plant:'#40745f', water:'#416d89', plaster:['#987f6c','#778d9e','#dac5a8','#ae8475','#9faeb4'], title:'NEW YORK', density:.97, rise:18, river:'crossing' },
};
export const modelCities = Object.keys(profiles);
const randomizer = seed => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};

function printedLabel(value, ink, background) {
  const canvas = Object.assign(document.createElement('canvas'), { width:512, height:96 });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = background;
  ctx.fillRect(0,0,512,96);
  ctx.strokeStyle = '#f3e5cc';
  ctx.lineWidth = 2;
  ctx.strokeRect(9,9,494,78);
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '750 37px sans-serif';
  ctx.fillText(value,256,51);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({map:texture});
}

// Small animated city studies, designed as physical models for the prototype.
export function makeCityModel(id) {
  const profile = profiles[id];
  const rand = randomizer(id.length * 193 + id.charCodeAt(0) * 209);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(profile.sky);
  scene.fog = new THREE.FogExp2(profile.sky,.009);
  const model = new THREE.Group();
  scene.add(model);
  scene.add(new THREE.HemisphereLight('#fff1da','#637c89',2.05));
  const sun = new THREE.DirectionalLight('#ffe8ce',2.65);
  sun.position.set(-21,38,18);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera,{ left:-26,right:26,top:22,bottom:-25,near:3,far:90 });
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.normalBias=.033;
  sun.shadow.bias=-.0002;
  scene.add(sun);
  const cube = new THREE.BoxGeometry(1,1,1);
  const layers = new Map();
  function block(mat, x,y,z, w,h,d) {
    if(!layers.has(mat)) layers.set(mat,[]);
    layers.get(mat).push([x,y,z,w,h,d]);
  }
  const matte = (color, roughness=.84) => new THREE.MeshStandardMaterial({color,roughness});
  const walls = profile.plaster.map(color=>matte(color));
  const foundation = matte(profile.base);
  const pale = matte('#e2cba6'), top = matte('#867a6f'), street = matte('#585655'), curb = matte('#aaa392');
  const roof = [matte('#9f604d'),matte('#735b54'),matte('#80908c'),matte('#b3a290')];
  const glass = matte('#384f56',.52), glow=matte('#e7bd76',.53), white=matte('#f8ebcb');
  const water = new THREE.MeshStandardMaterial({color:profile.water,roughness:.35,metalness:.15});
  const leaf = [matte(profile.plant),matte('#668d61'),matte('#8ba575')];
  const trunk=matte('#634e3d');
  const rail = matte('#765441');
  const fine = id !== 'tradecity';
  const breaks = profile.river === 'crossing' ? [-3,4] : [12.5,20];
  const waterX = (breaks[0]+breaks[1])/2;
  block(matte('#423d37'),0,-2.25,0,42.4,1.2,34.2);
  block(pale,0,-1.57,0,42.1,.19,33.9);
  block(foundation,0,-.72,0,41.5,1.55,33.4);
  block(water,waterX,.07,0,breaks[1]-breaks[0],.045,32.8);
  const waves = new THREE.Group();
  model.add(waves);
  const waveMaterial = new THREE.MeshBasicMaterial({color:'#c4dec9',transparent:true,opacity:.31,depthWrite:false});
  for(let i=0;i<56;i++){
    const ripple = new THREE.Mesh(cube,waveMaterial);
    ripple.position.set(breaks[0]+.28+rand()*(breaks[1]-breaks[0]-.56),.11,-16+rand()*32);
    ripple.scale.set(.19+rand()*.84,.005,.026);
    ripple.userData.origin=ripple.position.z;
    ripple.userData.phase=rand()*7;
    waves.add(ripple);
  }
  const avenues = [-17,-10,-3,4,11,18].filter(x=>x<breaks[0]-.5||x>breaks[1]+.5);
  const lanes = [-12.5,-6.3,0,6.3,12.5];
  for(const x of avenues) {
    block(curb,x,.13,0,2.40,.12,32);
    block(street,x,.200,0,1.97,.022,31.9);
    for(let z=-15;z<16;z+=1.25) block(white,x,.22,z,.042,.009,.51);
  }
  for(const z of lanes) {
    const bridge = z === 0 || z === -12.5;
    for(const [left,right] of bridge ? [[-20.2,20.2]] : [[-20.2,breaks[0]],[breaks[1],20.2]]) {
      const x=(left+right)/2;
      block(curb,x,.145,z,right-left,.14,2.25);
      block(street,x,.224,z,right-left,.032,1.68);
      for(let xx=left+.45;xx<right;xx+=1.24) block(white,xx,.247,z,.51,.009,.037);
    }
    if (bridge) {
      for(const side of [-1,1]) {
        block(rail,waterX,.50,z+side*1.01,breaks[1]-breaks[0]+.8,.09,.08);
        for(let xx=breaks[0]-.2;xx<=breaks[1]+.2;xx+=.74) block(rail,xx,.38,z+side*1.01,.08,.42,.085);
      }
      if(id==='london' || id==='new-york') {
        for(const x of [breaks[0]+.72,breaks[1]-.72]) for(const direction of [-1,1]){
          const tower=id==='london'?2.9:4.4;
          block(pale,x,tower/2+.20,z+direction*1.07,.46,tower,.46);
          block(top,x,tower+.23,z+direction*1.07,.55,.15,.55);
        }
      }
    }
  }
  function tree(x,z,size) {
    block(trunk,x,.53,z,.13,1,.13);
    block(leaf[0],x,.99,z,size,.61,size*.86);
    block(leaf[1],x+.12,1.30,z-.06,size*.75,.48,size*.71);
    block(leaf[2],x-.07,1.56,z+.07,size*.56,.28,size*.56);
  }
  for(const x of avenues) for(let z=-15.2;z<16;z+=2.3) {
    if(lanes.some(lane=>Math.abs(z-lane)<1.3)) continue;
    if(rand()<.76) tree(x+1.19,z,.51+rand()*.37);
    if(rand()<.55) {
      block(rail,x-1.14,.94,z,.048,1.5,.048);
      block(glow,x-1.06,1.64,z,.21,.076,.086);
    }
  }

  function building(x,z,w,d,h,i) {
    const texture=walls[i % walls.length], cap=roof[(i+Math.floor(rand()*2))%roof.length];
    block(pale,x,.27,z,w+.29,.26,d+.31);
    block(texture,x,h/2+.15,z,w,h,d);
    block(cap,x,h+.215,z,w+.13,.14,d+.17);
    if(id==='new-york'&&h>6.8){
      block(texture,x,h+.53,z,w*.79,.83,d*.82);
      block(cap,x,h+.99,z,w*.84,.10,d*.88);
      block(texture,x,h+1.33,z,w*.58,.60,d*.64);
      block(cap,x,h+1.68,z,w*.62,.10,d*.68);
    }else if(h>3.7 || rand()<.57) {
      block(texture,x+.04,h+.32,z-.01,w*.48,.27,d*.47);
      block(cap,x+.04,h+.49,z-.01,w*.51,.10,d*.5);
    }
    const floors=Math.round(h/.78), columns=Math.max(2,Math.floor(w/.60));
    for(let row=0;row<floors;row++){
      const yy=.60+row*.76;
      if(yy>h-.1) break;
      for(let col=0;col<columns;col++){
        const xx=x+((col+.5)/columns-.5)*w*.96;
        block(row%3===1&&rand()<.33?glow:glass,xx,yy,z+d/2+.009,.23,.39,.029);
        block(pale,xx,yy-.21,z+d/2+.020,.30,.039,.053);
        block(glass,xx,yy,z-d/2-.009,.22,.38,.024);
      }
      for(let zz=z-d*.31;zz<z+d*.41;zz+=.64){
        block(glass,x+w/2+.01,yy,zz,.029,.39,.23);
        block(glass,x-w/2-.01,yy,zz,.029,.39,.23);
      }
    }
    if(h<3.5){
      block(glass,x,.55,z+d/2+.021,.42,.78,.045);
      const colors=[roof[0],leaf[0],pale,roof[2]];
      for(let f=0;f<9;f++) block(f%2?colors[i%colors.length]:pale,x+(f-4)*.117,1.15,z+d/2+.26,.117,.08,.59);
    }
  }

  let lot = 0;
  for(let x=-18.6;x<19.7;x+=2.04) for(let z=-14.5;z<16;z+=2.34){
    if(x>breaks[0]-.94&&x<breaks[1]+.91 || avenues.some(road=>Math.abs(x-road)<1.81) || lanes.some(road=>Math.abs(z-road)<1.84)) continue;
    if(id==='new-york' && x>4.9 && x<10.5 && z>7 && z<11.8)continue;
    if(rand()>profile.density) {
      tree(x,z,.61);
      if(rand()>.43) tree(x+.57,z+.53,.57);
      continue;
    }
    const central = 1 - Math.min(1,Math.hypot((x+4)*.06,z*.034));
    const tall=Math.pow(rand(), 2.3)*profile.rise*(.37+.63*central);
    building(x,z,1.26+rand()*.55,1.36+rand()*.49,1.42+tall,++lot);
  }
  if(id==='london') {
    building(-6,-1.9,1.15,1.19,7,2);
    block(pale,-6,6.48,-1.28,.55,.58,.056);
    block(rail,-6,6.48,-1.24,.05,.38,.023);
    block(rail,-5.9,6.48,-1.23,.20,.042,.023);
    block(roof[2],-6,7.50,-1.9,.72,.68,.70);
    block(rail,-6,8,-1.9,.09,.43,.09);
    for(const x of [breaks[0]+.72,breaks[1]-.72]){
      block(pale,x,3.12,0,.55,.33,2.7);
      for(const z of [-1.07,1.07]){
        block(roof[2],x,3.41,z,.40,.29,.41);
        block(roof[2],x,3.65,z,.16,.25,.17);
      }
    }
    block(roof[2],waterX,2.73,0,5.7,.18,.18);
    for(let x=-2.4;x<3.45;x+=.44){
      block(roof[2],x,1.53,1.02,.035,1.8,.035);
      block(roof[2],x,1.53,-1.02,.035,1.8,.035);
    }
  }
  if(id==='new-york') {
    building(6.58,-2.15,1.69,1.86,13.4,1);
    block(pale,6.58,15.44,-2.15,.56,.75,.57);
    block(white,6.58,16.24,-2.15,.087,1.04,.092);
    block(leaf[0],7.6,.17,9.23,5,.13,4.10);
    block(pale,7.6,.25,9.23,4.7,.022,.27);
    block(pale,7.6,.25,9.23,.29,.022,3.95);
    block(water,8.81,.258,10.3,.98,.05,.75);
    for(let i=0;i<9;i++)tree(5.64+(i%4)*1.15,7.8+Math.floor(i/4)*1.50,.74+rand()*.25);
  }
  if(id==='lagos'){
    block(pale,12.04,.29,6,1.2,.24,11.5);
    block(rail,13.21,.21,8.15,2.27,.19,.65);
    const awnings=[matte('#ac5845'),matte('#e2a948'),matte('#32747c'),matte('#d7764f')];
    for(let i=0;i<12;i++){
      const x=8.9+(i%3)*1.06,z=2.04+Math.floor(i/3)*.93;
      block(rail,x,.60,z,.72,.64,.61);
      for(let stripe=0;stripe<7;stripe++)block(stripe%2?awnings[i%4]:pale,x+(stripe-3)*.12,.95,z,.121,.06,.79);
    }
  }
  if(id==='tradecity') {
    for(let i=0;i<8;i++) for(let c=0;c<7;c++){
      block(c%2?roof[i%3]:pale,5.9+(i%4)*1.21+(c-3)*.11,1.01,-3.55+Math.floor(i/4)*1.45,.111,.077,.85);
    }
    for(let i=0;i<8;i++) tree(-1.5+i*1.29,9.5,1.06);
  }

  const marker = new THREE.Mesh(new THREE.PlaneGeometry(8,.92), printedLabel(profile.title,'#f9e7ca','#4c423a'));
  marker.position.set(7.8,-.60,16.72);
  model.add(marker);
  const dummy = new THREE.Object3D();
  for(const [mat, positions] of layers){
    const batch = new THREE.InstancedMesh(cube,mat,positions.length);
    positions.forEach(([x,y,z,w,h,d],index)=>{
      dummy.position.set(x,y,z);
      dummy.scale.set(w,h,d);
      dummy.updateMatrix();
      batch.setMatrixAt(index,dummy.matrix);
    });
    batch.castShadow=true;
    batch.receiveShadow=true;
    model.add(batch);
  }
  const carPaint=['#c36347','#d1b256','#dae0d9','#486e77','#363d4b'].map(color=>matte(color));
  function car(paint,length,bus=false){
    const group = new THREE.Group();
    const add = (mat,x,y,z,w,h,d) => {
      const node=new THREE.Mesh(cube,mat);
      node.position.set(x,y,z);
      node.scale.set(w,h,d);
      node.castShadow=true;
      group.add(node);
    };
    add(paint,0,bus?.31:.19,0,length,bus?.49:.21,.33);
    add(glass,-.035,bus?.47:.33,0,length*(bus?.87:.56),bus?.104:.14,bus?.337:.29);
    add(paint,-.035,bus?.57:.405,0,length*(bus?.98:.43),.044,.28);
    for(const z of [-.155,.155])for(const x of [-length*.31,length*.31])add(street,x,.106,z,.15,.14,.062);
    for(const z of [-.1,.1])add(white,length*.51,.21,z,.03,.051,.07);
    model.add(group);
    return group;
  }
  const fleet=Array.from({length:fine?22:16},(_,index)=>{
    const along=index%3===0;
    const bus=(id==='london'||id==='lagos')&&index%6===1;
    const paint=bus?carPaint[id==='london'?0:1]:carPaint[(index+(id==='new-york'?1:0))%carPaint.length];
    return { mesh:car(paint,bus?1.28:index%6===0?1.11:.72,bus), along,
      route:along?avenues[index%avenues.length]:lanes[index%lanes.length], start:rand()*38,
      speed:1.5+rand()*2, direction:index%2?1:-1 };
  });
  const ferry=car(white,1.6);
  ferry.scale.set(1.4,.84,1.65);
  ferry.rotation.y=Math.PI/2;
  function tick(time) {
    for(const {mesh,along,route,start,speed,direction} of fleet){
      const moving=((start+time*speed)%(along?29:36)-(along?14.5:18))*direction;
      const x=along?route+.39*direction:moving;
      const z=along?moving:route-.40*direction;
      mesh.rotation.y=along?-direction*Math.PI/2:direction>0?0:Math.PI;
      mesh.position.set(x,.23,z);
      mesh.visible=along||route===0||route===-12.5||x<breaks[0]||x>breaks[1];
    }
    for(const wave of waves.children) wave.position.z=wave.userData.origin+Math.sin(time*.69+wave.userData.phase)*.30;
    ferry.position.set(waterX+.74,.07,((time*.68)%28)-14.4);
  }
  tick(0);
  return {scene,tick};
}
