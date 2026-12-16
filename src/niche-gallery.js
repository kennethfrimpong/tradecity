import {showroomBuilder,sculpture} from './niche-optics.js';
import {roomFinishes} from './niche-finishes.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from 'three';
import {pieceModel} from './niche-pieces.js';
import {galleryFit} from './mall-wing-layout.js';

const surface=(color,metalness=0)=>new T.MeshStandardMaterial({color,roughness:metalness?.26:.72,metalness});
const bronze=surface('#cd9656',.54),oak=surface('#65432f'),porcelain=surface('#fff1da'),ink=surface('#2c1e1e');
const light=new T.MeshStandardMaterial({color:'#fff1c9',emissive:'#ffe4b2',emissiveIntensity:1.2});
const flat={shadow:false};
const shadeTexture=(()=>{
  const pixels=new Uint8Array(32*32*4);
  for(let i=0;i<1024;i++){
    const r=Math.hypot(i%32-15.5,Math.floor(i/32)-15.5)/16;
    pixels[i*4+3]=Math.round(151*Math.max(0,1-r*r)**2);
  }
  const t=new T.DataTexture(pixels,32,32);t.magFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
})();
const shadow=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:shadeTexture});
const moss=surface('#4b6945'),jade=surface('#1e4932'),linen=surface('#ecdabd');

