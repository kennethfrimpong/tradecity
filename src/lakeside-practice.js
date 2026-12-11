import * as THREE from 'three';
import { golfClubs,golfRange,golfWorldPoint,simulateGolfShot } from './lakeside-golf-rules.js';
import { h } from './business/kit.js';

export function practiceRange(scene){
  const ball=new THREE.Mesh(new THREE.SphereGeometry(.075,14,10),new THREE.MeshStandardMaterial({color:'#fffdf4'}));
  scene.add(ball);ball.visible=false;
  const club=h('select',{'aria-label':'Practice club'},Object.entries(golfClubs).map(([id,c])=>h('option',{value:id},c.name)));
  club.value='wedge';
  const power=h('input',{type:'range',min:5,max:100,value:70,'aria-label':'Practice swing power'});
  const label=h('output','70%');power.oninput=()=>label.textContent=power.value+'%';
  const result=h('span',{role:'status'},'Aim down the range');
  let flight,start=0,open=false;
  const hit=h('button',{type:'button',onclick:()=>{
    if(flight)return;
    flight=simulateGolfShot(golfRange,golfRange.tee,{club:club.value,power:Number(power.value),angle:0},true);
    start=performance.now();hit.disabled=true;result.textContent='Ball in flight';
  }},'Hit ball');
  const panel=h('section.lakeside-range',{'aria-label':'Driving range'},club,power,label,hit,result);
  const toggle=h('button.lakeside-cart',{type:'button',onclick:()=>{
    open=!open;toggle.textContent=open?'Leave range':'Practice shots';panel.hidden=!open;
  }},'Practice shots');
  toggle.hidden=panel.hidden=true;document.body.append(toggle,panel);
  return (p,available)=>{
    const near=available&&Math.hypot(p.x+25,p.z-80)<3&&!document.body.dataset.lakesideRound;
    if(!near||!open){flight=null;ball.visible=false;hit.disabled=false;}
    if(!near){open=false;toggle.textContent='Practice shots';}
    toggle.hidden=!near;panel.hidden=!near||!open;
    if(!near||!open)return;
    let sample=[...golfRange.tee];
    let x=sample[0],z=sample[1],y=0;
    if(flight){
      const fraction=Math.min(1,(performance.now()-start)/flight.duration);
      sample=flight.frames[Math.min(flight.frames.length-1,Math.floor(fraction*(flight.frames.length-1)))];
      [x,y,z]=sample;
      if(fraction===1){
        result.textContent=Math.round(Math.hypot(x-7,z))+' m'+(flight.penalty?' · beyond range':'');
        flight=null;hit.disabled=false;
      }
    }
    const [wx,wz]=golfWorldPoint(golfRange,x,z);
    ball.visible=true;ball.position.set(wx,y+.12,wz);
  };
}
