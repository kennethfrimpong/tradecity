import { MathUtils } from 'three';

// Dimensions in the pets' bind pose, metres, facing +Z. Work across all
// skinned parts so the nose, eyes and whiskers follow the cheek profile.
const profiles={
  'miso-calico':{neck:.115,face:.19,eye:.253,width:1.18,depth:.94,belly:.148,round:.13},
  'koko-beagle':{neck:.14,face:.246,eye:.443,width:1.09,depth:.96,belly:.24,round:.055},
  'lop-eared-rabbit':{neck:.042,face:.112,eye:.125,width:1.17,depth:.92,belly:.083,round:.21},
  'red-squirrel':{neck:.035,face:.081,eye:.083,width:1.2,depth:.94,belly:.055,round:.15},
  'guinea-pig':{neck:.045,face:.102,eye:.076,width:1.1,depth:.94,belly:.06,round:.14},
};
const smooth=MathUtils.smoothstep;

export function sculptCompanion(mesh,id){
  const p=profiles[id];
  if(!p)return;
  const geometry=mesh.geometry;
  const {position,skinIndex,skinWeight}=geometry.attributes;
  const bones=mesh.skeleton.bones;
  const tail=bones.map(b=>/^Tail/.test(b.name));
  const ears=bones.map(b=>/^Ear/.test(b.name));
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    let plume=0,ear=0;
    for(let j=0;j<4;j++){
      const index=skinIndex.getComponent(i,j);
      if(tail[index])plume+=skinWeight.getComponent(i,j);
      if(ears[index])ear+=skinWeight.getComponent(i,j);
    }
    const head=smooth(z,p.neck,p.face)*smooth(y,p.eye*.43,p.eye*.78);
    const core=(1-head)*(1-plume)*smooth(y,p.belly*.26,p.belly*.82);
    let xx=x*(1+head*(p.width-1)+core*p.round);
    let yy=y+(y-p.eye)*.075*head+(y-p.belly)*core*.10;
    let zz=z+(z-p.face)*(p.depth-1)*head;
    if(id==='red-squirrel'){
      // Widen the brush, with a tapered root and a curled tip.
      const brush=plume*smooth(y,.065,.13);
      xx+=x*brush*.95;
      zz+=brush*(z+.087)*.32+brush*.024*smooth(y,.176,.235);
      yy-=brush*.014*smooth(y,.115,.235);
      yy+=ear*.012;
    }else if(id==='lop-eared-rabbit'){
      // Fold the pinnae down and out from the cheeks into rounded lops.
      const tip=ear*(1-smooth(y,.056,.147));
      const angle=.88*ear*(1-smooth(y,.118,.161));
      const side=Math.abs(x)-.042,depth=z-.11;
      xx+=Math.sign(x)*(side*(Math.cos(angle)-1)+depth*Math.sin(angle)+tip*.012);
      zz+=depth*(Math.cos(angle)-1)-side*Math.sin(angle);
      yy-=tip*.016;
      zz+=tip*.017;
      yy+=core*.013*smooth(y,.067,.132);
    }else if(id==='guinea-pig'){
      yy+=ear*.006;
      yy+=core*.014*smooth(y,.054,.103);
      xx+=Math.sign(x)*ear*.004;
    }else if(id==='miso-calico'){
      xx+=x*plume*.34;
      yy+=ear*.006;
    }else if(id==='koko-beagle'){
      yy-=ear*.011;
    }
    position.setXYZ(i,xx,yy,zz);
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}
