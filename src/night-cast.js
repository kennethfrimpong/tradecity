import {beastRig} from './hunt-beasts.js';
import * as T from 'three';

// One local rig per visible hunter. The street avatar still owns position and yaw.
const rigs=new WeakMap();
export function monsterRig(kind){
  if(kind==='crab'||kind==='spider')return beastRig(kind);
  const group=new T.Group(),body=new T.Group();group.add(body);
  const widow=kind==='widow',echo=kind==='echo';
  const coat=new T.MeshStandardMaterial({color:widow?0x201326:echo?0x172638:0x221b19,roughness:.57});
  const brass=new T.MeshStandardMaterial({color:0x9e683c,metalness:.54,roughness:.41});
  const bone=new T.MeshStandardMaterial({color:0xdcd1b7,roughness:.68});
  const glow=new T.MeshBasicMaterial({color:widow?0xff412c:echo?0x79f7ff:0xffb332});
  function part(g,geo,m,x,y,z){
    const o=new T.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o;
  }
  const bulb=(g,m,x,y,z,a,b,c)=>{
    const o=part(g,new T.SphereGeometry(1,14,12),m,x,y,z);o.scale.set(a,b,c);return o;
  };
  const taper=(g,m,x,y,z,a,b,h)=>part(g,new T.CylinderGeometry(a,b,h,12),m,x,y,z);
  const head=new T.Group();body.add(head);
  head.position.set(0,widow?1.15:2.23,widow?-.56:-.08);
  if(widow){
    bulb(body,coat,0,1,.52,.58,.57,.83);
    bulb(body,coat,0,1,0,.42,.36,.57);
    for(const side of [-1,1]){
      const stripe=bulb(body,glow,side*.085,1.083,1.334,.036,.15,.023);
      stripe.rotation.z=side*.57;
      bulb(body,brass,side*.31,1.004,1.207,.047,.047,.045);
    }
    for(const side of [-1,1]){
      bulb(head,brass,side*.22,-.12,0,.079,.13,.083);
      for(let i=0;i<3;i++)bulb(head,glow,side*(.055+i*.058),.01+i*.04,-.245+i*.018,.026,.036,.038);
    }
    bulb(head,coat,0,0,0,.247,.23,.238);
    for(const x of [-.083,.083])taper(head,bone,x,-.183,-.184,.049,.005,.22);
  }else{
    // Ragged, pleated coat with a narrow waist. Keep sleeves clear of the hem.
    const mantle=new T.CylinderGeometry(1,1,1,40,10,true),v=mantle.attributes.position;
    for(let i=0;i<v.count;i++){
      const u=v.getY(i)+.5,a=Math.atan2(v.getX(i),v.getZ(i));
      const width=(echo?.26:.34)+.133*Math.abs(2*u-1)+.021*Math.cos(a*10);
      v.setXYZ(i,v.getX(i)*width,.16+1.68*u+.12*(1-u)**5*Math.cos(a*9),v.getZ(i)*width*.8);
    }
    mantle.computeVertexNormals();coat.side=T.DoubleSide;part(body,mantle,coat,0,0,0);
    for(let j=0;j<3;j++)taper(body,brass,0,1.16+j*.029,0,echo?.306:.39,echo?.306:.39,.013).scale.z=.83;
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      taper(body,coat,.335*Math.cos(a),.43,.335*Math.sin(a),.105,.043,.65+.16*Math.cos(5*a));
    }
    bulb(body,coat,0,1.79,0,.59,.215,.31);
    if(echo){
      bulb(head,bone,0,-.08,0,.197,.384,.173);
      bulb(head,coat,0,-.172,-.151,.071,.162,.045);
      for(const x of [-.081,.081])bulb(head,glow,x,.056,-.16,.052,.017,.02);
      for(let i=0;i<5;i++)taper(body,glow,0,1.62-.081*i,-.06,.276-i*.006,.276-i*.006,.019);
    }else{
      taper(head,glow,0,0,0,.177,.203,.48);
      taper(head,brass,0,.31,0,.052,.34,.177);
      taper(head,brass,0,-.26,0,.255,.19,.112);
      for(let i=0;i<8;i++)taper(head,coat,.2*Math.sin(i*Math.PI/4),0,.2*Math.cos(i*Math.PI/4),.021,.025,.51);
      for(const y of [-.155,.13])taper(head,coat,0,y,0,.219,.22,.032);
      for(let i=0;i<6;i++)bulb(body,brass,.075,1.72-i*.159,-.346+i*.012,.028,.028,.028);
      const loop=part(head,new T.TorusGeometry(.112,.016,6,16),brass,0,.466,0);
      loop.rotation.y=.44;
    }
  }
  const limbs=[];
  for(const side of [-1,1])for(let j=0;j<(widow?3:1);j++){
    const joint=new T.Group();body.add(joint);
    joint.position.set(side*(widow?.26:.49),widow?.91:1.76,widow?(j-1)*.41:0);
    const length=widow?.83:echo?.92:.72;
    taper(joint,coat,0,-length/2,0,widow?.107:.176,.065,length);
    const elbow=new T.Group();joint.add(elbow);elbow.position.y=-length;
    bulb(elbow,brass,0,0,0,.087,.087,.087);
    taper(elbow,coat,0,widow?-.59:-.38,0,.075,.032,widow?1.18:.78);
    if(!widow)for(let i=-2;i<=2;i++){
      const finger=taper(elbow,bone,i*.03,-.82,0,.021,.004,.21-Math.abs(i)*.023);finger.rotation.z=i*.16;
    }
    limbs.push({joint,elbow,side,j});
  }
  return {group,animate(t,speed,power){
    body.position.y=.037*Math.sin(3*t);body.rotation.x=-(power?.25:Math.min(speed*.022,.13));
    head.rotation.z=Math.sin(t*1.62)*.11+(echo?.34:0);
    head.rotation.y=Math.sin(t*1.9)*.25;
    for(const {joint,elbow,side,j} of limbs){
      const step=Math.sin(t*(speed>1?power?16:9:2)+j*2.1+side*1.5);
      joint.rotation.z=side*(widow?1.91+.146*step:.21+.07*step);
      joint.rotation.x=widow?(j-1)*.66:step*.35;
      joint.rotation.y=widow?(j-1)*.82+.15*step:0;
      elbow.rotation.z=side*(widow?-1.83:-.12);elbow.rotation.x=widow?0:.27+.17*step;
    }
  },dispose(){
    group.removeFromParent();group.traverse(o=>o.geometry?.dispose());
    for(const m of [coat,bone,brass,glow])m.dispose();
  }};
}
export function skinHunter(avatar,hunter,speed){
  let rig=rigs.get(avatar);
  if(!rig&&!hunter)return;
  if(rig&&rig.kind!==hunter?.creature){
    rig.dispose();rigs.delete(avatar);avatar.body.visible=true;rig=null;
  }
  if(!hunter)return;
  if(!rig){
    rig=monsterRig(hunter.creature);rig.kind=hunter.creature;
    avatar.group.add(rig.group);avatar.body.visible=false;rigs.set(avatar,rig);
  }
  rig.animate(performance.now()*.001,speed,hunter.powered);
}
