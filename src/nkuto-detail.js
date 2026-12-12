import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// One high-detail model at a time. Dimensions here are relative, not
// measurements for fulfilment. Keep the original product photos alongside it.
export function productDetail(b){
  const group=new T.Group(),pi=Math.PI;
  const lacquer=(color,roughness,clearcoat=0)=>new T.MeshPhysicalMaterial({color,roughness,clearcoat,clearcoatRoughness:.12});
  const black=lacquer(0x110f10,.21,.64),edge=lacquer(0x23160e,.19,.45),rubber=lacquer(0x171619,.39);
  const honey=lacquer(0x381904,.16,.6),ivory=lacquer(0xffebbb,.47),gold=lacquer(0xeeb12f,.38);
  function put(geometry,mat,x=0,y=0,z=0){
    const m=new T.Mesh(geometry,mat);m.position.set(x,y,z);group.add(m);return m;
  }
  function lathe(mat,pts,x=0,y=0,z=0){
    return put(new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),112,-pi),mat,x,y,z);
  }
  function roll(mat,r,t,y,x=0,z=0){
    return put(new T.TorusGeometry(r,t,12,112),mat,x,y,z).rotateX(pi/2);
  }
  function printed(lines,lip=false){
    const c=document.createElement('canvas');c.width=c.height=1024;
    const ctx=c.getContext('2d');
    if(lip){
      ctx.fillStyle='#fffdf5';ctx.beginPath();ctx.roundRect(5,5,1014,1014,274);ctx.fill();ctx.clip();
      ctx.fillStyle='#fac821';ctx.fillRect(0,724,1024,320);
    }else{
      ctx.strokeStyle='rgba(255,250,235,.77)';ctx.lineWidth=5;ctx.strokeRect(5,5,1014,1014);
    }
    ctx.fillStyle=ctx.strokeStyle=lip?'#231614':'#fffaf0';ctx.textAlign='center';
    ctx.font='700 155px Arial';ctx.fillText('N K U T O',512,329,720);
    ctx.lineWidth=18;ctx.beginPath();ctx.arc(512,161,21,0,2*pi);ctx.stroke();
    ctx.font='600 48px Arial';ctx.fillText('H  A  V  E  N',512,406);
    ctx.font='600 110px Arial';
    lines.forEach((line,i)=>ctx.fillText(line,512,(lip?882:lines.length===1?692:605)+i*131,891));
    if(!lip){ctx.font='500 44px Arial';ctx.fillText('Made In Ghana',512,946);}
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    return new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:.46});
  }
  function wrap(r,y,h,span,lines,x=0,lip=false){
    put(new T.CylinderGeometry(r,r,h,96,1,true,-span/2,span),printed(lines,lip),x,y);
  }
  function amber(r,h){
    // Vary colour through the thick heel, thin shoulder and central fill.
    const mat=lacquer(0xffffff,.22,.72);
    const c=document.createElement('canvas');c.width=256;c.height=256;
    const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,0,256);
    for(const [p,col] of [[0,'#2c1106'],[.055,'#53220a'],[.14,'#532609'],[.48,'#401b08'],[.89,'#522109'],[1,'#311304']])g.addColorStop(p,col);
    ctx.fillStyle=g;ctx.fillRect(0,0,256,256);
    mat.map=new T.CanvasTexture(c);mat.map.colorSpace=T.SRGBColorSpace;
    const body=lathe(mat,[[0,.025],[r*.68,.025],[r*.79,.011],[r*.88,.003],[r*.95,.011],[r*.987,.032],[r,.067],[r,h-.044],[r*.988,h-.02],[r*.958,h-.006],[r*.92,h],[0,h]]);
    const {uv,position}=body.geometry.attributes;
    for(let i=0;i<uv.count;i++)uv.setY(i,position.getY(i)/h);
    roll(edge,r*.944,.011,.012);
    roll(honey,r*.979,.005,.036);
  }
  if(b.form==='jar'){
    const tall=b.index===0?1.24:1.13;
    amber(.5,tall);
    lathe(edge,[[.45,tall-.03],[.459,tall+.021],[.454,tall+.037]]);
    lathe(black,[[0,0],[.478,0],[.489,.003],[.494,.012],[.494,.17],[.492,.18],[.483,.188],[.45,.19],[.443,.187],[.433,.186],[0,.186]],0,tall+.013);
    roll(black,.49,.004,tall+.03);
    roll(black,.433,.002,tall+.20);
    wrap(.501,tall*.512,tall*.685,1.69,[['WHIPPED SHEA','500 g'],['BALANCE WITH','WILD HONEY'],['GLO WITH VIRGIN','COCONUT OIL'],['SWEET ALMOND','& VITAMIN E OIL'],['HONEY &','TEA TREE OIL']][b.index]);
  }else if(b.form==='dropper'){
    amber(.34,1.165);
    lathe(honey,[[.34,1.117],[.337,1.156],[.327,1.189],[.307,1.219],[.271,1.249],[.191,1.276],[.171,1.298],[.168,1.411],[0,1.411]]);
    roll(edge,.169,.009,1.308);roll(edge,.176,.009,1.398);
    lathe(black,[[0,1.416],[.188,1.416],[.196,1.423],[.197,1.67],[.191,1.68],[.13,1.683],[0,1.683]]);
    roll(black,.193,.006,1.436);
    lathe(rubber,[[.126,1.679],[.11,1.704],[.095,1.748],[.095,1.956],[.089,1.985],[.071,2.013],[.04,2.032],[0,2.04]]);
    wrap(.341,.62,.796,2.13,[b.index?'LUXE SHIMMER':'OIL BLENDS']);
  }else if(b.form==='lip'){
    for(const s of [-1,1]){
      const x=s*.202,m=s>0?black:ivory;
      lathe(m,[[0,0],[.167,0],[.179,.012],[.179,.792],[.167,.798],[0,.798]],x);
      lathe(m,[[0,.8],[.177,.8],[.18,.81],[.18,1.29],[.174,1.31],[0,1.31]],x);
      roll(m,.172,.008,.075,x);wrap(.18,.516,.47,2.27,[s>0?'LIP BALM':'LIP THERAPY'],x,true);
    }
  }else{
    const oak=lacquer(0xd4a86d,.63),linen=lacquer(0xfff5da,.92);
    const box=(x,y,z,w,h,d,m,r=.01)=>put(new RoundedBoxGeometry(w,h,d,3,r),m,x,y,z);
    function sticker(x,y,z,word){
      const label=document.createElement('canvas');label.width=256;label.height=206;
      const ctx=label.getContext('2d');ctx.fillStyle='#ffd136';ctx.fillRect(0,0,256,206);
      ctx.fillStyle='#3d2108';ctx.textAlign='center';ctx.font='bold italic 65px Georgia';
      ctx.fillText('Shea',128,82);ctx.fillText(word,128,153,226);
      const map=new T.CanvasTexture(label);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      put(new T.PlaneGeometry(.215,.165),new T.MeshBasicMaterial({map,toneMapped:false}),x,y,z);
    }
    function grain(mat,wood){
      const paper=document.createElement('canvas');paper.width=paper.height=256;
      const ctx=paper.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,256,256);
      let n=44;
      const rand=()=>((n=n*16807%2147483647)/2147483647);
      for(let i=0;i<19000;i++){
        ctx.fillStyle=wood?'#582e0b14':'#15110836';
        ctx.fillRect(rand()*256,rand()*256,wood?rand()*12:1,1);
      }
      mat.map=new T.CanvasTexture(paper);mat.map.colorSpace=T.SRGBColorSpace;
      mat.bumpMap=mat.map;mat.bumpScale=.0014;
    }
    grain(oak,true);grain(linen,false);
    const height=b.index?.83:1.31;
    box(0,0,-.21,1.48,height,.052,oak);
    for(const s of [-1,1]){
      box(s*.716,0,0,.055,height,.44,oak);
      box(0,s*(height/2-.026),0,1.38,.052,.44,oak);
      box(s*.678,0,.19,.025,height-.1,.02,honey);
    }
    for(let i=0;i<2;i++){
      const x=b.index?-.437+i*.475:-.393,y=b.index?-.31:-.574+i*.554;
      lathe(ivory,[[0,0],[.17,0],[.19,.036],[.19,.34],[.17,.373],[.141,.386],[0,.386]],x,y);
      box(x,y+.21,.195,.214,.163,.013,gold);sticker(x,y+.21,.203,"Butter");
      lathe(honey,[[0,.374],[.156,.374],[.156,.44],[0,.44]],x,y);
    }
    if(b.index){
      lathe(honey,[[0,-.33],[.108,-.33],[.108,.063],[.06,.1],[.06,.151],[0,.151]],.45);
      lathe(black,[[0,.13],[.062,.13],[.062,.242],[.032,.25],[.032,.337],[0,.35]],.45);
    }else{
      for(let i=0;i<3;i++)box(.26,-.51+i*.102,0,.721,.108,.34,linen,.05);
      for(let i=0;i<98;i++){
        const roll=put(new T.TorusGeometry(.225+.061*Math.cos(i),.004,4,29),i%3?oak:ivory,.275+.018*Math.sin(i),.207+.016*Math.cos(i),.053);
        roll.rotation.set(i*.08,i*1.86,i*.47);roll.scale.y=1.14;
      }
      box(.262,.2,.39,.216,.168,.018,gold);sticker(.262,.2,.4,"Soap");
    }
  }
  const bounds=new T.Box3().setFromObject(group),size=bounds.getSize(new T.Vector3());
  const s=1.08/Math.max(size.x,size.y,size.z);
  group.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-s);group.scale.setScalar(s);
  return group;
}
