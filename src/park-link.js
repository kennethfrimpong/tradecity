export const parkWalkX=9.45;
export const parkWalkWidth=4.10;
export const parkWalkBounds={left:parkWalkX-parkWalkWidth/2,right:parkWalkX+parkWalkWidth/2,front:48.1,back:108.2};
export const parkWalkTurn={left:parkWalkBounds.left,right:26,front:106.35,back:110.05};

export const parkLinkStops = [
  {
    id:'mall-park-link', name:'Park Walk · Mall', location:'Mango Junction Mall · Ground Floor',
    point:[parkWalkX,45.85], look:[parkWalkX,51.3], mall:true, level:0, yaw:Math.PI,
    summary:'Follow the open path from the rear passage to Accra Park.',
  },
  {
    id:'park-mall-link', name:'Park Walk · Accra Park', location:'Accra Park · West path',
    point:[parkWalkX,105.5], look:[parkWalkX,99], yaw:0,
    summary:'Follow the open path from the west entrance to Mango Junction Mall.',
  },
];
export const parkLinkPlaces=parkLinkStops.map(stop=>({
  ...stop,category:'Transport',activity:'Walk the Park Walk',keywords:'park mall shortcut passage pedestrian path west exit',
}));
export const onParkWalk=(x,z,margin=0)=>[parkWalkBounds,parkWalkTurn].some(({left,right,front,back})=>
  x>=left+margin&&x<=right-margin&&z>=front&&z<=back);
