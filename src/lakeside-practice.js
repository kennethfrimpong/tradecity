import * as THREE from 'three';
import { ballRadius,golfClubs,golfRange,golfWorldPoint,simulateGolfShot } from './lakeside-golf-rules.js';
import { h } from './business/kit.js';

export function practiceRange(scene, golfAudio){
  const ball=new THREE.Mesh(new THREE.SphereGeometry(ballRadius,16,12),new THREE.MeshStandardMaterial({color:'#fffdf4',roughness:.3}));
  scene.add(ball);ball.visible=false;
  const arcPoints=Array.from({length:36},()=>new THREE.Vector3());
  const arcGeo=new THREE.BufferGeometry().setFromPoints(arcPoints);
  const arcLine=new THREE.Line(arcGeo,new THREE.LineBasicMaterial({color:0xf4d57c,transparent:true,opacity:.55}));
  arcLine.visible=false;scene.add(arcLine);
  const landingRing=new THREE.Mesh(
    new THREE.RingGeometry(.38,.52,24).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({color:0xf4d57c,transparent:true,opacity:.65,side:THREE.DoubleSide,depthWrite:false}),
  );
  landingRing.visible=false;scene.add(landingRing);

  const club=h('select',{'aria-label':'Practice club'},Object.entries(golfClubs).filter(([id])=>id!=='putter').map(([id,c])=>h('option',{value:id},c.name)));
  club.value='iron';
  const power=h('input',{type:'range',min:10,max:100,value:72,'aria-label':'Practice swing power'});
  const label=h('output','72%');power.oninput=()=>{label.textContent=power.value+'%';updatePreview();};
  club.onchange=()=>updatePreview();
  const result=h('span',{role:'status'},'Aim down the range');
  let flight,start=0,open=false,playedEvents=0;
  function updatePreview(){
    if(!open||flight){arcLine.visible=landingRing.visible=false;return;}
    const sim=simulateGolfShot(golfRange,golfRange.tee,{club:club.value,power:Number(power.value),angle:0},true);
    const frames=sim.frames;
    for(let i=0;i<arcPoints.length;i++){
      const idx=Math.min(frames.length-1,Math.floor(i/(arcPoints.length-1)*(frames.length-1)));
      const [fx,fy,fz]=frames[idx];
      const [wx,wz]=golfWorldPoint(golfRange,fx,fz);
      arcPoints[i].set(wx,fy+.06,wz);
    }
    arcGeo.setFromPoints(arcPoints);
    arcLine.visible=true;
    const [lx,lz]=golfWorldPoint(golfRange,frames.at(-1)[0],frames.at(-1)[2]);
    landingRing.position.set(lx,.035,lz);
    landingRing.visible=true;
  }
  const hit=h('button',{type:'button',onclick:()=>{
    if(flight)return;
    flight=simulateGolfShot(golfRange,golfRange.tee,{club:club.value,power:Number(power.value),angle:0},true);
    start=performance.now();playedEvents=0;hit.disabled=true;result.textContent='Ball in flight';
    arcLine.visible=landingRing.visible=false;
    golfAudio?.(club.value==='wedge'?'wedge':club.value==='iron'?'iron':'driver',Number(power.value)/100,0);
  }},'Hit ball');
  const panel=h('section.lakeside-range',{'aria-label':'Driving range'},club,power,label,hit,result);
  const toggle=h('button.lakeside-cart',{type:'button',onclick:()=>{
    open=!open;toggle.textContent=open?'Leave range':'Practice shots';panel.hidden=!open;
    updatePreview();
  }},'Practice shots');
  toggle.hidden=panel.hidden=true;document.body.append(toggle,panel);
  return (p,available)=>{
    const near=available&&Math.hypot(p.x+25,p.z-80)<3.2&&!document.body.dataset.lakesideRound;
    if(!near||!open){flight=null;ball.visible=arcLine.visible=landingRing.visible=false;hit.disabled=false;}
    if(!near){open=false;toggle.textContent='Practice shots';}
    toggle.hidden=!near;panel.hidden=!near||!open;
    if(!near||!open)return false;
    if(!arcLine.visible&&!flight)updatePreview();
    let sample=[...golfRange.tee],x=sample[0],z=sample[1],y=0;
    if(flight){
      const fraction=Math.min(1,(performance.now()-start)/flight.duration);
      const frames=flight.frames, simTime=fraction*frames.at(-1)[3];
      while(playedEvents<flight.events.length&&flight.events[playedEvents].t<=simTime){
        const ev=flight.events[playedEvents++];
        if(ev.kind==='bounce')golfAudio?.('bounce',.55,0);
      }
      let idx=0;
      while(idx+1<frames.length&&frames[idx+1][3]<simTime)idx++;
      const a=frames[idx],b=frames[idx+1]??a,f=(simTime-a[3])/(b[3]-a[3]||1);
      x=a[0]+(b[0]-a[0])*f;y=a[1]+(b[1]-a[1])*f;z=a[2]+(b[2]-a[2])*f;
      if(fraction===1){
        result.textContent=Math.round(Math.hypot(x-7,z))+' m'+(flight.penalty?' · beyond range':'');
        flight=null;hit.disabled=false;updatePreview();
      }
    }
    const [wx,wz]=golfWorldPoint(golfRange,x,z);
    ball.visible=true;ball.position.set(wx,y+ballRadius,wz);
    return true;
  };
}
