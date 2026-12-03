import * as THREE from 'three';
import { parkGameTables,parkGameSeat } from './accra-park-layout.js';
import { golfHoles } from './park-golf-rules.js';
import { poolSurface } from './park-pool-rules.js';

const flat={shadow:false};
const material=(color,roughness=.76)=>new THREE.MeshStandardMaterial({color,roughness});

export function buildNewParkGames(b,m,paintedSign){
  const {box,block,cylinder,ellipsoid,floor,mesh,seat}=b;
  const bronze=material('#c29a5c',.46), black=material('#182b25'), timber=material('#76513c'), ivory=material('#dbc9a6');
  const felt=material('#366951'), greens=[material('#698c50'),material('#678344'),material('#597c51')];
  const base=m.paver[3].clone();base.color.set('#ccbca2');
  const cloth=material('#e3b47f'), line=material('#8f6a55');
  const ballColors=['#fff6dc','#ddb94b','#375eab','#aa4937','#865889','#da803f','#2d6447','#7f4939','#252c27'].map(color=>material(color,.3));

  function board(title,detail,x,z,width,facing=0,y=1.55){
    const plaque=paintedSign([
      {text:title,y:61,size:75,family:'Georgia',weight:700,color:'#ffedc4'},
      {text:detail,y:133,size:27,family:'"Barlow Condensed"',weight:800,color:'#f7d396'},
    ],'#233f35',860,166);
    plaque.emissive.set('#879678');plaque.emissiveIntensity=.22;
    box(x,y,z,width+.12,.64,.13,timber);
    for(const side of [-1,1]){
      box(x+side*width*.38,y*.42,z,.09,y*.93,.12,black);
      block(x+side*width*.38,z,.12,.17,0,y+.3);
    }
    mesh(new THREE.PlaneGeometry(width,.58),plaque,x,y,z+Math.cos(facing)*.069,{rotation:[0,facing,0],shadow:false});
  }
  function chair(spec){
    const {x,y,z,facing,label}=spec;
    box(x,.44+y,z,.48,.072,.46,timber);
    for(const dx of [-.18,.18])for(const dz of [-.16,.16])box(x+dx,.22+y,z+dz,.046,.44,.046,black);
    const backX=Math.abs(Math.sin(facing))>.7;
    const bx=x-Math.sin(facing)*.20,bz=z+Math.cos(facing)*.20;
    box(bx,.79+y,bz,backX?.062:.47,.16,backX?.47:.062,timber);
    for(const side of [-1,1]){
      const ux=Math.cos(facing)*side*.18,uz=Math.sin(facing)*side*.18;
      box(bx+ux,.58+y,bz+uz,.045,.31,.045,black);
    }
    seat(x,y,z,facing,label);
    block(x,z,.38,.36,0,.49+y);
  }

  floor(11.52,104.96,11.9,6.35,.027,base,.09);
  floor(34.52,105.0,8.6,3.50,.027,base,.09);
  floor(43.82,107.43,8.2,3.6,.027,base,.09);
  // A shallow, open pavilion keeps both sides of the billiards tables accessible.
  for(const x of [6.65,16.55])for(const z of [102.65,105.98]){
    box(x,1.57,z,.16,3.14,.16,black);block(x,z,.18,.18,0,3.17);
  }
  for(const x of [6.66,16.56])box(x,3.01,104.35,.21,.23,4.4,timber);
  for(let i=0;i<18;i++){
    box(6.57+i*.59,3.12,104.25,.56,.13,4.4,i%3===1?black:felt,{rotation:[.10,0,0]});
  }
  for(const x of [8.4,14.65])box(x,2.92,104.95,1.55,.045,.08,ivory,flat);
  board('Parkside Billiards','8-BALL  ·  TABLES A & B',11.53,102.39,3.65,0,1.91);
  board('Kite & Calabash','PROMENADE  ·  TABLES A & B',34.28,103.65,2.32);
  board('Dots and Boxes','PROMENADE  ·  TABLES A & B',43.9,106.02,2.38);
  for(const table of parkGameTables.filter(game=>game.annex)){
    const {x,z,id,station}=table;
    const pool=id==='eight-ball',w=pool?2.77:1.42,d=pool?1.50:.92;
    box(x,.74,z,w,.24,d,timber);
    box(x,.874,z,w-.14,.027,d-.13,pool?felt:cloth,flat);
    for(const dx of [-w*.33,w*.33])for(const dz of [-d*.34,d*.34]){
      box(x+dx,.36,z+dz,.095,.72,.095,black);box(x+dx,.045,z+dz,.145,.075,.15,timber);
    }
    block(x,z,w,d,0,.886,true);
    if(pool){
      for(const edge of [-1,1]){
        for(const side of [-1,1])box(x+side*.68,.909,z+edge*.704,1.18,.05,.08,black);
        box(x+edge*1.332,.906,z,.075,.05,1.20,black);
      }
      for(const pocket of poolSurface.holes){
        cylinder(x+pocket.x-poolSurface.width/2,.893,z+pocket.y-poolSurface.height/2,.074,.07,.025,black,flat,14);
      }
      for(let column=0;column<5;column++)for(let row=0;row<=column;row++){
        ellipsoid(x+.42+column*.049,.913,z+(row-column*.5)*.057,.028,.028,.028,ballColors[(column*2+row+1)%8+1],flat);
      }
      ellipsoid(x-.68,.914,z,.029,.029,.029,ballColors[0],flat);
      box(x-.27,.900,z+.44,.95,.02,.021,ivory,{rotation:[0,.12,0],shadow:false});
    }else if(id==='kite-calabash'){
      for(const [index,color] of ['#995740','#5c638d','#4a7868','#bc8648'].entries()){
        box(x+(index-1.5)*.23,.9,z,.14,.014,.21,material(color),{rotation:[0,(index-1.5)*.23,0],shadow:false});
      }
    }else{
      box(x,.894,z,.54,.015,.45,ivory,flat);
      for(let column=0;column<5;column++)for(let row=0;row<4;row++)
        cylinder(x+(column-2)*.102,.905,z+(row-1.5)*.103,.011,.011,.004,line,flat,8);
      box(x+.35,.904,z+.04,.19,.013,.016,line,{rotation:[0,.15,0],shadow:false});
    }
    const label=paintedSign([{text:station,y:41,size:76,family:'Georgia',weight:700,color:'#f7e6bd'}],'#26483a',210,86);
    mesh(new THREE.PlaneGeometry(.29,.105),label,x,.749,z+d/2+.002,{shadow:false});
    for(const side of [-1,1,-2,2].slice(0,table.seats)){
      const spec=parkGameSeat(table,side);
      chair({...spec,tableId:table.tableId,index:[-1,1,-2,2].indexOf(side)});
    }
  }

  // Three oversize short holes, with the same positions as the playable plans.
  floor(23.29,163.56,29,5.3,.018,base,.12);
  for(const [index,hole] of golfHoles.entries()){
    const [x,z]=hole.world,{width,height,tee,holes,barriers,slope}=hole;
    const flag=holes[0];
    floor(x+width/2,z+height/2,width,height,.064,greens[index],.15);
    for(const l of [0,height])box(x+width/2,.117,z+l,width+.18,.115,.11,ivory);
    for(const l of [0,width])box(x+l,.117,z+height/2,.11,.115,height,ivory);
    for(const wall of barriers)box(x+wall.x+wall.w/2,.182,z+wall.y+wall.h/2,wall.w,.25,wall.h,ivory);
    if(slope){
      const radians=-slope.ay*.19;
      box(x+slope.x+slope.w/2,.091,z+slope.y+slope.h/2,slope.w,.070,slope.h,greens[0],
        {rotation:[radians,0,0],shadow:false});
      for(let n=1;n<=3;n++)box(x+slope.x+slope.w*n/4,.109,z+slope.y+slope.h*.58,.06,.008,slope.h*.8,greens[2],flat);
    }
    cylinder(x+flag.x,.07,z+flag.y,.176,.176,.018,black,flat,20);
    cylinder(x+flag.x,.51,z+flag.y,.017,.019,.86,bronze,flat,10);
    box(x+flag.x+.153,.852,z+flag.y,.30,.17,.017,cloth);
    cylinder(x+tee[0],.069,z+tee[1],.109,.109,.012,ivory,flat,18);
    board(hole.name,`HOLE ${index+1}  ·  PUTTING GARDEN`,x+1.38,z+height+.57,2.04,0,1.02);
  }
  board('Lakeside Putting Garden','MINI GOLF  ·  THREE HOLES',15.35,159.75,3.6,Math.PI,1.53);
}
