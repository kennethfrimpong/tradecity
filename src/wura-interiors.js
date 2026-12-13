import * as T from 'three';
import {wuraWordmark} from './wura-wordmark.js';

// All options share the room's walkable footprint, table IDs, waiter paths
// and counter. Build only the room the client is looking at.
export function diningRoom(search){
  const choice=new URLSearchParams(search).get('diningRoom');
  return ['classic','ember','gallery'].includes(choice)?choice:'palm';
}

const pi=Math.PI;
function grain(ink,streak){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
  const c=canvas.getContext('2d');
  c.fillStyle=ink;c.fillRect(0,0,512,512);
  let seed=698;
  for(let i=0;i<1600;i++){
    seed=seed*16807%2147483647;
    const x=seed/2147483647*512;
    c.beginPath();c.moveTo(x,0);
    c.bezierCurveTo(x+3,134,x+5*Math.sin(i),363,x,512);
    c.strokeStyle=i%3?streak:'#1f090b';c.globalAlpha=.046+.038*Math.sin(i*33);
    c.lineWidth=i%7===0?4:.93;c.stroke();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
  const m=new T.MeshStandardMaterial({map,roughness:.56});
  m.userData.uvScale=.7;return m;
}

export function interior(b,id,{stone,brass,bronze,glow,lacquer,china,espresso,oxblood}){
  const palm=id==='palm',ember=id==='ember',gallery=id==='gallery';
  const {mesh,box,cylinder,line}=b;
  const mat=(color,roughness=.66,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const unlit=color=>new T.MeshBasicMaterial({color,toneMapped:false});
  const flat={shadow:false};
  const timber=grain(palm?'#a06337':ember?'#441c20':'#8a2d23',palm?'#fdc57c':'#dc8673');
  const plaster=mat(palm?0xfff8eb:ember?0x441721:0xf8eeee);
  const lacquered=mat(0xac081a,.27);
  const red=mat(0x950d25,.76),opal=unlit(ember?0xffc384:0xfff4d9);
  const light=unlit(ember?0xd8874d:palm?0xffebc6:0xfff6ed);
  const deep=mat(ember?0x1c1420:palm?0x1c4937:0x801220);
  const chairs=palm?deep:ember?red:lacquered;
  chairs.side=light.side=T.DoubleSide;
  const base=ember?timber:stone;
  const panel=(x,y,z,w,h,d,m)=>box(x,y,z,w,h,d,m,flat);
  const hoop=(x,y,z,r,t,m,aspect=1)=>mesh(new T.TorusGeometry(r,t,6,64).scale(1,aspect,1),m,x,y,z,{shadow:false,rotation:[pi/2,0,0]});
  const orb=(x,y,z,r,m=opal,v=1)=>mesh(new T.SphereGeometry(r,20,14).scale(1,v,1),m,x,y,z,flat);
  function arch(x,z,floor,spring,r,material,depth,side=0){
    const path=new T.Shape();
    path.moveTo(-r,floor-spring);path.lineTo(-r,0);path.absarc(0,0,r,pi,0,true);
    path.lineTo(r,floor-spring);path.closePath();
    const shape=new T.ExtrudeGeometry(path,{depth,bevelEnabled:false,curveSegments:22});
    mesh(shape,material,x,spring,z,{rotation:[0,-side*pi/2,0],shadow:false});
  }
  const leaves=[mat(0x16452d),mat(0x356329),mat(0x688439),mat(0x27553d)];
  leaves.forEach(m=>m.side=T.DoubleSide);
  function palmFronds(x,y,z,s){
    // Swept, creased leaves with a bowed spine and tapered tips.
    for(let i=0;i<17;i++){
      const a=i*2.4,r=(.23+.031*i)*s,len=(1.18-.034*i)*s;
      const geo=new T.PlaneGeometry(1,1,2,10);
      const pos=geo.attributes.position;
      for(let j=0;j<=10;j++){
        const t=j/10,p=r*Math.pow(t,1.26);
        const w=.126*s*Math.sin(t*pi)**.7;
        const h=len*t+.32*s*Math.sin(t*pi)-.012*i*t*t*s;
        for(let k=-1;k<=1;k++)pos.setXYZ(j*3+k+1,p*Math.cos(a)+w*k*Math.sin(a),
          h-.044*s*Math.abs(k)*Math.sin(t*pi),p*Math.sin(a)-w*k*Math.cos(a));
      }
      geo.computeVertexNormals();mesh(geo,leaves[i%4],x,y,z,flat);
    }
  }
  function wicker(x,y,z,r){
    const shape=new T.LatheGeometry([[.97,-.1],[1,.02],[.81,.25],[.31,.59],[.11,.64]].map(([u,v])=>new T.Vector2(u*r,v*r)),40);
    mesh(shape,opal,x,y,z,flat);
    for(let i=0;i<48;i++){
      const a=i*pi/24;
      line([x+.32*r*Math.cos(a),y+.6*r,z+.32*r*Math.sin(a)],
        [x+1.02*r*Math.cos(a),y+.008,z+1.02*r*Math.sin(a)],.009,timber,flat);
    }
    for(let j=0;j<4;j++)hoop(x,y+(j*.064-.13)*r,z,r*(j<2?.984:1),.014,j===0?lacquer:j===1?china:timber);
  }
  panel(.25,-.046,-2.5,10.68,.102,10.66,base);
  if(ember){
    for(let i=-11;i<=11;i++)panel(.25+i*.45,.006,-2.5,.01,.002,10.43,espresso);
    // A runway of dark marble with inset brass.
    panel(.45,.009,-.94,2.57,.004,7.12,espresso);
    for(const s of [-1,1])for(const off of [1.16,1.23])panel(.45+s*off,.013,-.94,.016,.003,7.12,brass);
  }else{
    for(let i=-4;i<=4;i++){
      panel(.25+1.21*i,.007,-2.5,.01,.002,10.4,bronze);
      panel(.25,.007,-2.5+1.21*i,10.44,.002,.01,bronze);
      for(let j=-4;j<=4;j++)mesh(new T.BoxGeometry(.133,.004,.133),deep,.25+1.21*i,.009,-2.5+1.21*j,{rotation:[0,.785,0],shadow:false});
    }
  }
  // Recessed bays at each table. All detailing is outside the service aisle.
  for(const side of [-1,1]){
    const x=side<0?-4.975:5.47;
    panel(x,2.13,-2.58,.084,4.26,10.24,ember?timber:plaster);
    for(let i=0;i<4;i++){
      const z=1.02-i*2.54;
      if(gallery){
        for(let j=-8;j<=8;j++){
          const y=2.3+.68*Math.sin(i*2+j*.24);
          panel(x-side*.092,y,z+j*.139,.08,1.8,.11,j%4?lacquered:red);
        }
        panel(x-side*.09,.59,z,.09,1.14,2.55,lacquered);
        panel(x-side*.14,1.16,z,.048,.025,2.55,glow);
        orb(x-side*.24,1.95,z,.153);
      }else{
        arch(x-side*.047,z,.62,2.57,1.135,ember?brass:timber,.046,side);
        arch(x-side*.10,z,.64,2.57,1.079,ember?red:deep,.024,side);
        for(let j=-10;j<=10;j++){
          const h=1.89+Math.sqrt(1.125-.01*j*j);
          panel(x-side*.143,.64+h*.5,z+j*.1,.031,h,.021,ember?oxblood:timber);
        }
        panel(x-side*.144,.38,z,.064,.73,2.54,timber);
        panel(x-side*.18,.76,z,.054,.041,2.48,brass);
        if(palm){
          palmFronds(x-side*.18,.80,z,1.45);
          panel(x-side*.159,.805,z,.29,.35,1.37,china);
          panel(x-side*.305,.907,z,.009,.038,1.37,lacquer);
          panel(x-side*.161,.976,z,.30,.025,1.39,brass);
        }
        else {
          for(let j=-1;j<=1;j++){
            const len=j?.75:1.29;
            cylinder(x-side*.214,2.28,z+j*.116,.038,.038,len,glow,flat);
            for(const q of [-1,1])cylinder(x-side*.214,2.28+q*len*.5,z+j*.116,.045,.045,.07,brass,flat);
          }
        }
      }
    }
    panel(x-side*.17,4.07,-2.52,.21,.051,10.4,light);
  }
  panel(.25,4.23,-2.5,10.63,.12,10.34,ember?espresso:plaster);
  if(palm){
    // A luminous timber pergola and a cluster of handwoven shades.
    panel(.25,4.15,-1.54,5.18,.05,6.9,opal);
    for(let j=-5;j<=5;j++)panel(.25+j*.513,4.08,-1.54,.071,.11,7,timber);
    for(let j=-6;j<=6;j++)panel(.25,4.01,-1.54+j*.567,5.32,.123,.083,timber);
    for(const s of [-1,1]){
      panel(.25+s*2.69,3.95,-1.5,.23,.37,7.2,timber);
      for(let j=0;j<9;j++)palmFronds(.25+s*2.55,3.63,j*.72-4.85,.55);
    }
    for(const [x,y,z,r] of [[-.6,2.95,-1.64,.71],[.87,3.24,-.39,.83],[.57,2.74,-3.12,.63]]){
      line([x,4.18,z],[x,y,z],.014,bronze,flat);wicker(x,y,z,r);
    }
  }else if(ember){
    for(let i=0;i<3;i++)hoop(.32,4.1-i*.061,-1.08,2.14+i*.154,.028,i===1?brass:glow,1.34);
    for(let i=0;i<64;i++){
      const a=2*pi*i/64;
      const x=.36+1.65*Math.cos(a),z=-1.27+2.01*Math.sin(a),y=3.27+.35*Math.sin(3*a)+.11*Math.cos(5*a);
      line([x,4.2,z],[x,y,z],.008,brass,flat);
      cylinder(x,y,z,.024,.024,.37,brass,flat);
      orb(x,y-.24,z,.068,i%4?opal:glow,1.7);
    }
  }else{
    // Curved ceiling fins, like a ribbon turning down the wall.
    for(let j=0;j<39;j++){
      const z=2.55-j*.247;
      const g=new T.PlaneGeometry(1,1,38,1);
      const p=g.attributes.position;
      for(let col=0;col<39;col++){
        const x=col/38*10.34-5.17;
        p.setXYZ(col,x,4.2,0);
        p.setXYZ(39+col,x,3.61+.41*Math.cos(.9*x+j*.17),0);
      }
      g.computeVertexNormals();mesh(g,j%7?lacquered:light,.25,0,z,flat);
    }
    for(let i=0;i<9;i++){
      const x=.3+1.74*Math.sin(i*3.7),y=3.12+.32*Math.sin(i*2.16),z=1-i*.615;
      line([x,4.2,z],[x,y,z],.009,brass,flat);orb(x,y,z,.18+(i%3)*.065);
    }
  }
  // The storeroom and plating pass retain their collision and order points.
  panel(.42,2.19,-7.625,10.27,4.3,.12,ember?espresso:gallery?lacquered:timber);
  if(gallery){
    mesh(new T.CircleGeometry(1.54,64),opal,.43,2.59,-7.48,flat);
  }else if(palm){
    // A scarlet plaster niche framed in opal glass and a slim brass reveal.
    const scarlet=mat(0xc81025,.59);
    scarlet.emissive.set(0x480410);
    arch(.42,-7.518,1.04,2.07,2.13,brass,.04);
    arch(.42,-7.466,1.04,2.07,2.10,opal,.036);
    arch(.42,-7.419,1.04,2.07,2.026,scarlet,.036);
    mesh(new T.PlaneGeometry(3.32,.771),wuraWordmark(),.42,2.73,-7.345,flat);
  }else{
    arch(.42,-7.518,1.04,2.07,2.13,light,.04);
    arch(.42,-7.455,1.04,2.07,2.065,oxblood,.077);
  }
  for(const x of [-3.18,4.13]){
    for(let j=-1;j<=1;j++){
      const xx=x+j*.71;
      if(palm){
        palmFronds(xx,1.12,-7.17,1.47+.38*Math.cos(j*2));
        cylinder(xx,1.114,-7.17,.24,.172,.53,china,flat,20);
        cylinder(xx,1.319,-7.17,.239,.234,.042,lacquer,flat,20);
        hoop(xx,1.377,-7.17,.239,.014,brass);
      }
      else {
        for(let q=0;q<4;q++){
          const y=1.05+.66*q;
          panel(xx,y,-7.31,.715,.037,.44,brass);
          panel(xx,y-.04,-7.16,.719,.027,.089,light);
          for(let v=-1;v<=1;v++){
            const h=.25+.128*Math.cos(v*2+j+q);
            cylinder(xx+v*.19,y+h/2,-7.24,.067,.073,h,gallery?china:deep,flat);
            cylinder(xx+v*.19,y+h+.051,-7.24,.023,.037,.107,brass,flat);
          }
        }
      }
    }
  }
  if(ember)panel(.42,2.25,-7.29,2.13,.022,.071,brass);
  const front=gallery?lacquered:ember?espresso:deep;
  panel(.7,.49,-4.65,6.41,.898,.06,front);
  if(!gallery)for(let i=0;i<64;i++){
    panel(-2.41+i*.099,.49,-4.602,.051,.83,.047,ember?timber:deep);
  }
  else for(let i=0;i<3;i++)panel(.7,.27+i*.074,-4.61,6.38,.019,.023,china);
  for(const y of [.092,.879])panel(.7,y,-4.576,6.42,.036,.049,brass);
  panel(.7,.919,-4.592,6.48,.023,.056,glow);
  function pendant(x,z){
    line([x,4.21,z],[x,2.35,z],.009,brass,flat);
    if(palm)wicker(x,2.27,z,.318);
    else if(ember){
      cylinder(x,2.56,z,.021,.021,.38,brass,flat);
      orb(x,2.24,z,.146,opal,1.45);
    }else{
      orb(x,2.29,z,.223,opal,.65);
      hoop(x,2.29,z,.23,.012,brass);
    }
  }
  return {chairs,pendant};
}
