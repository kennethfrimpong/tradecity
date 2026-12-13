import * as T from 'three';
import {dice,kernel,tau} from './wura-surfaces.js';
const {cos,sin,abs,max,min,sqrt,pow}=Math;
const varieties={
  rice:  [0,0,0x9e5650,0xbb7863,0x844239,0xd28a6a],
  jollof:[1,0,0xf69229,0xd15913,0xc84b12,0xffab37],
  white: [2,0,0xfbf6ec,0xead6af,0xf6edd7,0xfffffc],
  fried: [0,2,0xe9b15b,0xffdb86,0xd9a04c,0xffeaad],
};
const mirror=x=>.04+.92*abs((x+8)%2-1);
const tint=new T.Color(0xf4d4f0);

export function plateRice({grid,detail},kind,x,z,rx,rz,h){
  const [col,row,...colors]=varieties[kind];
  const rng=dice(31416+col+row*3);
  const palette=colors.map(c=>new T.Color(c));
  const beans=[0x63231e,0x531b18,0x321116,0x43151a].map(c=>new T.Color(c));
  const veg=[0x508719,0x487329,0xe3660c,0x307034].map(c=>new T.Color(c));
  function point(a,r,bottom=false){
    const e=1+.032*sin(7*a)+.042*sin(3*a+1.35)+.024*sin(14*a)+.013*cos(26*a)+.012*sin(49*a);
    const p=cos(a)*r*e,q=sin(a)*r*e;
    const relief=.008*cos(p*21+q*9)+.009*cos(q*29-p*23)+.006*sin(q*57+p*31)+.006*cos(p*66-q*51);
    const y=bottom?.012:.042+h*(.055+.945*pow(max(.001,1-r**2.8),.58))+.021*p+relief;
    const u=mirror(1.61*p+.081*sin(5*q+p)+.54);
    const v=mirror(1.77*q+.092*sin(7*p+q)+.65);
    return [x+rx*p,y,z+rz*q,(col+u)/3,(row+v)/3,bottom?.24:1-.34*r**8,kind==='rice'?tint:undefined];
  }
  const rows=detail?45:14;
  grid('surface',detail?105:34,rows,(u,v)=>{
    const r=v===1?.87:sin(v*rows/(rows-1)*Math.PI/2);
    return point(tau*u,r,v===1);
  });
  // Ladled sauces follow this mound even when the portion changes size.
  const height=(px,pz)=>{
    const p=(px-x)/rx,q=(pz-z)/rz;
    const r=Math.hypot(p,q);
    return .04+h*pow(max(0,1-(r*.92)**2.8),.56)+.02*p;
  };
  if(!detail)return height;
  // Scatter on the actual height field. Extra kernels trace the contour,
  // and a small number fall around the base of the mound.
  for(let i=0;i<1140;i++){
    const a=tau*rng(),r=i<860?sqrt(rng()):.925+.075*rng();
    const [cx,cy,cz]=point(a,r);
    const bean=kind==='rice'&&rng()<.128;
    const pea=kind==='fried'&&rng()<.064;
    const b=tau*rng(),s=.015+.015*rng();
    const set=bean?beans:pea?veg:palette;
    const c=set[Math.floor(rng()*set.length)];
    kernel(grid,cx,cy+(bean?.005:-.001),cz,pea?.014:bean?.036:s,bean?.022:pea?.013:.008,bean?.023:pea?.014:.009,b,c,
      -cos(b-a)*min(1.6,r**3*1.3));
  }
  for(let i=0;i<48;i++){
    const [cx,,cz]=point(tau*rng(),1.008+rng()*.089);
    if(cx*cx+cz*cz>.90)continue;
    kernel(grid,cx,.042,cz,.018+.01*rng(),.007,.009,rng()*tau,palette[i%4]);
  }
  return height;
}
