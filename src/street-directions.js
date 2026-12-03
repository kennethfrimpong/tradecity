import * as THREE from 'three';

const signs=[
  {x:2.7,z:19.84,width:2.60,faces:[['↑ MANGO JUNCTION MALL','PARK WALK VIA GROUND FLOOR'],['↑ JUNCTION ROAD','→ MARKET LANE']]},
  {x:10.6,z:43.35,width:1.95,faces:[['↑ PARK WALK','ACCRA PARK  ·  COMMONS'],['↑ GROUND FLOOR','MALL SHOPS  ·  STREET EXIT']]},
  {x:11.30,z:77,width:1.58,faces:[['→ THE COMMONS','FOUNTAIN  ·  SEATING'],['← THE COMMONS','FOUNTAIN  ·  SEATING']]},
  {x:25.9,z:109.4,width:2.30,faces:[['← GAMES TERRACE','↑ HEDGE MAZE'],['← PARK WALK','↑ GARDEN EXCHANGE']]},
];

export function buildStreetDirections(b,paintedSign) {
  const post=new THREE.MeshStandardMaterial({color:'#293d34',roughness:.83});
  for(const {x,z,width,faces} of signs){
    const y=2.0;
    b.box(x,.96,z,.094,1.92,.094,post);
    b.block(x,z,.12,.12,0,2.10);
    b.box(x,y,z,width,.43,.080,post);
    for(const [index,copy] of faces.entries()){
      const side=index===0?-1:1;
      const panel=paintedSign.wayfinding(copy,1000,219);
      panel.emissiveMap=panel.map;
      panel.emissive.set('#ffffff');
      panel.emissiveIntensity=.29;
      b.mesh(new THREE.PlaneGeometry(width-.025,.400),panel,x,y,z+side*.043,
        {rotation:[0,side<0?Math.PI:0,0],shadow:false});
    }
  }
}
