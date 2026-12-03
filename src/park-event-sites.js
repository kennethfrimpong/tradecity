import * as THREE from 'three';
export function buildParkEventSites(b,materials,paintedSign) {
  const {box,cylinder,mesh,block}=b;
  const flat={shadow:false};
  const wood=materials.laminate;
  const green=new THREE.MeshStandardMaterial({color:'#283f34'});
  const brass=new THREE.MeshStandardMaterial({color:'#b37d43',roughness:.43,metalness:.32});
  const x=53.03,z=118.5;
  const plate=paintedSign([
    {text:'ACCRA PARK',y:44,size:33,color:'#d4af72',family:'"Barlow Condensed"',weight:700},
    {text:'PILOLO',y:119,size:111,color:'#fff1d3',family:'"Barlow Condensed"',weight:850},
    {text:'FIND THE HIDDEN STICKS',y:173,size:37,color:'#f3d6a2',family:'"Barlow Condensed"',weight:700},
  ],'#263e33',620,220);
  for(const offset of [-.66,.66]){
    box(x+offset,.88,z,.12,1.76,.13,wood);
    cylinder(x+offset,1.756,z,.083,.085,.06,brass,flat,12);
    block(x+offset,z,.15,.16,0,1.76);
  }
  box(x,1.32,z,1.54,.59,.13,wood);
  for(const direction of [-1,1])mesh(new THREE.PlaneGeometry(1.41,.50),plate,x,1.32,z+direction*.067,
    {rotation:[0,direction===1?0:Math.PI,0],shadow:false});
  box(x,.48,z,1.21,.075,.32,wood);
  for(const offset of [-.39,-.13,.13,.39]){
    cylinder(x+offset,.554,z,.018,.022,.31,brass,{...flat,rotation:[Math.PI/2,0,0]},8);
  }
  box(x,.114,z,1.53,.228,.74,green);
  block(x,z,1.53,.74,0,.23);
}
