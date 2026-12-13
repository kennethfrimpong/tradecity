import * as T from 'three';
function add(parent,geo,mat,x,y,z){
  const mesh=new T.Mesh(geo,mat);parent.add(mesh);mesh.position.set(x,y,z);return mesh;
}
const box=(o,m,x,y,z,a,b,c)=>add(o,new T.BoxGeometry(a,b,c),m,x,y,z);
const oval=(o,m,x,y,z,a,b,c)=>{const g=add(o,new T.SphereGeometry(1,16,10),m,x,y,z);g.scale.set(a,b,c);return g;};
export function craft(root,color,pearl,ink,red){
  const vessel=new T.Group();root.add(vessel);
  // Loft the keel, chines, gunwales and upper deck through five cross sections.
  const verts=[],indices=[];
  for(const [z,w,h] of [[-1.8,.76,.54],[-1,.8,.55],[.6,.74,.53],[1.5,.5,.61],[2.19,.025,.73]]){
    const start=verts.length/3;
    for(const [a,b] of [[0,-.22],[-.8,.07],[-1,h],[0,h+.035],[1,h],[.8,.07]])verts.push(a*w,b,z);
    if(start)for(let j=0;j<6;j++){
      const a=start+j,b=start+(j+1)%6;indices.push(a,a-6,b,b,a-6,b-6);
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(indices);geo.computeVertexNormals();
  color.side=T.DoubleSide;add(vessel,geo,color,0,0,0);
  box(vessel,pearl,0,.245,-1.8,1.49,.59,.06);
  box(vessel,ink,0,.4,-1.94,.49,.82,.43);
  box(vessel,pearl,0,.81,-1.94,.5,.1,.45);
  for(const side of [-1,1]){
    box(vessel,pearl,.756*side,.49,-.55,.074,.078,2.36);
    box(vessel,ink,.52*side,.679,-.5,.12,.22,1.41);
    box(vessel,pearl,.18*side,.61,1,.09,.026,1.44).rotation.x=-.105;
    box(vessel,red,.59*side,.43,-1.843,.19,.098,.04);
  }
  box(vessel,ink,0,.74,-.89,.82,.63,.17).rotation.x=-.19;
  const glass=box(vessel,ink,0,.76,.34,1.19,.42,.07);glass.rotation.x=-.51;
  box(vessel,pearl,0,.96,.24,1.21,.04,.05);
  const rider=new T.Group();vessel.add(rider);rider.position.set(0,.61,-.53);
  oval(rider,ink,0,.42,0,.264,.42,.19);
  oval(rider,red,0,.49,-.04,.28,.29,.19);
  for(const a of [-1,1]){
    oval(rider,ink,a*.25,.41,.18,.079,.09,.282).rotation.x=.45;
    box(rider,pearl,a*.136,.52,-.2,.055,.38,.025);
  }
  oval(rider,pearl,0,.92,.05,.21,.22,.22);
  oval(rider,ink,0,.815,.039,.209,.042,.211);
  for(const side of [-1,1]){
    box(rider,ink,.243*side,.485,-.067,.047,.34,.137).rotation.z=.155*side;
    box(vessel,ink,side*.576,.29,-1.84,.284,.055,.039);
    box(vessel,color,side*.615,.134,-1.854,.255,.032,.043);
    box(vessel,pearl,side*.514,.542,-1.62,.394,.037,.054);
    const cleat=add(vessel,new T.TorusGeometry(.044,.009,8,20),ink,side*.467,.236,-1.874);
    cleat.rotation.y=.4;
  }
  oval(vessel,ink,0,.784,-1.911,.31,.158,.26);
  oval(vessel,pearl,0,.829,-1.906,.298,.142,.264);
  box(vessel,color,0,.834,-2.149,.202,.048,.048);
  oval(rider,ink,0,.94,.14,.215,.103,.169);
  // Raised chines, twin exhausts, stern deck and handrails.
  for(const a of [-1,1]){
    const pipe=add(vessel,new T.CylinderGeometry(.096,.111,.32,18),pearl,.14*a,.34,-2.11);
    pipe.rotation.x=Math.PI/2;
    add(vessel,new T.CircleGeometry(.076,16),ink,.14*a,.34,-2.277).rotation.y=Math.PI;
    box(vessel,ink,.677*a,.603,-.493,.044,.054,2.22);
    for(let j=0;j<5;j++)box(vessel,ink,a*.504,.568,-1.16-.108*j,.374,.012,.042);
    box(vessel,color,.594*a,.33,-1.852,.163,.028,.043);
    const curve=new T.CatmullRomCurve3([[.765,.55,-1.65],[.736,.72,-1.54],[.726,.74,-.34],[.682,.69,.49],[.53,.61,1.16]].map(([x,y,z])=>new T.Vector3(x*a,y,z)));
    add(vessel,new T.TubeGeometry(curve,18,.024,8),pearl,0,0,0);
  }
  for(let j=0;j<5;j++)box(vessel,pearl,0,.456+.049*j,-2.163,.301,.014,.04);
  const stripe=oval(rider,color,0,.935,-.012,.046,.224,.17);
  stripe.rotation.x=-.16;
  vessel.scale.set(1.13,1,1.19);
  return {vessel,rider};
}
