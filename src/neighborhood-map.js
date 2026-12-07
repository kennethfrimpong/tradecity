import { mallMapCenter } from './mall-wing-layout.js';
import { symbols } from './atlas-catalog.js';
import { districtMapView, drawDistrictMap, drawMallMap } from './district-map.js';

const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
const defaultCamera=layer=>layer==='street'?{x:districtMapView.x,z:districtMapView.z,zoom:1}:{...mallMapCenter,zoom:1};

export function createNeighborhoodMap({root,player,getLayer,onPick,onLayerChange}) {
  const canvas=root.querySelector('canvas');
  const surface=root.querySelector('.map-surface');
  const pins=root.querySelector('.map-pins');
  const view=root.querySelector('[data-map-view]');
  const zoomIn=root.querySelector('[data-zoom-in]');
  const zoomOut=root.querySelector('[data-zoom-out]');
  let camera=defaultCamera(view.value);
  let layout, route, target, extraLabel='', frame=0, frameRoute=false;
  let markers=[];
  const pointers=new Map();

  function limit() {
    const center=defaultCamera(view.value);
    const span=view.value==='street'?[districtMapView.width/2,districtMapView.height/2]:[13,14];
    camera.x=clamp(camera.x,center.x-span[0],center.x+span[0]);
    camera.z=clamp(camera.z,center.z-span[1],center.z+span[1]);
  }

  function invalidate() {
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      draw();
    });
  }

  function setLayer(layer) {
    view.value=layer;
    camera=defaultCamera(layer);
    invalidate();
  }

  function setData({candidates,path,selected,notice,focusRoute}) {
    route=path;
    target=selected;
    extraLabel=notice;
    frameRoute=focusRoute;
    markers=candidates.map(place=>{
      const pin=document.createElement('button');
      pin.type='button';
      pin.className='map-pin';
      pin.hidden=true;
      pin.dataset.kind=place.kind;
      const real=place.real&&!place.real.preview;
      if(real)pin.dataset.merchant='real';
      pin.setAttribute('aria-label',place.name+(real?' · Real shop':'')+' on the map');
      pin.setAttribute('aria-pressed',String(place===target));
      pin.title=place.name;
      const mark=document.createElement('i');
      mark.textContent=real?'✓':symbols[place.kind];
      mark.setAttribute('aria-hidden','true');
      const label=document.createElement('span');
      label.textContent=place.name;
      label.setAttribute('aria-hidden','true');
      label.hidden=!(place.area || place.featured || place.boardGame || place.id.endsWith('-link') || place===target);
      pin.append(mark,label);
      pin.onclick=()=>onPick(place);
      return {place,pin,label};
    });
    pins.replaceChildren(...markers.map(({pin})=>pin));
    invalidate();
  }

  function drawPlan(paint) {
    return view.value==='street'?drawDistrictMap(canvas,undefined,camera,paint):drawMallMap(canvas,Number(view.value),undefined,camera,paint);
  }

  function draw() {
    const theme=getComputedStyle(root);
    let paint;
    if(theme.getPropertyValue('--ui-scheme').trim()==='dark'){
      const raised=theme.getPropertyValue('--ui-surface-2').trim();
      paint={
        ground:theme.getPropertyValue('--ui-surface').trim(),
        grid:raised,
        block:raised,
        pavement:raised,
        plaza:raised,
        outline:theme.getPropertyValue('--ui-drop').trim(),
      };
    }
    layout=drawPlan(paint);
    if(!layout)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(frameRoute&&route?.length){
      const xs=route.map(point=>point[0]), zs=route.map(point=>point[1]);
      const minX=Math.min(...xs), maxX=Math.max(...xs), minZ=Math.min(...zs), maxZ=Math.max(...zs);
      const base=layout.scale/camera.zoom;
      const zoom=clamp(Math.min((w-110)/(maxX-minX+4),(h-91)/(maxZ-minZ+4))/base,1,view.value==='street'?3.05:1.6);
      camera=zoom>1?{x:(minX+maxX)/2,z:(minZ+maxZ)/2,zoom}:defaultCamera(view.value);
      limit();
      layout=drawPlan(paint);
    }
    frameRoute=false;
    const {ctx,X,Z}=layout;
    if(route?.length>1){
      ctx.beginPath();
      route.forEach(([x,z],i)=>i?ctx.lineTo(X(x),Z(z)):ctx.moveTo(X(x),Z(z)));
      ctx.strokeStyle='#102420';ctx.lineWidth=7.2;ctx.lineCap=ctx.lineJoin='round';ctx.stroke();
      ctx.strokeStyle='#ffd075';ctx.lineWidth=3.7;ctx.setLineDash([7,5]);ctx.stroke();ctx.setLineDash([]);
      const [ex,ez]=route.at(-1), endX=X(ex),endY=Z(ez);
      ctx.beginPath();ctx.arc(endX,endY,5,0,Math.PI*2);
      ctx.lineWidth=1.5;ctx.strokeStyle='#1b251c';ctx.fillStyle='#ffcf74';ctx.fill();ctx.stroke();
      if(extraLabel){
        ctx.font='700 13px "Barlow Condensed",sans-serif';
        ctx.textAlign=endX>w*.68?'right':'left';
        const x=endX+(endX>w*.68?-10:10), y=endY-10;
        ctx.lineWidth=3;ctx.lineJoin='round';ctx.strokeStyle='#122623';
        ctx.strokeText(extraLabel,x,y);
        ctx.fillStyle='#fff1cf';ctx.fillText(extraLabel,x,y);
      }
    }

    const sameLevel = view.value===getLayer() || (view.value==='street'&&getLayer()==='0');
    const px=X(player.x),pz=Z(player.z);
    if(sameLevel){
      ctx.save();ctx.translate(px,pz);
      ctx.rotate(player.facing);
      ctx.beginPath();ctx.arc(0,0,12,0,Math.PI*2);ctx.fillStyle='#19302b';ctx.strokeStyle='#d5f3d2';ctx.lineWidth=1.3;ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5.4,5);ctx.lineTo(0,2.6);ctx.lineTo(-5.4,5);ctx.closePath();ctx.fillStyle='#d5f3d2';ctx.fill();
      ctx.restore();
    }

    const taken=[];
    const labels=[];
    const placed=[];
    const padding=18;
    for(const {place,pin,label} of markers){
      const [x,z]=place===target?place.point:place.mapPoint;
      const xx=X(x), yy=Z(z);
      const onScreen=xx>padding&&xx<w-padding&&yy>padding&&yy<h-padding;
      const crowdsPin=taken.some(([cx,cy])=>Math.hypot(cx-xx,cy-yy)<34);
      const coversPlayer=sameLevel&&Math.hypot(px-xx,pz-yy)<22;
      pin.hidden=!(onScreen&&(!crowdsPin&&!coversPlayer || place===target));
      if(pin.hidden)continue;
      taken.push([xx,yy]);
      pin.style.setProperty('--pin-x',xx+'px');
      pin.style.setProperty('--pin-y',yy+'px');
      placed.push({place,pin,label,xx,yy});
    }
    // Labels go on after every pin is down, so a name never covers another place's pin
    // (or the player) as well as never covering another name. The target is placed first.
    placed.sort((a,b)=>(b.place===target)-(a.place===target));
    for(const {place,pin,label,xx,yy} of placed){
      if(!(place.area || place.featured || place.boardGame || place.id.endsWith('-link') || place===target)){label.hidden=true;continue;}
      label.hidden=false;
      const width=label.offsetWidth;
      const rightX=xx+14,leftX=xx-14-width;
      const fits=x=>x>=4&&x+width<=w-4;
      const coversPin=x=>taken.some(([cx,cy])=>(cx!==xx||cy!==yy)&&Math.abs(cy-yy)<23&&cx+12>x&&cx-12<x+width)||
        sameLevel&&Math.abs(pz-yy)<20&&px+9>x&&px-9<x+width;
      const clear=x=>fits(x)&&!coversPin(x)&&!labels.some(([a,y,l])=>Math.abs(y-yy)<19&&x<a+l+3&&x+width+3>a);
      const choices=place.labelLeft?[leftX,rightX]:[rightX,leftX];
      const labelX=choices.find(clear)??(place===target?choices.find(fits):undefined);
      label.hidden=labelX===undefined;
      pin.classList.toggle('label-left',labelX===leftX);
      if(!label.hidden)labels.push([labelX,yy,width]);
    }

    zoomIn.disabled=camera.zoom>=(view.value==='street'?4.6:2.8)-.01;
    zoomOut.disabled=camera.zoom<=1;
  }

  function zoomBy(factor,anchor) {
    const max=view.value==='street'?4.6:2.8;
    const zoom=clamp(camera.zoom*factor,1,max);
    if(zoom===camera.zoom)return;
    if(zoom===1){
      camera=defaultCamera(view.value);
    }else{
      if(anchor && layout){
        const [x,y]=anchor;
        const adjustment=(1-camera.zoom/zoom)/layout.scale;
        camera.x+=(x-canvas.clientWidth/2)*adjustment;
        camera.z+=(y-canvas.clientHeight/2)*adjustment;
      }
      camera.zoom=zoom;
      limit();
    }
    invalidate();
  }

  function pan(dx,dy) {
    if(!layout)return;
    camera.x-=dx/layout.scale;
    camera.z-=dy/layout.scale;
    limit();
    invalidate();
  }

  view.onchange=()=>{setLayer(view.value);onLayerChange();};
  root.querySelector('[data-you]').onclick=()=>{
    setLayer(getLayer());
    camera={x:player.x,z:player.z,zoom:view.value==='street'?2.45:1.32};
    onLayerChange();
    invalidate();
  };
  root.querySelector('[data-fit]').onclick=()=>setLayer(view.value);
  zoomIn.onclick=()=>zoomBy(1.37);
  zoomOut.onclick=()=>zoomBy(1/1.37);

  surface.onpointerdown=event=>{
    if(event.target.closest('button') || event.button!==0 || pointers.size===2)return;
    surface.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,[event.clientX,event.clientY]);
  };
  surface.onpointermove=event=>{
    const prior=pointers.get(event.pointerId);
    if(!prior)return;
    const pair=[...pointers.entries()].find(([id])=>id!==event.pointerId)?.[1];
    const next=[event.clientX,event.clientY];
    pointers.set(event.pointerId,next);
    const dx=next[0]-prior[0],dy=next[1]-prior[1];
    if(pair){
      const before=Math.hypot(prior[0]-pair[0],prior[1]-pair[1]);
      const after=Math.hypot(next[0]-pair[0],next[1]-pair[1]);
      const bounds=canvas.getBoundingClientRect();
      if(before>14)zoomBy(after/before,[(next[0]+pair[0])/2-bounds.left,(next[1]+pair[1])/2-bounds.top]);
      pan(dx/2,dy/2);
    }else pan(dx,dy);
  };
  surface.onlostpointercapture=event=>pointers.delete(event.pointerId);
  surface.addEventListener('wheel',event=>{
    event.preventDefault();
    const bounds=canvas.getBoundingClientRect();
    zoomBy(Math.exp(-clamp(event.deltaY,-85,85)*.005),[event.clientX-bounds.left,event.clientY-bounds.top]);
  },{passive:false});
  surface.onkeydown=event=>{
    if(event.target!==surface)return;
    const directions={ArrowLeft:[38,0],ArrowRight:[-38,0],ArrowUp:[0,38],ArrowDown:[0,-38]};
    const delta=directions[event.key];
    if(delta)pan(...delta);
    else if(event.key==='+'||event.key==='=')zoomBy(1.37);
    else if(event.key==='-')zoomBy(1/1.37);
    else if(event.key==='Home')setLayer(view.value);
    else return;
    event.preventDefault();
  };

  new ResizeObserver(invalidate).observe(canvas);
  new MutationObserver(invalidate).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change',invalidate);
  return { setLayer,setData,info:()=>({x:camera.x,z:camera.z,zoom:camera.zoom}) };
}
