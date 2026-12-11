import * as THREE from 'three';
import { ballRadius,golfClubs,golfRange,golfWorldPoint,simulateGolfShot } from './lakeside-golf-rules.js';
import { shotArt } from './lakeside-shot-art.js';
import { rangeDay,rangeResult } from './range-challenge.js';
import { h } from './business/kit.js';

export function practiceRange(scene, golfAudio){
  const ball=new THREE.Mesh(new THREE.SphereGeometry(ballRadius,16,12),new THREE.MeshStandardMaterial({color:'#fffdf4',roughness:.3}));
  scene.add(ball);ball.visible=false;
  const effects=new THREE.Group();
  scene.add(effects);effects.visible=false;
  const art=shotArt(effects);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  // A small contrasting sight around the ball keeps it legible against turf and sky.
  const sight=new THREE.Mesh(new THREE.RingGeometry(.064,.079,36),
    new THREE.MeshBasicMaterial({color:0xfffced,transparent:true,opacity:.95,depthWrite:false}));
  const outline=new THREE.Mesh(new THREE.RingGeometry(.079,.095,36),
    new THREE.MeshBasicMaterial({color:0x263623,transparent:true,opacity:.75,depthWrite:false}));
  sight.add(outline);sight.rotation.set(-.51,Math.PI/2-.08,0,'YXZ');
  ball.add(sight);sight.visible=false;

  const ring=new THREE.Mesh(new THREE.RingGeometry(1.26,1.5,48).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({color:0xffcf32,side:THREE.DoubleSide}));
  ring.visible=false;scene.add(ring);
  const storageKey='tc.range.best';
  let best,target,restUntil=0,club='iron',flight,start=0,open=false,playedEvents=0,struck=false;
  try{best=JSON.parse(localStorage.getItem(storageKey));}catch{}
  const title=h('strong'),record=h('small'),result=h('span',{role:'status'});
  function showBest(){
    record.textContent=best?.day===target.day&&Number.isFinite(best.error)
      ?'Best today · '+best.error.toFixed(2)+' m away':'Finish within 1.5 m';
  }
  function refreshTarget(){
    target=rangeDay();
    title.textContent='Daily target · '+target.distance+' m';
    showBest();
    result.textContent='Set your power';
    const [x,z]=golfWorldPoint(golfRange,golfRange.tee[0]+target.distance,0);
    ring.position.set(x,.04,z);
  }
  const clubs=Object.entries(golfClubs).filter(([id])=>id!=='putter').map(([id,c])=>
    h('button',{type:'button','aria-pressed':String(id===club),onclick:event=>{
      club=id;
      for(const button of clubs)button.setAttribute('aria-pressed',String(button===event.currentTarget));
      updatePreview();
    }},c.name));
  const power=h('input',{type:'range',min:10,max:100,value:72,'aria-label':'Practice swing power'});
  const label=h('output','72%');
  power.oninput=()=>{label.textContent=power.value+'%';updatePreview();};
  function lock(locked){
    for(const control of [...clubs,power,hit])control.disabled=locked;
  }
  function shot(){
    return simulateGolfShot(golfRange,golfRange.tee,{club,power:Number(power.value),angle:0},true);
  }
  function updatePreview(){
    art.preview.visible=open&&!flight;
    if(art.preview.visible)art.plot(golfRange,shot(),false);
  }
  const hit=h('button',{type:'button',onclick:()=>{
    if(flight)return;
    flight=shot();
    start=performance.now()+650;playedEvents=0;struck=false;lock(true);result.textContent='Swinging…';
    art.preview.visible=false;
  }},'Hit ball');
  function setOpen(value){
    open=value;restUntil=0;
    document.body.toggleAttribute('data-range-practice',open);
    panel.hidden=!open;toggle.hidden=open;
    ring.visible=effects.visible=open;
    sight.visible=false;art.clearTrail();
    if(open)refreshTarget();
    else {flight=null;ball.visible=false;lock(false);}
    updatePreview();
  }
  const panel=h('section.lakeside-range',{'aria-label':'Driving range'},
    h('div.range-line',h('div',title,record),h('button',{type:'button',onclick:()=>setOpen(false)},'Leave range')),
    h('div.range-clubs',clubs),h('label.range-line','Power',power,label),h('div.range-line',result,hit));
  const toggle=h('button.lakeside-cart',{type:'button',onclick:()=>setOpen(true)},'Practice shots');
  toggle.hidden=panel.hidden=true;document.body.append(toggle,panel);
  return (p,available)=>{
    const near=available&&Math.hypot(p.x+25,p.z-80)<3.2&&!document.body.dataset.lakesideRound;
    if(!near&&open)setOpen(false);
    toggle.hidden=!near||open;
    if(!open)return null;
    art.tick(performance.now());
    if(restUntil){
      if(performance.now()<restUntil)return {club,elapsed:0,ball:ball.position,follow:reduced.matches?0:1};
      restUntil=0;sight.visible=false;art.clearTrail();lock(false);updatePreview();
    }
    if(!flight&&rangeDay().day!==target.day)refreshTarget();
    const elapsed=flight?performance.now()-start:0;
    let [x,z]=golfRange.tee,y=0,index=0;
    if(flight&&elapsed>=0){
      if(!struck){
        struck=true;result.textContent='Ball in flight';
        golfAudio?.(club==='wood'?'driver':club,Number(power.value)/100,0);
      }
      const fraction=Math.min(1,elapsed/flight.duration);
      const frames=flight.frames, simTime=fraction*frames.at(-1)[3];
      while(playedEvents<flight.events.length&&flight.events[playedEvents].t<=simTime){
        const ev=flight.events[playedEvents++];
        if(ev.kind==='bounce'){
          golfAudio?.('bounce',.55,0);
          if(!reduced.matches)art.burst('bounce',ball.position);
        }
      }
      while(index+1<frames.length&&frames[index+1][3]<simTime)index++;
      const a=frames[index],b=frames[index+1]??a,f=(simTime-a[3])/(b[3]-a[3]||1);
      x=a[0]+(b[0]-a[0])*f;y=a[1]+(b[1]-a[1])*f;z=a[2]+(b[2]-a[2])*f;
      if(fraction===1){
        if(flight.penalty)result.textContent='Beyond the range';
        else{
          const distance=x-golfRange.tee[0];
          const score=rangeResult(target,distance,z,best);
          best=score.best;showBest();
          try{localStorage.setItem(storageKey,JSON.stringify(best));}catch{}
          if(score.hit)golfAudio?.('cheer',.55,0);
          result.textContent=distance.toFixed(1)+' m · '+(score.hit?'On target!':score.error.toFixed(1)+(distance<target.distance?' m short':' m long'));
        }
        flight=null;restUntil=performance.now()+900;
      }
    }
    const [wx,wz]=golfWorldPoint(golfRange,x,z);
    ball.visible=true;ball.position.set(wx,y+ballRadius+.06*(1-THREE.MathUtils.smoothstep(x,7,9)),wz);
    if(flight&&struck&&!reduced.matches)art.trail(golfRange,flight.frames,index,ball.position);
    sight.visible=elapsed>250;
    return {club,elapsed,ball:ball.position,follow:reduced.matches?0:THREE.MathUtils.smoothstep(elapsed,50,620)};
  };
}
