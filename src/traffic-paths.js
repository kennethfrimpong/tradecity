import * as T from 'three';

// Two continuous circuits. Each bend uses a tangent arc, so tyres follow
// the marked lanes through the turn instead of cutting across the footpath.
function lane(points){
  const path=new T.CurvePath(),corners=points.map(([x,z],i)=>{
    const v=new T.Vector3(x,0,z);
    const towards=j=>{
      const [a,b]=points[(i+j+points.length)%points.length];
      return new T.Vector3(a-x,0,b-z).normalize().multiplyScalar(Math.min(5.1,Math.hypot(a-x,b-z)*.48)).add(v);
    };
    return [towards(-1),v,towards(1)];
  });
  corners.forEach(([a,v,b],i)=>{
    path.add(new T.QuadraticBezierCurve3(a,v,b));
    path.add(new T.LineCurve3(b,corners[(i+1)%points.length][0]));
  });
  const length=path.getLength(),samples=Math.ceil(length*4);
  const lookup=Array.from({length:samples},(_,i)=>path.getPoint(i/samples));
  return {length,at(s,out=new T.Vector3()){
    const k=s/length*samples,j=Math.floor(k);
    return out.copy(lookup[j%samples]).lerp(lookup[(j+1)%samples],k-j);
  }};
}
const loop=[[96,51.6],[126.45,51.6],[126.45,285.95],[32.05,285.95],[32.05,208.05],[96,208.05]];
const back=[[92,47.65],[92,203.95],[27.95,203.95],[27.95,290.05],[130.55,290.05],[130.55,47.65]];
// Westbound out to the garages and back along the opposite carriageway.
const straight=[[-150,204.04],[21,204.04],[21,207.96],[-150,207.96]];
export const cityLanes=()=>[lane(loop),lane(back),lane(straight)];
