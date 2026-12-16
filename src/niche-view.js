import {inspectFinish} from './niche-optics.js';
import * as T from 'three';
import {pieceModel} from './niche-pieces.js';
import {h,clear,signInCard,api} from './business/kit.js';
import {controllerMenuInput} from './controller-setup.js';
import './niche-view.css';

export function nicheView(dialog,shop,cue,index=3){
  const n=shop.niche,scope=new AbortController();
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.05,30);
  camera.position.z=4;
  const key=new T.DirectionalLight(0xfff3e8,2.39),rim=new T.DirectionalLight(0xfff0da,3);
  key.position.set(-3,5,4);rim.position.set(2,3,-3);
  scene.add(new T.HemisphereLight(0xfffbf0,0xb8b1ac,1.1),key,rim);
  // Dim the street inside WebGL so the inspection model stays in full light.
  const shade=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshBasicMaterial({
    transparent:true,opacity:.715,color:0x170e09,depthWrite:false,depthTest:false,toneMapped:false
  }));
  const dim=new T.Scene();dim.add(shade);
  const root=new T.Group();scene.add(root);
  // Studio softboxes reflected in polished metal, scoped to the inspection scene.
  const studio=document.createElement('canvas');studio.width=512;studio.height=256;
  const ctx=studio.getContext('2d');
  ctx.fillStyle='#36271c';ctx.fillRect(0,0,512,256);
  ctx.fillStyle='#fff9eb';
  for(const [x,w] of [[4,58],[83,9],[143,123],[315,46],[403,16],[432,25]])ctx.fillRect(x,24,w,136);
  ctx.fillStyle='#a48561';ctx.fillRect(0,188,512,68);
  const reflection=new T.CanvasTexture(studio);
  reflection.colorSpace=T.SRGBColorSpace;
  reflection.mapping=T.EquirectangularReflectionMapping;
  scene.environment=reflection;
  scene.environmentIntensity=.98;
  let spin=0,tilt=0,held=null,still=0,axis=0,requesting=false,doorsOpen=false;
  const button=(text,fn)=>h('button',{type:'button',onclick:fn},text);
  const back=()=>requesting?show(index):dialog.close();
  const close=button('Close',()=>dialog.close());
  const surface=h('div.nc-object',{'aria-label':'Drag to rotate the sample',role:'img'});
  const panel=h('div.nc-card');
  const bar=h('div.nc-bar',h('div',h('small','TRADECITY  /  '+n.line.toUpperCase()),h('strong',n.title)),close);
  const screen=h('div.nc-room',bar,surface,panel);
  screen.style.setProperty('--salon',n.color);
  screen.dataset.house=n.id;
  dialog.classList.add('nc-open');
  clear(dialog,screen);
  function release(){
    const assets=new Set();
    root.traverse(o=>{
      if(!o.isMesh)return;
      assets.add(o.geometry);assets.add(o.material);
      for(const key of ['map','bumpMap','alphaMap'])if(o.material[key])assets.add(o.material[key]);
    });
    for(const asset of assets)asset.dispose();
    root.clear();
  }
  function show(i){
    requesting=false;screen.classList.remove('nc-applying');
    release();index=(i+n.pieces.length)%n.pieces.length;
    const p=n.pieces[index],model=pieceModel(p,true);
    inspectFinish(model);
    const bounds=new T.Box3().setFromObject(model);
    model.position.copy(bounds.getCenter(new T.Vector3())).negate();
    // A rotating table projects its full diagonal towards the camera.
    const size=bounds.getSize(new T.Vector3());
    root.scale.setScalar(p[4]===9?1.78/size.length():1.57/Math.max(...size.toArray()));
    root.add(model);tilt=p[0]==='ring'?.78:p[0]==='shoe'?.32:.12;spin=p[0]==='shoe'?-.62:-.35;still=0;
    if(p[4]!=null){
      tilt=[.065,.08,.29,.36,.13,.08,.04,.46,.61,.38][p[4]];
      spin=[-.24,-.19,-.41,-.18,-.14,-.3,-.15,-.44,.12,-.51][p[4]];
      still=2.6;
    }
    doorsOpen=false;
    const doors=button('Open doors',()=>{
      doorsOpen=!doorsOpen;doors.setAttribute('aria-expanded',String(doorsOpen));doors.textContent=doorsOpen?'Close doors':'Open doors';
      spin=0;still=5;cue('select');
    });
    const switches=[3,4,0,1,2].map((j,position)=>{
      const piece=n.pieces[j];
      const sw=button(piece[1],()=>{cue('select');show(j);panel.querySelectorAll('.nc-switch button')[position].focus();});
      sw.style.setProperty('--sample',piece[3]);sw.setAttribute('aria-pressed',String(j===index));return sw;
    });
    const apply=button('Bring your brand here',request);
    apply.className='nc-primary';
    clear(panel,h('small',n.category+'   /   Showroom sample'),h('h2',p[1]),h('p',p[2]),
      h('div.nc-switch',switches),h('p.nc-hint','Drag to rotate · Independent demo · Not for sale'),...(p[4]===4?[doors]:[]),apply);
    surface.setAttribute('aria-label',p[1]+' · '+p[2]+' · Drag to rotate');
  }
  function request(){
    requesting=true;screen.classList.add('nc-applying');
    const input=h('input',{type:'text',maxLength:80,required:true,autocomplete:'organization',placeholder:'Your business name'});
    const status=h('p',{role:'status'}),auth=h('div');
    const send=h('button.nc-primary',{type:'submit'},'Request this store');
    const form=h('form',{onsubmit:async e=>{
      e.preventDefault();send.disabled=true;
      try{
        await api('/shops/showroom-request',{method:'POST',body:{kind:'store',slot:shop.id,label:shop.name,brand:input.value.trim()}});
        if(!form.isConnected)return;
        clear(panel,h('h2','Request received'),h('p','We’ll follow up by email about '+n.title+'.'),button('Back to collection',back));
      }catch(err){
        if(!form.isConnected)return;
        if([401,403].includes(err.status)){
          form.hidden=true;
          signInCard(auth,{emailOnly:true,compact:true,title:'Verify your email',intro:'We’ll use it to respond to your request.',onSignedIn:()=>{
            clear(auth);form.hidden=false;status.textContent='Email verified. Confirm your request.';send.focus();
          }});
        }else status.textContent=err.message;
      }finally{send.disabled=false;}
    }},h('label','Brand name',input),h('p','We’ll reply to your account email. No payment or reservation.'),status,send);
    clear(panel,button('‹ Collection',back),h('h2','Request '+n.title),form,auth);
    panel.scrollTop=0;input.focus();
  }
  surface.onpointerdown=e=>{surface.setPointerCapture(e.pointerId);held=[e.clientX,e.clientY];};
  surface.onpointermove=e=>{
    if(!held)return;
    spin+=(e.clientX-held[0])*.012;tilt=T.MathUtils.clamp(tilt+(e.clientY-held[1])*.01,-1.1,1.1);
    held=[e.clientX,e.clientY];still=4;
  };
  surface.onlostpointercapture=()=>{held=null;};
  dialog.addEventListener('keydown',e=>{
    if(requesting||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();show(index+(e.key==='ArrowLeft'?-1:1));
  },{signal:scope.signal});
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  show(index);
  return {render(renderer,dt){
    const w=dialog.clientWidth,h=dialog.clientHeight,r=surface.getBoundingClientRect();
    if(!w||!h||!r.height)return;
    const span=Math.min(r.width,r.height);
    still-=dt;
    if(!held)spin+=dt*(Math.abs(axis)>.15?axis*2.7:still<0&&!reduce?.23:0);
    if(n.pieces[index][4]===4)root.traverse(o=>{
      if(o.userData.slide)o.rotation.y=T.MathUtils.damp(o.rotation.y,doorsOpen?2.15:0,9,dt);
    });
    root.rotation.set(tilt,spin,0);
    camera.setViewOffset(span,span,span/2-r.x-r.width/2,span/2-r.y-r.height/2,w,h);
    const auto=renderer.autoClear;
    try{renderer.autoClear=false;renderer.clearDepth();renderer.render(dim,camera);renderer.render(scene,camera);}finally{renderer.autoClear=auto;}
  },gamepad(device,b,old){
    axis=device.axes[2]||0;
    if(!requesting&&b[4]&&!old[4])show(index-1);
    else if(!requesting&&b[5]&&!old[5])show(index+1);
    else controllerMenuInput(screen,b,old,back);
  },disconnect(){axis=0;},dispose(){scope.abort();release();shade.geometry.dispose();shade.material.dispose();reflection.dispose();screen.remove();dialog.classList.remove('nc-open');}};
}
