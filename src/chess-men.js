import * as THREE from 'three';

// Drawn for TradeCity. The wide bases and open silhouettes stay legible on a phone.
const silhouettes={
  p:'M31 74 C42 69 43 58 42 51 H35 V44 H43 C33 33 42 22 50 22 C61 22 67 33 57 44 H65 V51 H58 C57 60 60 70 69 74 Z',
  r:'M29 74 C38 69 39 62 40 45 L33 39 V23 H41 V31 H46 V23 H54 V31 H59 V23 H67 V39 L60 45 C61 62 62 69 71 74 Z',
  n:'M28 74 C30 64 35 56 45 51 L53 42 L42 44 L33 49 L23 42 L27 33 L36 29 L45 19 L48 12 L53 22 C68 22 76 36 74 50 C73 61 65 68 71 74 Z',
  b:'M29 74 C42 70 43 60 42 54 H34 V47 H45 C34 41 35 32 43 24 L50 14 L55 21 L49 31 L53 33 L59 25 C69 35 64 44 55 47 H66 V54 H58 C58 64 63 71 71 74 Z',
  q:'M27 74 C40 67 42 57 39 52 L27 29 L42 38 L44 20 L50 31 L56 20 L58 38 L73 29 L61 52 C58 57 60 67 73 74 Z',
  k:'M28 74 C39 66 42 58 39 50 C30 45 25 39 30 33 C35 28 41 30 46 34 V23 H37 V16 H46 V7 H54 V16 H63 V23 H54 V34 C59 30 65 28 70 33 C75 39 70 45 61 50 C58 58 61 66 72 74 Z',
};
const colors={w:['#fff4d9','#dcb581','#b78851','#573923','#fff8df'],b:['#6c6254','#3e3932','#231f1b','#140f0d','#aca08a']};
const images=new Map();

export function chessManImage(type,color){
  const key=color+type;
  if(images.has(key))return images.get(key);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=160;
  const ctx=canvas.getContext('2d');
  ctx.scale(1.6,1.6);
  const [light,middle,shade,outline,glint]=colors[color];
  const body=new Path2D(silhouettes[type]);
  const base=new Path2D('M29 70 H71 Q76 70 78 77 L83 83 Q86 90 79 91 H21 Q14 90 17 83 L22 77 Q24 70 29 70 Z');
  const gradient=ctx.createLinearGradient(25,24,79,77);
  gradient.addColorStop(0,light);gradient.addColorStop(.41,middle);gradient.addColorStop(1,shade);
  ctx.fillStyle=gradient;ctx.strokeStyle=outline;ctx.lineWidth=2.7;ctx.lineJoin='round';
  ctx.fill(body);ctx.stroke(body);ctx.fill(base);ctx.stroke(base);
  ctx.strokeStyle=glint;ctx.globalAlpha=.62;ctx.lineWidth=1.7;
  ctx.beginPath();ctx.moveTo(28,78);ctx.quadraticCurveTo(50,74,72,78);ctx.stroke();
  ctx.beginPath();ctx.moveTo(25,86);ctx.lineTo(75,86);ctx.stroke();ctx.globalAlpha=1;
  if(type==='n'){
    ctx.fillStyle=outline;ctx.beginPath();ctx.arc(46,33,2.25,0,Math.PI*2);ctx.fill();
  }else if(type==='q'){
    for(const [x,y] of [[27,26],[44,17],[56,17],[73,26]]){
      ctx.fillStyle=light;ctx.strokeStyle=outline;ctx.lineWidth=1.8;
      ctx.beginPath();ctx.arc(x,y,3.5,0,Math.PI*2);ctx.fill();ctx.stroke();
    }
  }
  const url=canvas.toDataURL();images.set(key,url);return url;
}

const bodies={
  p:[[.010,.010],[.010,.019],[.005,.025],[.004,.034],[.010,.038],[.012,.044],[.010,.052],[.003,.058],[.001,.058]],
  r:[[.014,.010],[.013,.020],[.009,.026],[.009,.046],[.014,.049],[.015,.058],[.010,.058],[.001,.056]],
  n:[[.012,.010],[.012,.023],[.009,.027],[.001,.031]],
  b:[[.014,.010],[.013,.019],[.006,.028],[.005,.046],[.010,.049],[.010,.054],[.004,.057],[.009,.064],[.010,.072],[.007,.079],[.002,.087],[.001,.088]],
  q:[[.015,.010],[.014,.022],[.008,.030],[.006,.055],[.010,.064],[.013,.073],[.010,.080],[.003,.083],[.001,.081]],
  k:[[.016,.010],[.015,.022],[.009,.032],[.007,.059],[.012,.069],[.015,.077],[.012,.083],[.004,.086],[.001,.086]],
};
const lathe=points=>new THREE.LatheGeometry(points.map(([r,y])=>new THREE.Vector2(r,y)),18);

export function chessManModels(){
  const base=lathe([[.001,0],[.020,0],[.024,.003],[.024,.008],[.019,.012],[.017,.017],[.001,.017]]);
  const bead=new THREE.SphereGeometry(.004,9,7);
  const knight=new THREE.Shape();
  knight.moveTo(-.012,.025);knight.bezierCurveTo(-.011,.043,.011,.047,.008,.064);
  knight.lineTo(-.007,.058);knight.lineTo(-.015,.065);knight.lineTo(-.005,.074);knight.lineTo(.005,.084);
  knight.lineTo(.009,.077);knight.bezierCurveTo(.021,.075,.022,.052,.014,.038);knight.lineTo(.014,.025);knight.closePath();
  const horse=new THREE.ExtrudeGeometry(knight,{depth:.011,bevelEnabled:true,bevelSize:.0018,bevelThickness:.0018,bevelSegments:2,curveSegments:7});
  horse.translate(0,0,-.0055);
  const bodies3d=Object.fromEntries(Object.entries(bodies).map(([type,profile])=>[type,lathe(profile)]));
  return (builder,type,material,x,y,z,turn)=>{
    const {mesh,box}=builder;
    const style={rotation:[0,turn,0],shadow:false};
    mesh(base.clone(),material,x,y,z,style);mesh(bodies3d[type].clone(),material,x,y,z,style);
    if(type==='n')mesh(horse.clone(),material,x,y,z,style);
    else if(type==='r')for(let i=0;i<4;i++){
      const theta=i*Math.PI/2;
      box(x+.011*Math.sin(theta),y+.062,z+.011*Math.cos(theta),.008,.010,.008,material,style);
    }
    else if(type==='q')for(let i=0;i<6;i++){
      const theta=i*Math.PI/3;
      mesh(bead.clone(),material,x+.012*Math.sin(theta),y+.084,z+.012*Math.cos(theta),style);
    }
    else if(type==='k'){
      box(x,y+.095,z,.006,.024,.006,material,style);
      box(x,y+.100,z,.020,.006,.007,material,style);
    }
  };
}
