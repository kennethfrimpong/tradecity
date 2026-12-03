import * as THREE from 'three';
import { events } from './recreation-layout.js';

export function buildParkEventSites(b,materials,paintedSign) {
  const {box,cylinder,line,mesh,block}=b;
  const flat={shadow:false}, dark=new THREE.MeshStandardMaterial({color:'#294636'}),
    copper=new THREE.MeshStandardMaterial({color:'#9b6337'}),paint=new THREE.MeshStandardMaterial({color:'#ecdfae'});
  function sign(id,x,z,label){
    const event=events[id];
    const plate=paintedSign([
      {text:event.name.toUpperCase(),y:55,size:91,color:'#fff3c9',family:'"Barlow Condensed"',weight:800},
      {text:label,y:129,size:42,color:'#dfb881',family:'"Barlow Condensed"',weight:700},
    ],'#254339',720,170);
    box(x,.81,z,.115,1.62,.11,dark);
    block(x,z,.16,.16,0,1.6,true);
    box(x,1.5,z,1.84,.48,.085,dark);
    for(const direction of [-1,1])mesh(new THREE.PlaneGeometry(1.78,.44),plate,x,1.5,z+direction*.047,
      {rotation:[0,direction===1?0:Math.PI,0],shadow:false});
  }
  sign('pilolo',52.9,118.45,'HUNT START & FINISH');
  sign('ampe',58.45,129.4,'CLAP & STEP');
  sign('chaskele',54.65,143.52,'TARGET COURT');
  sign('penalties',75.27,141.44,'FIVE KICKS');
  const clay=materials.earth.clone();clay.color.set('#a76e4b');
  const turf=materials.earth.clone();turf.color.set('#4d6944');
  const court=(x,z,width,depth,ground)=>{
    box(x,.04,z,width,.045,depth,ground,flat);
    for(const side of [-1,1]){
      box(x+side*(width/2-.08),.066,z,.057,.01,depth-.14,paint,flat);
      box(x,.066,z+side*(depth/2-.08),width-.14,.01,.057,paint,flat);
    }
  };
  court(59.7,128,3.35,2.88,clay);
  for(const x of [59.1,60.3])cylinder(x,.067,128,.33,.33,.012,paint,flat,24);
  court(54.3,145.9,3.8,4.1,clay);
  for(const x of [53.3,54.3,55.3]){
    cylinder(x,.39,147.05,.17,.21,.43,copper,flat,12);
    cylinder(x,.61,147.05,.17,.17,.016,paint,flat,12);
    box(x,.14,147.05,.53,.19,.48,materials.laminate,flat);
  }
  court(74,144.25,5.2,4.6,turf);
  const at=146.35;
  for(const x of [72.18,75.82])line([x,.03,at],[x,1.65,at],.041,paint,flat);
  line([72.18,1.65,at],[75.82,1.65,at],.041,paint,flat);
  const net=new THREE.MeshStandardMaterial({color:'#b9b9a1',transparent:true,opacity:.5});
  for(let x=72.18;x<75.9;x+=.22)line([x,1.64,at],[x,.036,at+.52],.009,net,flat);
  for(let y=.05;y<1.64;y+=.19){
    const z=at+.52*(1-y/1.65);line([72.18,y,z],[75.82,y,z],.009,net,flat);
  }
  cylinder(74,.069,143.08,.078,.078,.015,paint,flat,16);
}