const silhouettes={moon:2.3,pliage:1.54,beanie:2.35,polo:1.13,slide:1.61,sandal:1.61,fluted:9.6,bracelet:4.4,cabinet:1,table:1,sofa:.932,lamp:.93,pendant:.53,dress:1.028,knit:1.17,ring:.214,bag:.571,chair:.882,shoe:.367};
export function salon(b,shop,y,sign,m,glass){
  const {side,x,face,niche:n}=shop;
  shop.exhibits=[];
  const yaw=side>0?Math.PI:0;
  const X=u=>x-u*side,Z=d=>face+side*d;
  const dye=surface(n.color),stone=surface(n.stone),width=galleryFit.width;
  const {floor,backdrop,mark,alcove}=roomFinishes(n);
  if(b.bake||b.scene)b=showroomBuilder(b,shop,{floor,backdrop,mark,alcove,oak,bronze,dye,stone,porcelain,linen,wood:m.oak,glass,ink});
  const carved=(name,u,h,d,c,k=1,turned=false)=>{
    const g=sculpture(name,k);
    if(turned)g.rotateX(-Math.PI/2);
    b.mesh(g,c,X(u),y+h,Z(d),flat);
  };
  const rect=(u,h,d,w,a,t,c)=>b.box(X(u),y+h,Z(d),w,a,t,c,flat);
  const block=(u,d,w,t,h=1.1)=>b.block(X(u),Z(d),w,t,y,y+h);
  const disc=(u,h,d,r,a,c)=>b.cylinder(X(u),y+h,Z(d),r,r,a,c,flat,32);
  const arc=(u,h,d,r,c)=>b.mesh(new T.TorusGeometry(r,r<.1?.003:.024,6,36,Math.PI),c,X(u),y+h,Z(d),flat);
  const shade=(u,h,d,w,l)=>b.mesh(new T.PlaneGeometry(w,l),shadow,X(u),y+h,Z(d),{rotation:[-Math.PI/2,0,0],...flat});
  function plant(u,h,d,k){
    carved('vessel',u,h,d,porcelain,.9*k,true);
    for(let j=0;j<7;j++){
      const a=2.39996*j,r=(.22+j*.066)*k,dx=r*Math.cos(a),dz=r*Math.sin(a),up=(1.64-j*.126+.14*Math.sin(j*11))*k;
      const stem=t=>[X(u+dx*t*t),y+h+.44*k+up*.79*t,Z(d+dz*t*t)];
      b.line(stem(0),stem(.56),.0065*k,oak,flat);
      b.line(stem(.56),stem(1),.004*k,jade,flat);
      for(let t=0;t<7;t++){
        const p=stem(.5+t*.08),angle=a+t*2.42;
        const leaf=new T.SphereGeometry(1,6,4).scale(.048*k,.134*k,.007*k);
        leaf.rotateZ(.56+.61*Math.sin(t*6.1));leaf.rotateY(angle);
        b.mesh(leaf,t%3?moss:jade,p[0]-.065*k*Math.cos(angle),p[1]+.091*k,p[2]+.065*k*Math.sin(angle),flat);
      }
    }
  }
  function display(i,u,h,d,scale=1,turn=0){
    shop.exhibits.push({index:i,x:X(u),z:Z(d)});
    const p=n.pieces[i],model=pieceModel(p);
    const radius={sofa:3.38,lamp:.82,pendant:.8,ring:.52,bag:.68,shoe:1.12,dress:1.51,knit:1,chair:1.36}[p[0]];
    const footprint=radius??(p[4]===4?.51:p[4]===9?.77:.65);
    shade(u,h+.005,d,footprint*scale*.85,footprint*scale*.64);
    model.rotation.y=yaw+turn;
    model.scale.setScalar(silhouettes[p[0]]*scale);model.updateMatrixWorld(true);
    model.traverse(o=>{
      if(!o.isMesh)return;
      const g=o.geometry.applyMatrix4(o.matrixWorld);
      if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
      b.mesh(g,o.material,X(u),y+h,Z(d),flat);
    });
  }
  const couture=n.id==='fashion',home=n.id==='furniture',sport=n.id==='shoes',knit=n.id==='clothing',gem=n.id==='jewellery';
  const round=(u,h,d,w,a,t,c,r=.065)=>b.mesh(new RoundedBoxGeometry(w,a,t,1,r),c,X(u),y+h,Z(d),flat);
  const plane=(u,h,d,w,a,c,angle=yaw)=>b.mesh(new T.PlaneGeometry(w,a),c,X(u),y+h,Z(d),{...flat,rotation:[0,angle,0]});
  const ring=(u,h,d,r,t,c)=>b.mesh(new T.TorusGeometry(r,t,6,48),c,X(u),y+h,Z(d),{...flat,rotation:[Math.PI/2,0,0]});
  const line=(u,h,d,v,k,z,r,c)=>b.line([X(u),y+h,Z(d)],[X(v),y+k,Z(z)],r,c,flat);
  const pendant=(u,h,d,r=.1)=>{
    disc(u,(3.7+h)/2,d,.009,3.7-h,bronze);
    disc(u,h+r,d,.052,.127,bronze);
    b.ellipsoid(X(u),y+h,Z(d),r,r,r,light,flat);
  };
  const panel=(u,d,w,h=3.56,mat=backdrop)=>plane(u,.04+h/2,d,w,h,mat);
  const panelWidth=gem?5.27:home?3.83:sport?4.6:4.22;
  // Keep the Garden Court shell, entry and staff positions fixed across fit-outs.
  b.wall(x,y+1.79,Z(7.52),width,3.575,.145,dye);

  b.mesh(new T.PlaneGeometry(width-.11,7.53),floor,x,y+.043,Z(3.81),{...flat,rotation:[-Math.PI/2,0,0]});
  rect(0,3.71,3.74,16.71,.06,7.47,sport?ink:home?m.oak:gem?dye:stone);
  rect(0,3.24,0,width-.12,.89,.26,dye);
  for(const s of [-1,1])plane(s*5.19,3.24,-.135,6.29,.88,backdrop);
  rect(0,2.818,-.141,width-.18,.034,.038,light);
  plane(0,3.251,-.145,2.02,.823,mark);
  panel(0,7.32,panelWidth);
  plane(0,2.34,7.301,3.14,1.28,mark);
  for(const s of [-1,1]){
    b.wall(X(s*8.415),y+1.85,Z(3.77),.12,3.7,7.6,home||knit?m.oak:dye);
    rect(s*5.24,1.41,0,6.23,2.8,.06,glass);
    block(s*5.24,0,6.23,.1,2.84);
    for(const u of [2.12,8.31])rect(s*u,1.44,0,.11,2.9,.21,sport?ink:bronze);
    rect(s*5.23,.11,0,6.19,.15,.14,bronze);
    for(const a of [3.16,7.23])rect(s*a,1.41,0,.032,2.8,.087,bronze);
    rect(s*panelWidth/2,1.84,7.28,.042,3.62,.069,light);
    for(let j=0;j<3;j++){
      const d=1.25+j*2.456;
      plane(s*8.32,1.85,d,2.46,3.62,backdrop,yaw-s*Math.PI/2);
      rect(s*8.28,3.58,d,.12,.065,2.46,light);
    }
    rect(0,3.623,s<0?7.22:.21,16.53,.037,.057,light);
    shade(4.87*s,.048,1.46,3.9,2.92);
  }
  // Sélune. Draped proscenium windows, salon runway and a constellation over the fitting area.
  function evening(s,i){
    for(const a of [3.68,6.73]){
      const u=s*a;
      rect(u,1.8,7.28,3.04,3.59,.2,stone);
      rect(u,1.05,7.119,2.43,2.09,.08,dye);
      b.mesh(new T.CircleGeometry(1.216,44,0,Math.PI),dye,X(u),y+2.077,Z(7.061),{rotation:[0,yaw,0],...flat});
      arc(u,2.077,7.045,1.215,light);
      for(const e of [-1,1])rect(u+1.214*e,1.05,7.045,.041,2.05,.067,light);
      for(let j=-6;j<=6;j++){
        const h=1.955+Math.sqrt(1.19**2-(Math.abs(j)*.175+.083)**2);
        disc(u+j*.175,.04+h/2,7.04,.083,h,dye);
      }
      disc(u,.22,6.46,.89,.34,stone);disc(u,.404,6.46,.9,.033,bronze);
      display(a<5?0:i,u,.423,6.46,1.14,s*.21);
      block(u,6.46,1.87,1.76,2);
    }
    const u=s*4.86;
    disc(u,.178,1.48,1.06,.271,porcelain);
    ring(u,.23,1.48,1.063,.014,bronze);
    disc(u,.585,1.48,.56,.53,stone);
    disc(u,.854,1.48,.575,.021,bronze);
    display(s<0?3:4,u,.866,1.48,1.11,.32*s);
    block(u,1.48,2.16,2.16,2);
    for(let j=0;j<6;j++){
      arc(u,1.79,1.86+j*.14,1.41-j*.04,j===0?light:bronze);
      for(const t of [-1,1])rect(u+t*(1.41-j*.04),.94,1.86+j*.14,.036,1.71,.04,bronze);
    }
    shade(s*6.05,.05,4.04,3.9,1.84);
    round(s*6.05,.29,4.04,2.36,.432,.85,dye,.205);
    round(s*6.05,.135,4.04,2.06,.14,.68,bronze);
    block(s*6.05,4.04,2.36,.85);
    for(let j=0;j<7;j++)rect(s*(2.26+j*.96),3.612,3.7,.048,.084,7.06,porcelain);
    plant(7.57*s,.05,2.01,1.45);block(7.57*s,2.01,.62,.62);
  }
  // Reed & Loom. Woven canopy, hanging edit and a worktable of bolts and folded knitwear.
  function textile(s,i){
    panel(5.21*s,7.334,6.18,3.57,alcove);
    for(let j=0;j<8;j++){
      const u=s*(2.5+j*.765);
      rect(u,3.533,3.67,.094,.21,7.28,m.oak);
      if(j%2===0)rect(u+.13*s,3.643,3.67,.047,.03,7.23,light);
    }
    for(const a of [2.31,5.37,8.11])rect(s*a,1.78,6.951,.084,3.47,.74,m.oak);
    rect(5.19*s,.277,6.816,5.87,.46,.87,m.oak);
    rect(5.19*s,2.57,6.816,5.87,.079,.87,oak);
    rect(5.19*s,2.52,6.433,5.77,.024,.028,light);
    block(5.19*s,6.816,5.87,.87,2);
    for(let j=0;j<6;j++){
      const u=s*(2.81+j*.91);
      if(j<3){
        line(u,2.49,6.79,u,1.968,6.79,.012,bronze);
        display(j,u,1.17,6.79,.86,.28*s);
      }else{
        disc(u,1.38,6.816,.248,1.75,[stone,linen,dye][j-3]);
        disc(u,1.38,6.816,.253,.26,porcelain);
      }
      for(let k=0;k<3;k++)round(u,2.696+k*.13,6.89,.752,.13,.55,[porcelain,stone,dye][(j+k)%3]);
    }
    const u=s*5.16;
    for(const t of [-1,1])rect(u+t*1.34,1.19,1.45,.046,2.25,.08,bronze);
    rect(u,2.297,1.45,2.74,.064,.074,bronze);
    rect(u,.156,1.45,2.84,.2,1.16,m.oak);
    for(let j=-1;j<=1;j++){
      if(!j&&s<0){
        round(u,.584,1.45,.68,.66,.64,stone);
        display(3,u,.914,1.45,1.14,.23);
      }else{
        line(u+j*.86,2.28,1.45,u+j*.86,j?1.82:1.742,1.45,.013,bronze);
        display(j?0:4,u+j*.86,.991,1.45,.9,j*.35);
      }
    }
    block(u,1.45,2.84,1.16,2.3);
    const v=s*5.37;
    shade(v,.05,4.23,5.61,2.84);
    rect(v,.88,4.23,3.54,.124,1.25,m.oak);
    for(const t of [-1,1])rect(v+t*1.35,.45,4.23,.126,.83,1.01,oak);
    for(let j=-1;j<=1;j++){
      for(let k=0;k<4-Math.abs(j);k++)round(v+j*.91,1.023+.16*k,4.25,.759,.16,.67,[stone,dye,linen][(k+j+3)%3]);
      pendant(v+j*.91,2.46+.14*j,4.26,.19);
      b.cylinder(X(v+j*.91),y+2.63+.14*j,Z(4.26),.176,.338,.34,linen,flat,20);
    }
    block(v,4.23,3.54,1.25);
  }
  // Velor. A banked orange relief, floating shelves and a stepped launch island.
  function footwear(s,i){
    const u=5.34*s;
    panel(u,7.34,6.03,3.6,alcove);
    for(let j=0;j<=14;j++){
      const x=2.44+j*.402;
      rect(s*x,1.81,7.176,.091,3.56,.119+.16*Math.sin(j*.53),ink);
    }
    for(let j=0;j<3;j++){
      const v=s*(3.33+j*1.96);
      for(let k=0;k<3;k++){
        const h=.84+.787*k+.113*j;
        round(v,h,6.866,1.46,.093,.716,ink);
        rect(v,h-.016,6.501,1.37,.024,.016,light);
        display((j+k)%3,v-.114,h+.05,6.729,1.05,k===1?.54:-.18);
        rect(v+.304,h+.129,6.931,.421,.163,.311,j%2?dye:ink);
        rect(v+.304,h+.203,6.931,.439,.037,.328,stone);
        rect(v+.256,h+.129,6.771,.138,.062,.008,linen);
      }
      rect(v,3.564,3.653,.22,.16,7.18,ink);rect(v,3.47,3.653,.064,.032,7.17,light);
    }
    block(u,6.89,5.99,.84,2);
    for(let j=-1;j<=1;j++){
      const v=u+1.26*j,h=1.24+.51*j*s;
      round(v,h/2+.043,1.51,1.24,h,1.03,j?ink:dye);
      rect(v,h+.043,1.51,1.19,.027,.988,light);
      display(j?0:s<0?3:4,v-.106,h+.061,1.49,1.23,.18*s);
      round(v+.34,h+.12,1.67,.18,.13,.054,stone,.02);
    }
    block(u,1.51,3.78,1.03,2);
    shade(u,.05,4.21,5.98,2.98);
    round(u,.31,4.21,3.91,.52,1.13,ink,.24);
    round(u,.41,4.21,3.94,.068,1.18,dye);
    round(u,.592,4.21,3.98,.23,1.19,stone,.107);
    for(const t of [-1,1])display(i,u+t*1.32,.71,4.21,1.03,.34*t);
    block(u,4.21,3.98,1.2);
    for(let j=0;j<6;j++){
      const d=.43+j*1.17;
      line(1.49*s,3.599,d,2.43*s,3.599,d+.58,.035,light);

    }
    rect(s*1.39,.046,2.47,.009,.004,4.7,bronze);
  }
  // Oréva. Jewel boxes at different heights, a fan of gilded rays and stone consultation cases.
  function treasure(s,i){
    const u=5.477*s;
    panel(u,7.33,5.63);
    for(let j=0;j<3;j++){
      const v=s*(3.65+j*1.821),h=1.73+(j%2)*.472;
      round(v,h,7.019,1.57,1.58,.328,bronze,.147);
      plane(v,h,6.841,1.469,1.46,alcove);
      round(v,h-.642,6.54,1.481,.106,.752,bronze);
      round(v,h-.52,6.553,.88,.159,.61,dye);
      const idx=j===1?i:j;
      disc(v,h-.356,6.522,.242,.17,bronze);
      disc(v,h-.248,6.522,.229,.058,dye);
      display(idx,v,h-.215,6.522,1.24);
      rect(v,h+.67,6.66,1.332,.027,.049,light);
    }
    rect(u,.374,6.77,5.48,.654,1.15,dye);rect(u,.696,6.77,5.48,.028,1.164,bronze);
    block(u,6.77,5.56,1.19,2);
    for(let j=0;j<3;j++){
      const v=u+(j-1)*1.36,h=j===1?1.03:.672;
      const pedestal=sculpture('plinth').scale(.976,h,.976);
      b.mesh(pedestal,stone,X(v),y+h/2+.047,Z(1.53),flat);
      disc(v,h+.056,1.53,.536,.05,bronze);
      disc(v,h+.102,1.53,.494,.07,dye);
      display(j===1?(s<0?3:4):j,v,h+.141,1.53,1.46);
      b.mesh(new T.TorusGeometry(.82,.023,6,48),bronze,X(v),y+h+.52,Z(2.04),flat);
      pendant(v,2.66-.26*Math.abs(j-1),1.52,.12);
    }
    block(u,1.53,3.78,1.13,2);
    shade(u,.05,4.26,5.48,2.64);
    round(u,.501,4.26,3.26,.883,1.13,dye);
    rect(u,.941,4.26,3.31,.064,1.17,bronze);
    rect(u,.977,4.26,3.24,.034,1.12,linen);
    for(const j of [-1,0,1]){
      const v=u+j*.96;
      disc(v,1.044,4.26,.23,.085,dye);
      display(j?0:2,v,1.088,4.26,j?.93:.82);
      pendant(v,2.87+.173*j,4.26,.093);
    }
    for(const t of [-1,1]){
      rect(u,1.52,4.26+t*.564,3.29,.032,.03,bronze);
      for(const v of [-1,1])rect(u+v*1.63,1.241,4.26+t*.564,.028,.575,.028,bronze);
    }
    rect(u,1.243,4.26,3.259,.531,1.13,glass);
    block(u,4.26,3.31,1.17,1.53);
    for(let j=0;j<11;j++){
      const a=(j-5)*.102;
      line(1.85*s,2.28,7.265,2.56*s,2.28+2.4*Math.sin(a),7.265,.011,bronze);
    }
    for(const j of [2.69,7.96])rect(j*s,3.624,3.77,.043,.047,7.2,light);
  }
  // Casa Sola. A lived-in pair of rooms with a book wall, art and layered rugs.
  function living(s){
    const u=5.226*s;
    panel(u,7.34,6.52,3.57,alcove);
    for(let j=0;j<10;j++)rect(s*(2.3+j*.648),3.6,3.73,.093,.162,7.29,oak);
    for(const v of [2.21,3.62,6.68,8.15])rect(v*s,1.76,7.056,.08,3.43,.56,m.oak);
    for(const a of [2.96,7.4]){
      const v=s*a;
      for(let j=0;j<5;j++){
        const h=.36+j*.647;
        rect(v,h,6.997,1.37,.066,.677,oak);
        if(j%2){
          for(let k=0;k<7;k++){
            const t=.31+.107*Math.cos(k*2.2+j);
            rect(v+(k-3)*.119,h+t/2+.033,6.962,.113,t,.31,[dye,linen,stone,moss][(k+j)%4]);
          }
        }else{
          carved('vessel',v,h+.036,6.95,j?porcelain:dye,j===2?.82:.927,true);
        }
      }
    }
    block(u,7.04,6.11,.74,2);
    rect(u,2.161,7.18,2.46,1.924,.09,dye);
    rect(u,2.161,7.119,2.398,1.87,.041,linen);
    const sunDisc=new T.CircleGeometry(.591,64);
    sunDisc.rotateY(yaw);
    b.mesh(sunDisc,s<0?moss:surface('#b35630'),X(u+.3),y+2.306,Z(7.086),flat);
    for(let j=0;j<11;j++)rect(u,1.436+.054*j,7.063,2.058,.034,.015,oak);
    rect(u,.072,4.565,4.96,.046,3.495,linen);
    for(const t of [-1,1])rect(u,.098,4.565+t*1.557,4.593,.007,.04,dye);
    if(s>0)display(1,u,.101,5.61,1.16);
    else for(const t of [-1,1])display(0,u+.72*t,.101,5.61,1.17,-t*.36);
    shade(u,.105,5.61,4.38,2.11);
    shade(u,.105,4.164,2.36,2.34);
    block(u,5.61,3.19,1.265);
    display(2,u+2.02*s,.097,5.6,1.22);
    block(u+2.02*s,5.6,.71,.71,2);
    carved("foot",u,.101,4.164,bronze,.92,true);
    disc(u,.433,4.164,.825,.088,porcelain);
    for(let j=0;j<3;j++)rect(u+.22,.505+j*.053,4.17,.452,.052,.314,j%2?dye:moss);
    plant(u-.318,.485,4.178,.37);block(u,4.164,1.66,1.66);
    display(0,u+1.715*s,.1,3.93,1.205,-s*1.112);block(u+1.715*s,3.93,1.18,1.18);
    display(s<0?1:0,u,.052,1.33,1.21,.073);
    display(s<0?3:4,u-1.997*s,.05,1.33,1.16,.12*s);
    block(u,1.33,s<0?3.23:1.27,1.28);block(u-1.997*s,1.33,.76,.76);
    plant(u+1.91*s,.05,1.11,1.571);block(u+1.91*s,1.11,.8,.8);
    pendant(u,2.64,4.18,.21);
    b.cylinder(X(u),y+2.831,Z(4.18),.293,.67,.43,linen,flat,36);
    ring(u,2.611,4.18,.669,.02,light);
  }
  const furnish={fashion:evening,clothing:textile,shoes:footwear,jewellery:treasure,furniture:living};
  for(const s of [-1,1])furnish[n.id](s,s<0?1:2);
  if(couture||gem){
    for(let j=0;j<23;j++){
      const a=j*2.4,r=.25+Math.sqrt(j)*.295;
      pendant(Math.cos(a)*r,2.638+.036*j,3.21+Math.sin(a)*r,gem?.086:.061);
    }
    if(gem)for(const r of [.97,1.52,1.81])ring(0,3.42+.11*r,3.21,r,.02,bronze);
    if(couture){
      rect(0,.052,2.46,2.733,.01,4.75,dye);
      for(const s of [-1,1])rect(s*1.289,.061,2.46,.016,.006,4.74,bronze);
    }
  }
  shade(0,.065,5.54,6.87,3.16);
  for(const s of [-1,1])shade(5.25*s,.054,6.72,9.21,3.11);
  if(couture||gem){
    if(couture){
      carved('portal',0,.546,5.54,stone);
      for(const u of [-1.01,0,1.01]){
        disc(u,.209,5.54,.156,.075,bronze);
        carved('vessel',u,.249,5.54,porcelain,.718,true);
      }
    }else round(0,.535,5.54,3.45,.957,.821,dye,.326);
    round(0,1.037,5.54,3.56,.113,.928,porcelain);
    if(gem)for(let j=-20;j<=20;j++)disc(j*.066,.562,5.14,.021,.841,gem?bronze:porcelain);
    round(0,.113,5.54,3.16,.089,.84,bronze);
  }else if(sport){
    for(let j=0;j<6;j++)round(.079*(j-3),.148+j*.166,5.54,3.14,.157,.86,j===3?dye:ink);
    rect(0,1.085,5.54,3.61,.067,.93,light);
  }else{
    rect(0,.54,5.54,3.35,.949,.79,m.oak);
    panel(0,5.132,3.34,.949,knit?backdrop:alcove);
    rect(0,1.05,5.54,3.586,.104,.916,home?oak:porcelain);
    if(home)for(let j=-17;j<=17;j++)rect(j*.092,.528,5.115,.058,.922,.055,m.oak);
    for(const s of [-1,1])pendant(s*.96,2.397,5.283,.143);
  }
  block(0,5.54,3.6,.93);
  round(-1.155,1.127,5.44,.249,.025,.183,ink);
  rect(-1.155,1.185,5.44,.075,.125,.044,ink);
  b.box(X(-1.155),y+1.271,Z(5.39),.384,.289,.031,ink,{rotation:[side*.27,0,0],...flat});
  if(sport)display(0,.955,1.126,5.48,1.12,-.44);
  else plant(1.214,1.114,5.43,.493);
  // Matching take-home carrier and ribbon handles. Keep the central sightline clear.
  if(!home){
    const u=.804,d=5.453;
    rect(u,1.282,d,.261,.34,.114,dye);
    plane(u,1.303,d-.059,.219,.092,mark);
    for(const t of [-1,1])arc(u,1.452,d+t*.032,.064,bronze);
  }
  if(knit||gem){
    plant(7.54,.049,2.139,1.36);
    block(7.54,2.139,.548,.548);
  }

}
