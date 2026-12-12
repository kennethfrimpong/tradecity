// Fit the remaining line of play to the clear region between the HUD and bag.
// The pin is up-screen even on the return leg. A short putt never frames the park.
export function scoutFrame(ball,pin,width,height,detail=false,zoom=1){
  const dx=pin.x-ball.x,dz=pin.z-ball.z,d=Math.hypot(dx,dz);
  const ux=d?dx/d:1,uz=d?dz/d:0;
  const span=detail?Math.min(d,12):d;
  const pitch=1.25;
  const aspect=width/Math.max(1,height);
  const tall=width<=700&&height>510;
  const field=Math.max(span*(tall?2.45:1.56),Math.min(12,Math.max(3,d*.6))/aspect,4);
  const range=Math.min(390,Math.max(2,field/(2*Math.tan(55*Math.PI/360)*zoom)));
  const along=span*(detail&&d>12?.28:tall?.605:.53);
  const side=!tall&&width>700?field/zoom*Math.min(.13*aspect,.26):0;
  const x=pin.x-ux*along-uz*side,z=pin.z-uz*along+ux*side;
  const y=(pin.y+ball.y)/2;
  return {look:[x,y,z],eye:[x-ux*range*Math.cos(pitch),y+range*Math.sin(pitch),z-uz*range*Math.cos(pitch)],span};
}

export function golfDrag(dx,dy,putt){
  // Lock out small cross-axis finger movement on narrow screens.
  const horizontal=Math.abs(dx)>Math.abs(dy)*.28;
  const vertical=Math.abs(dy)>Math.abs(dx)*.28;
  return {angle:horizontal?dx*(putt?.033:.13):0,power:vertical?dy*(putt?.095:.25):0};
}
