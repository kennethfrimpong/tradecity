// The designs are placed on the unposed garment, so seams travel with the
// body. Derivative-based filtering keeps checks and ribs quiet at a distance.
export const streetKnit = `
  float x = abs(fabricPoint.x);
  float y = fabricPoint.y;
  float front = step(.038,fabricPoint.z);
  vec3 cream=vec3(.89,.80,.64);
  vec3 dark=cTop*.23;
  float zip=front*(1.-smoothstep(.003,.006,x));
  float edging=front*(1.-smoothstep(.014,.017,x));
  float button=front*(1.-smoothstep(.004,.006,length(vec2(x,mod(y+.021,.065)-.0325))));
  vec3 cloth=cTop;
  if(printKind<5.5){
    float piping=abs(y-1.31);
    cloth=mix(dark,cTop,smoothstep(1.27,1.275,y));
    cloth=mix(cloth,cream,1.-smoothstep(.01,.015,piping));
    cloth=mix(cloth,dark,edging);
    cloth=mix(cloth,vec3(.54),zip);
  }else if(printKind<6.5){
    float stripe=abs(fract((y-.98)*5.)-.5);
    cloth=mix(cTop,cream,1.-smoothstep(.16,.18,stripe));
    cloth=mix(cloth,dark,1.-smoothstep(.008,.02,abs(stripe-.225)));
    cloth=mix(cloth,cTop*.6+cream*button,edging*step(1.32,y));
  }else if(printKind<7.5){
    float openFront=smoothstep(.047,.052,x-.02*sin(y*9.));
    cloth=mix(cloth,mix(cream,cloth,openFront),front);
    vec2 pocket=abs(vec2(x-.108,y-1.265))-vec2(.039,.05);
    float border=max(pocket.x,pocket.y);
    cloth*=1.-.35*front*(1.-smoothstep(.001,.003,abs(border)));
    cloth=mix(cloth,cloth*.68,front*step(1.29,y)*step(y,1.315)*step(border,.002));
  }else if(printKind<8.5){
    float rib=x*70.+sin(y*68.)*.8;
    float band=abs(fract(rib*.33)-.5);
    float relief=.85+.18*cos(rib*6.283)+.11*cos(band*11.+sin(y*46.));
    cloth*=mix(relief,1.,smoothstep(.18,.55,fwidth(rib)));
  }else if(printKind<9.5){
    float opening=max(.0,(y-1.19)*.46);
    float hem=1.-smoothstep(.006,.009,abs(x-opening));
    cloth=mix(cloth,cream,front*(1.-smoothstep(opening,opening+.005,x)));
    cloth=mix(cloth,dark,hem*front);
    cloth+=cream*button*step(y,1.19);
  }else{
    vec2 checks=abs(fract(vec2(fabricPoint.x+.21*fabricPoint.z,y)*12.)-.5);
    float line=min(checks.x,checks.y);
    float fade=smoothstep(.12,.48,fwidth(fabricPoint.x)*12.);
    cloth=mix(dark,cloth,smoothstep(.12,.15,line));
    cloth=mix(cloth,cream*.57,1.-smoothstep(.009,.027,abs(line-.205)));
    cloth=mix(cloth,cTop*.7,fade);
    cloth=mix(cloth,dark+button*cream,edging);
  }
  fabric=mix(cBottom,cloth,topHalf);
`;
