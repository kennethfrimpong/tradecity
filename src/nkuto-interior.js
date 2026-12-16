import { nkutoPrice } from './merchant-prices.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {brandImage,catalogImage} from './accra-brand-media.js';
import {createNkutoPackaging} from './nkuto-packaging.js';
import {productDetail} from './nkuto-detail.js';
import {bays} from './nkuto-floor.js';

const pi=Math.PI;
export async function buildHaven(direct=false){
  // Keep the showroom detached while assembling the shelves. On foot,
  // split CPU and geometry work across frames before reaching the doors.
  let deadline=performance.now()+(direct?15:4);
  function yieldFrame(){
    return new Promise(done=>{
      const resume=()=>{deadline=performance.now()+(direct?15:4);done();};
      if(document.hidden)setTimeout(resume,0);
      else requestAnimationFrame(()=>setTimeout(resume,0));
    });
  }
  const scene=new T.Scene(),room=new T.Group();
  scene.background=new T.Color(0xf7dfc3);
  scene.add(room,new T.HemisphereLight(0xfff6e8,0xe4bc9f,1.68));
  const sunlight=new T.DirectionalLight(0xffe3bb,2.06);
  sunlight.position.set(4,9,3);scene.add(sunlight);
  const rim=new T.DirectionalLight(0xfff9ef,1.1);rim.position.set(-4,3,-4);scene.add(rim);
  const light=new T.PointLight(0xffe1ac,7,8,1.6);
  light.position.set(0,3.95,2.36);scene.add(light);
  let seed=4265;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function canvas(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
  }
  function surface(type){
    const wood=type==='wood';
    const map=canvas(512,512,(c,w,h)=>{
      c.fillStyle=wood?'#996345':'#d6c2a9';c.fillRect(0,0,w,h);
      for(let n=0;n<17500;n++){
        const x=random()*512,y=random()*512;
        c.fillStyle=random()<.5?'#fff8dc23':'#3c211620';
        c.fillRect(x,y,wood?random()*1.8:random()*3,wood?random()*115:1);
      }
      if(!wood){
        c.strokeStyle='#9f8c77';c.lineWidth=1.5;c.strokeRect(0,0,w,h);
        for(let i=0;i<140;i++){
          c.beginPath();c.moveTo(random()*512,random()*512);
          c.lineTo(random()*512,random()*512);c.strokeStyle='#fff3da0e';c.stroke();
        }
      }
    });
    map.wrapS=map.wrapT=T.RepeatWrapping;
    if(!wood)map.repeat.set(8,11);
    return new T.MeshStandardMaterial({map,roughness:wood?.48:.64});
  }
  const matte=(color,roughness=.64,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const unlit=(color,map=null)=>new T.MeshBasicMaterial({color,map,toneMapped:false});
  const brass=matte(0xd09947,.27,.46),walnut=matte(0x49291c),wood=surface('wood'),ivory=matte(0xe3cfb0);
  const clay=matte(0x9b4228),dark=matte(0x2f271c),lamp=unlit(0xffe9bd),paper=unlit(0xffffff);
  const backdrop=unlit(0xffffff,canvas(256,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    [0,.27,.54,.81].forEach(n=>{
      g.addColorStop(n,'#e5aa60');g.addColorStop(n+.038,'#fff1c7');g.addColorStop(n+.18,'#e4bf8a');
    });
    c.fillStyle=g;c.fillRect(0,0,w,h);
    const shade=c.createLinearGradient(0,0,w,0);
    shade.addColorStop(0,'#3715006a');shade.addColorStop(.1,'#37150000');shade.addColorStop(.9,'#37150000');shade.addColorStop(1,'#3715006a');
    c.fillStyle=shade;c.fillRect(0,0,w,h);
  }));
  const shadowMat=new T.MeshBasicMaterial({map:canvas(128,128,(c)=>{
    const g=c.createRadialGradient(64,64,12,64,64,64);
    g.addColorStop(0,'#210b00b0');g.addColorStop(.68,'#32160772');g.addColorStop(1,'#32160700');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  }),transparent:true,depthWrite:false});
  function mesh(parent,geo,mat,x,y,z,ry=0){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=ry;parent.add(m);return m;
  }
  const cube=new T.BoxGeometry(),sheet=new T.PlaneGeometry(),disc=new T.CylinderGeometry(1,1,1,32);
  function box(g,m,x,y,z,w,h,d){const obj=mesh(g,cube,m,x,y,z);obj.scale.set(w,h,d);return obj;}
  function cylinder(g,m,x,y,z,w,h,d=w){const obj=mesh(g,disc,m,x,y,z);obj.scale.set(w,h,d);return obj;}
  function wall(g,m,x,y,z,w,h,ry=0){const o=mesh(g,sheet,m,x,y,z,ry);o.scale.set(w,h,1);return o;}
  function shade(g,x,y,z,w,d){const o=wall(g,shadowMat,x,y,z,w,d);o.rotation.x=-pi/2;return o;}
  const type=(line,small='',bg='#432819',ink='#ffebc7')=>unlit(0xffffff,canvas(768,160,c=>{
    c.fillStyle=bg;c.fillRect(0,0,768,160);c.textAlign='center';c.fillStyle=ink;
    c.font='500 74px Georgia, serif';c.fillText(line,384,small?82:104,712);
    if(small){c.font='600 32px Arial';c.fillText(small,384,134,716);}
  }));
  const pictures=[];
  const picture=(src)=>{
    let map;
    pictures.push(new Promise(resolve=>{
      map=new T.TextureLoader().load(src,resolve,undefined,resolve);
    }));
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return unlit(0xffffff,map);
  };
  // A neutral studio reflection makes the caps, curved shoulders and brass
  // fittings legible under the same lighting as the room.
  const environment=canvas(512,256,(c,w,h)=>{
    c.fillStyle='#5e483b';c.fillRect(0,0,w,h);
    c.fillStyle='#d6c9bb';c.fillRect(0,0,w,64);
    for(const x of [0,74,195,258,404,484]){
      c.fillStyle='#fff9e9';c.fillRect(x,40,19,115);
    }
  });
  environment.mapping=T.EquirectangularReflectionMapping;
  scene.environment=environment;scene.environmentIntensity=.58;
  wall(room,surface('floor'),0,0,0,13,17.6).rotation.x=-pi/2;
  box(room,ivory,0,4.68,0,13,.22,17.6);
  box(room,walnut,0,4.53,0,6,.14,17.6);
  box(room,wood,0,4.46,0,5.6,.08,17.6);
  for(let i=-20;i<=20;i++)box(room,walnut,i*.135,4.397,0,.029,.055,17.6);
  for(const s of [-1,1]){
    box(room,lamp,s*2.92,4.44,0,.06,.04,17.6);
    box(room,ivory,s*6.36,2.3,0,.28,4.6,17.6);
    box(room,brass,s*2.64,.004,0,.022,.006,17.6);
    for(const z of [-5.6,-2.8,0,2.8,5.6]){
      cylinder(room,brass,s*4.16,4.52,z,.128,.11);
      cylinder(room,paper,s*4.16,4.45,z,.1,.035);
      shade(room,s*5.73,.007,z,2,4.4);
    }
  }
  // Model each sku once. The shelf, the viewer and the physical basket
  // all use the same geometry, including the curved printed labels.
  let template;
  const packaging=createNkutoPackaging((geo,x,y,z,mat,angles)=>{
    const part=mesh(template,geo,mat,x,y,z);
    if(angles)part.rotation.set(...angles);
  });
  const products=new Map();
  for(const b of bays){
    if(performance.now()>deadline)await yieldFrame();
    template=new T.Group();
    if(b.form==='gift')packaging.gift(0,0,0,!!b.index,false);
    else if(b.form==='lip'){packaging.lip(0,0,.017);packaging.lip(0,0,-.017,1);}
    else packaging[b.form](0,0,0,b.index);
    template.rotation.y=pi/2;
    const extent=new T.Box3().setFromObject(template).getSize(new T.Vector3());
    const root=new T.Group();root.add(template);products.set(b.id,{root,extent});
  }
  function stock(g,id,x,y,z,size,turn=0){
    const {root,extent}=products.get(id);
    const item=root.clone();item.position.set(x,y,z);
    item.scale.setScalar(size/Math.max(extent.x,extent.y,extent.z));item.rotation.y=turn;g.add(item);
    return item;
  }

  const targets=[];
  const labels=[];
  const priceText=b=>b.product.status|| (b.product.unavailable?'Sold out':nkutoPrice(b.product.price));
  function refreshPrices(){
    for(const label of labels){
      const price=priceText(label.b);
      if(price===label.price)continue;
      const map=label.tag.map,ctx=map.image.getContext('2d');
      ctx.fillStyle='#f6e9cd';ctx.fillRect(0,0,768,160);
      ctx.fillStyle='#3b2114';ctx.font='500 74px Georgia, serif';ctx.textAlign='center';ctx.fillText(price,384,104,712);
      map.needsUpdate=true;label.price=price;
    }
  }
  for(const [i,b] of bays.entries()){
    if(performance.now()>deadline)await yieldFrame();
    const g=new T.Group();room.add(g);g.rotation.y=-b.side*pi/2;g.position.set(b.side*6.05,0,b.z);
    box(g,wood,0,2,0,2.78,4,.28);
    box(g,walnut,0,2.03,.13,2.52,2.66,.06);
    wall(g,backdrop,0,1.976,.165,2.36,2.35);
    for(const s of [-1,1]){
      box(g,walnut,s*1.222,1.99,.28,.086,2.39,.38);
      box(g,brass,s*1.222,1.99,.479,.021,2.39,.028);
    }
    box(g,walnut,0,.42,.28,2.6,.82,.51);
    for(let j=-16;j<=16;j++)box(g,wood,j*.075,.43,.548,.053,.64,.035);
    wall(g,type(b.title),0,3.548,.164,2.25,.46);
    const price=priceText(b);
    const tag=type(price,'', '#f6e9cd','#3b2114');
    labels.push({tag,b,price});
    for(const [row,y] of [.83,1.465,2.1,2.735].entries()){
      box(g,row===1?brass:ivory,0,y,.38,2.45,.084,.49);
      box(g,lamp,0,y-.05,.54,2.3,.017,.023);
      const count=b.form==='gift'?3:5,step=b.form==='gift'?.64:.407;
      for(let j=0;j<count;j++){
        const x=(j-(count-1)/2)*step;
        const hero=row===1&&j===(count-1)/2;
        const size=hero?.39:b.form==='gift'?.35:.25;
        stock(g,b.id,x,y+.044,.41,size,-x*.16);
        shade(g,x,y+.045,.41,size*1.6,size*1.15);
      }
      wall(g,tag,0,y,.628,.695,.145);
    }
    box(g,ivory,0,3.15,.39,2.45,.075,.51);
    box(g,lamp,0,3.10,.54,2.31,.025,.024);
    targets.push({bay:b,area:new T.Box3().setFromCenterAndSize(new T.Vector3(b.side*5.63,2,b.z),new T.Vector3(.58,3.52,2.55))});
  }
  {
    const side=-1;
    const g=new T.Group();room.add(g);g.position.z=8.73*side;
    box(g,ivory,0,2.3,0,13,4.6,.12);
    box(g,walnut,0,2.3,.12,6.6,4.6,.17);
    for(let j=-35;j<=35;j++)box(g,wood,j*.092,2.3,.22,.064,4.6,.05);
    box(g,brass,0,2.68,.26,4.35,1.94,.06);
    box(g,walnut,0,2.68,.31,4.27,1.86,.06);
    const logo=picture(brandImage('nkuto-logo-dark'));logo.transparent=true;
    wall(g,logo,0,2.68,.35,3.05,1.54);
    for(const s of [-1,1]){
      box(g,brass,s*4.77,2.59,.13,2.47,2.47,.1);
      wall(g,picture(catalogImage(bays[s===1?2:6].product.images[0])),s*4.77,2.59,.19,2.37,2.37);
      box(g,lamp,s*3.32,2.3,.12,.043,4.56,.04);
    }
    {
      const till=new T.Group();g.add(till);till.position.z=1.05;
      box(till,wood,0,.51,1.12,5,1.02,.91);
      box(till,ivory,0,1.045,1.12,5.17,.1,1.03);
      box(till,brass,0,.16,1.58,5,.038,.03);
      shade(till,0,.008,1.28,7,2.6);
      for(let i=0;i<5;i++)stock(till,bays[i].id,(i-2)*.53,1.095,1.12,.235);
    }
  }

  // A stepped planter doubles as a product table. The clear gaps between
  // pendant clusters frame the store mark at the other end of the aisle.
  shade(room,0,.008,0,4.75,7.6);
  for(const [r,y,h,m] of [[1.15,.07,.14,walnut],[1.24,.16,.07,brass],[1.26,.5,.64,clay],[1.35,.842,.11,ivory],[1.3,.775,.026,lamp]])
    cylinder(room,m,0,y,0,r,h,r*1.72);
  for(let j=0;j<112;j++){
    const t=j*pi/56;
    cylinder(room,wood,1.26*Math.sin(t),.478,2.17*Math.cos(t),.023,.575);
  }
  for(let i=0;i<12;i++){
    const t=i*pi/6,x=.972*Math.sin(t),z=1.812*Math.cos(t);
    const height=.095+Math.abs(Math.sin(t))*.12;
    cylinder(room,brass,x,.90+height*.5,z,.228,height);
    cylinder(room,ivory,x,.90+height,z,.22,.013);
    const bay=bays[[0,1,5,3,4,6][i%6]];
    stock(room,bay.id,x,.907+height,z,.254,t);
    targets.push({bay,area:new T.Box3().setFromCenterAndSize(new T.Vector3(x,1.14,z),new T.Vector3(.41,.55,.41)),table:true});
  }
  cylinder(room,walnut,0,.91,0,.61,.09,.9);
  const leaf=new T.SphereGeometry(1,6,4);
  const green=[0x27391b,0x475928,0x354f2a,0x607136].map(c=>matte(c));
  function tree(x,y,z,scale){
    const tree=new T.Group();room.add(tree);tree.position.set(x,y,z);tree.scale.setScalar(scale);
    for(let j=0;j<10;j++){
      const t=j*2.4,r=.45+random()*.87,ht=1.52+random()*.95;
      const branch=new T.CatmullRomCurve3([new T.Vector3(.08*Math.sin(t),0,.1*Math.cos(t)),
        new T.Vector3(.13*Math.sin(t),.93,.13*Math.cos(t)),new T.Vector3(.57*Math.sin(t),ht*.82,.54*Math.cos(t)),
        new T.Vector3(r*Math.sin(t),ht,r*Math.cos(t))]);
      mesh(tree,new T.TubeGeometry(branch,10,.022+random()*.024,6,false),walnut,0,0,0);
      for(let k=0;k<46;k++){
        const p=branch.getPoint(.64+.36*random()),a=random()*pi*2;
        const m=mesh(tree,leaf,green[k%4],p.x+Math.sin(a)*random()*.38,p.y+random()*.43,p.z+Math.cos(a)*random()*.41,-a);
        m.rotation.z=(random()-.44)*1.9;m.scale.set(.14+random()*.18,.014,.05+random()*.053);
      }
    }
  }
  tree(0,.935,0,.89);
  for(const x of [-5.36,5.36]){
    shade(room,x,.012,-7.34,2.1,2.2);
    cylinder(room,clay,x,.46,-7.34,.52,.91);
    cylinder(room,brass,x,.885,-7.34,.53,.056);
    tree(x,.9,-7.34,.77);
  }
  for(const x of [-2.68,2.68])for(let i=0;i<5;i++){
    const z=-5.9+i*2.95,y=3.29+.18*(i%2);
    cylinder(room,dark,x,4.037,z,.011,1.05);
    cylinder(room,lamp,x,y,z,.306,.47);
    for(let j=0;j<10;j++)cylinder(room,wood,x,y-.22+j*.05,z,.313+.055*Math.sin(j*pi/9),.025);
    cylinder(room,brass,x,y+.26,z,.32,.05);
  }

  // Batch all static fixtures by material. Keep product templates available
  // for the moving trolley and single-item closeup.
  room.updateMatrixWorld(true);
  const groups=new Map(),geometry=new Set();
  const fixtures=[];
  room.traverse(node=>{if(node.isMesh)fixtures.push(node);});
  for(const node of fixtures){
    if(performance.now()>deadline)await yieldFrame();
    if(!groups.has(node.material))groups.set(node.material,[]);
    const geo=node.geometry.index?node.geometry.toNonIndexed():node.geometry.clone();
    groups.get(node.material).push(geo.applyMatrix4(node.matrixWorld));
    geometry.add(node.geometry);
  }
  room.clear();
  for(const [mat,parts] of groups){
    if(performance.now()>deadline)await yieldFrame();
    const result=mergeGeometries(parts);
    // Bake the original showroom's two soft boxes in local space. The room
    // moves into the public world, where those lights mustn't illuminate the road.
    if(mat.isMeshStandardMaterial){
      mat.envMap=environment;mat.envMapIntensity=.58;
      mat.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 vStudio;\n'+shader.vertexShader.replace('#include <beginnormal_vertex>',`
          #include <beginnormal_vertex>
          vec3 n = normalize(normal);
          float keyLight=max(dot(n,normalize(vec3(4.,9.,3.))),0.);
          float rimLight=max(dot(n,normalize(vec3(-4.,3.,-4.))),0.);
          vStudio=(1.68*mix(vec3(.77,.51,.35),vec3(1.,.92,.82),n.y*.5+.5)
            +2.06*vec3(1.,.77,.49)*keyLight+1.10*vec3(1.,.95,.86)*rimLight)*.31831;
        `);
        shader.fragmentShader='varying vec3 vStudio;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          reflectedLight.directDiffuse=mix(material.diffuseColor*vStudio,reflectedLight.directDiffuse,.13);
          reflectedLight.indirectDiffuse*=.22;
          reflectedLight.directSpecular*=.24;
        `);
      };
    }
    mesh(room,result,mat,0,0,0);parts.forEach(g=>g.dispose());
  }
  const cart=new T.Group(),contents=new T.Group(),wheels=[];
  scene.add(cart);cart.add(contents);
  shade(cart,0,.006,0,1.05,.67);
  shade(cart,0,.009,-.8,1.3,1.68);
  // Bent bronze rails, cane basket weave and rubber casters.
  const rail=(x,y,z,w,h,d,m=brass)=>box(cart,m,x,y,z,w,h,d);
  for(const s of [-1,1]){
    rail(s*.254,.587,-.42,.028,.827,.028).rotation.x=.08;
    rail(s*.254,.432,-1.13,.027,.53,.027);
    rail(s*.254,.202,-.793,.027,.04,.74);
    for(const z of [-.49,-1.114]){
      const wheel=mesh(cart,new T.CylinderGeometry(.079,.079,.035,16),dark,s*.258,.079,z);
      wheel.rotation.z=pi/2;wheels.push(wheel);
      rail(s*.258,.159,z,.02,.15,.018);
    }
  }
  rail(0,.995,-.388,.565,.045,.048,walnut);
  rail(0,.53,-.791,.51,.035,.69,wood);
  for(let i=0;i<5;i++){
    const mat=i%4===0?brass:wood;
    for(const s of [-1,1]){
      rail(s*.255,.55+i*.033,-.79,.019,.029,.695,mat);
      rail(0,.55+i*.033,-.79+s*.34,.52,.029,.018,mat);
    }
  }
  function fill(lines){
    contents.clear();
    let n=0;
    for(const {id,qty} of lines)if(bays.some(b=>b.id===id))for(let i=0;i<qty&&n<12;i++,n++){
      stock(contents,id,((n%3)-1)*.148,.55+Math.floor(n/6)*.17,-.59-(Math.floor(n/3)%2)*.314,.202,n*.35);
    }
  }
  const held=new T.Group();
  const display=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.01,10);
  camera.position.z=3.1;
  display.environment=environment;
  display.add(held,new T.HemisphereLight(0xfff1e0,0xd5a475,1.7));
  const key=new T.DirectionalLight(0xfff4dc,3.2);key.position.set(-3,5,3);display.add(key);
  const edge=new T.DirectionalLight(0xffe6af,4);edge.position.set(3,1,-2);display.add(edge);
  function releaseHeld(){
    held.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.map?.dispose();m.material.dispose();}});
    held.clear();
  }
  function hold(id){
    releaseHeld();
    held.add(productDetail(bays.find(b=>b.id===id)));
  }
  const tint=new T.Scene();
  const studio=mesh(tint,new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({color:0x1d1009,transparent:true,opacity:.67,depthWrite:false}),0,0,-1);
  studio.scale.setScalar(20);studio.renderOrder=-2;
  function renderProduct(renderer,w,h,cx,cy,span){
    // The closeup shares the city's WebGL context and remains centred on
    // the free space next to the information panel, even on narrow phones.
    const side=span*1.44;
    camera.setViewOffset(side,side,side/2-cx,side/2-cy,w,h);
    camera.updateProjectionMatrix();
    const auto=renderer.autoClear;
    try{renderer.autoClear=false;renderer.clearDepth();renderer.render(tint,camera);renderer.render(display,camera);}
    finally{renderer.autoClear=auto;}
  }
  function dispose(){
    releaseHeld();
    const materials=new Set();
    for(const root of [scene,display,tint,...[...products.values()].map(p=>p.root)]){
      root.traverse(o=>{if(o.isMesh){geometry.add(o.geometry);materials.add(o.material);}});
    }
    for(const g of geometry)g.dispose();
    for(const m of materials){m.map?.dispose();m.dispose();}
    environment.dispose();
  }
  const ready=Promise.allSettled([packaging.ready,...pictures]);
  return {refreshPrices,ready,scene,room,targets,cart,wheels,held,hold,releaseHeld,fill,renderProduct,dispose};
}
