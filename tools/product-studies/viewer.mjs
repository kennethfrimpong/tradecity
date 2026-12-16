import * as T from 'three';
import {build} from '../../src/showroom-products.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';

const $=s=>document.querySelector(s);
const items=window.products;
const photo=$('#photo'),surface=$('#render'),renderer=new T.WebGLRenderer({canvas:surface,antialias:true,preserveDrawingBuffer:true,alpha:true});
renderer.setSize(1000,1000,false);
renderer.setClearColor(0,0);
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,10);
camera.position.set(0,0,3);
// Floating-point studio map with strip lights, black flags and a warm floor.
const width=512,height=256,data=new Float32Array(width*height*4);
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const u=x/width,v=y/height;
  let k=v<.44?.94:v<.59?.032:.34;
  if(v>.6&&v<.81)k=1.9;
  if(v<.45)k=1.27-.12*Math.cos(18*u);
  if(v>.585&&v<.75)k=.013;
  if(v>.87)k=1.02;
  for(const [a,b,c,d,p] of [[.06,.23,.34,.71,2.2],[.738,.8,.45,.83,2.55],[.563,.6,.44,.86,3.9],[.91,.975,.37,.84,3.4],[.328,.34,.42,.7,1.97],[.29,.47,.53,.71,.015]]){
    if(u>a&&u<b&&v>c&&v<d)k=p;
  }
  data.set([k,k*.99,k*.966,1],(x+y*width)*4);
}
const env=new T.DataTexture(data,width,height,T.RGBAFormat,T.FloatType);
env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=env;
const key=new T.DirectionalLight(0xffffff,1.56);key.position.set(-3,4,4);scene.add(key);
const rim=new T.DirectionalLight(0xffffff,1.2);rim.position.set(2,3,-2);scene.add(rim);
const fill=new T.DirectionalLight(0xfffbf7);fill.position.set(1,.25,4);scene.add(fill);
let id,model,yaw,pitch,zoom,doorState=0,active=false,anim=0;
function draw(){
  model.rotation.set(pitch,yaw,0,'XYZ');
  camera.zoom=zoom;camera.updateProjectionMatrix();
  $('#shadow').style.opacity=Math.max(0,1-3*Math.abs(pitch-[0,0,.055,.35,.042][id])-Math.abs(yaw))*.86;
  renderer.render(scene,camera);
}
function reset(){
  yaw=0;pitch=[0,0,.055,.35,.042][id];zoom=1;
  model.rotation.set(pitch,yaw,0);
  const box=new T.Box3().setFromObject(model,true),size=box.getSize(new T.Vector3());
  const span=Math.max(size.x,size.y)/[.78,.82,.88,.756,.81][id]/2;
  camera.left=camera.bottom=-span;camera.right=camera.top=span;
  $('#magnify').value=1;$('#rotation').value=0;
  draw();
}
function closeModel(){
  if(!model)return;
  scene.remove(model);
  const assets=new Set();
  model.traverse(o=>{if(o.isMesh){
    assets.add(o.geometry);assets.add(o.material);
    for(const tex of ['map','alphaMap','bumpMap'])if(o.material[tex])assets.add(o.material[tex]);
  }});
  for(const a of assets)a.dispose();
}
function select(i){
  cancelAnimationFrame(anim);doorState=0;active=false;
  closeModel();
  id=i;model=build(i);scene.add(model);
  scene.environmentIntensity=[.49,.69,.40,.87,.21][i];
  key.intensity=[1.42,1.97,1.85,.64,1.74][i];
  fill.position.set(i===4?2:1,i===4?2.5:.25,4);
  fill.intensity=[.25,.31,.52,.13,2.45][i];
  const {store,title,note,url,src,align:[w,cx,cy],bg,shade}=items[i];
  photo.src=src;photo.alt=title+' reference';
  photo.style.cssText='width:'+w+'%;transform: translate(-'+cx+'%,-'+cy+'%)';
  for(const node of document.querySelectorAll('.stage'))node.style.backgroundColor=bg;
  $('#shadow').style.cssText=shade;
  $('#name').textContent=title;$('#store').textContent=store;$('#note').textContent=note;$('#credit').href=url;
  $('#doors').hidden=i!==4;$('#doors').textContent='Open doors';
  [...$('nav').children].forEach((node,j)=>node.setAttribute('aria-pressed',j===i));
  reset();
}
function slide(){
  active=!active;
  $('#doors').textContent=active?'Close doors':'Open doors';
  const start=doorState,t=performance.now();
  cancelAnimationFrame(anim);
  function update(){
    const s=Math.min(1,(performance.now()-t)/620);
    doorState=start+((active?1:0)-start)*(.5-.5*Math.cos(Math.PI*s));
    model.traverse(o=>{if(o.userData.slide)o.rotation.y=2.15*doorState});
    draw();if(s<1)anim=requestAnimationFrame(update);
  }
  update();
}
let down;
surface.onpointerdown=e=>{down={x:e.clientX,y:e.clientY,yaw,pitch};surface.setPointerCapture(e.pointerId)};
surface.onpointerup=surface.onpointercancel=()=>{down=null};
surface.onpointermove=e=>{
  if(!down)return;
  yaw=down.yaw+(e.clientX-down.x)*5/surface.clientWidth;
  pitch=Math.min(1.55,Math.max(-1.55,down.pitch+(e.clientY-down.y)*4/surface.clientHeight));
  $('#rotation').value=Math.atan2(Math.sin(yaw),Math.cos(yaw));draw();
};
$('#rotation').oninput=e=>{yaw=Number(e.target.value);draw()};
$('#magnify').oninput=e=>{zoom=Number(e.target.value);draw()};
$('#reset').onclick=()=>select(id);
$('#doors').onclick=slide;
items.forEach((item,i)=>{
  const b=document.createElement('button');b.textContent=item.store;b.onclick=()=>select(i);$('nav').append(b);
});
async function asGlb(){
  const fresh=build(id);
  const data=await new GLTFExporter().parseAsync(fresh,{binary:true});
  const reader=new FileReader();reader.readAsDataURL(new Blob([data],{type:'model/gltf-binary'}));
  await new Promise((ok,no)=>{reader.onload=ok;reader.onerror=no});
  return reader.result;
}
$('#export').onclick=async()=>{
  const a=document.createElement('a');a.download=model.name+'.glb';a.href=await asGlb();a.click();
};
window.testStudio={select,asGlb,draw,turn(a,b){yaw=a;pitch=b;draw()},get model(){return model}};
select(0);
