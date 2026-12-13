import * as T from 'three';
import {dice,tau} from './wura-surfaces.js';

const {sin,cos,abs,pow,max,sqrt,min}=Math;
const sheet=1254;
const skin=new T.Color(0xfff6dd), meat=new T.Color(0xf2d6ba), green=new T.Color(0x7ca442);
function profile(values,u){
  const p=u*(values.length-1),i=Math.min(values.length-2,Math.floor(p));
  return values[i]+(values[i+1]-values[i])*(p-i);
}

// Loft cross-sections from the thick part of the joint to the narrow handle.
// Each station describes the upper and lower edge on the source texture.
// Additional depth, curls and ridges are independent of the photo projection.
const cuts={
  chicken:{
    x:[20,393],upper:[168,127,99,79,70,74,82,94,109,124,141,160,172,175,171,168,184],
    lower:[238,278,312,320,309,294,286,270,256,242,233,230,228,232,240,238,226],
    height:[.06,.19,.242,.285,.32,.328,.308,.268,.217,.181,.143,.122,.092,.098,.119,.112,.069],
    width:.74,depth:.47,rough:.034,
  },
  // Short, slim Accra link. The casing diameter is less than a third
  // of the cut egg width, including the five shallow griddle scores.
  sausage:{
    x:[845,1236],upper:[609,574,556,554,554,553,553,549,548,559,594],
    lower:[647,679,689,691,691,691,689,683,677,667,632],
    height:[.026,.065,.069,.07,.071,.07,.071,.069,.068,.064,.024],
    width:.345,depth:.072,rough:.002,
  },
  plantain:{
    x:[26,395],upper:[1085,1043,1009,988,970,956,947,941,940,943,951,972],
    lower:[1111,1141,1151,1154,1153,1147,1139,1127,1106,1077,1044,1003],
    height:[.032,.061,.069,.074,.075,.08,.079,.074,.07,.066,.059,.028],
    width:.435,depth:.17,rough:.005,
  },
  meat:{
    x:[464,774],upper:[1030,984,938,916,912,920,927,919,922,938,993],
    lower:[1112,1169,1169,1165,1167,1171,1183,1181,1169,1147,1066],
    height:[.089,.15,.193,.218,.221,.213,.206,.19,.155,.131,.058],
    width:.289,depth:.247,rough:.028,
  }
};
export function grilled({grid,detail},id,x,z,angle,s=1,base=.045){
  const turkey=id==='turkey',cut=turkey?cuts.chicken:cuts[id],plant=id==='plantain',sausage=id==='sausage';
  const cs=cos(angle),sn=sin(angle);
  const length=detail?(id==='chicken'?62:28):14;
  const sides=detail?(id==='chicken'?45:20):9;
  grid('cut',sides,length,(u,v)=>{
    const high=profile(cut.upper,v),low=profile(cut.lower,v);
    const a=u*tau,p=cos(a),q=sin(a),tip=pow(max(0,min(1,12*v,12*(1-v))),.5);
    const wobble=sin(7*a+12*v)+.58*sin(13*a-34*v)+.41*cos(23*a+47*v);
    const char=sin(19*v+2*p+1.2);
    const arc=plant?-.023*cos(v*3.14):sausage?.013*cos(v*4.13):-.013*sin(v*3.14);
    const breadth=(low-high)/(plant?197:sausage?138:255);
    const l=cut.width*(v-.5)*s*(turkey?1.08:1);
    const m=(cut.depth*(turkey?.57:.5)*p*breadth*tip*(1+cut.rough*wobble)+arc)*s;
    const h=profile(cut.height,v)*s;
    const body=plant?Math.sign(q)*pow(abs(q),.53):q;
    const center=sausage?.036*s:plant?.042*s:id==='chicken'?.111*s:.107*s;
    let y=base+center+(h*(q>0?.73:.43))*body*tip;
    if(id==='chicken'||turkey)y+=.061*s*(1-v);
    y+=cut.rough*(wobble*.29+.3*char)*tip;
    if(plant)y+=.32*m-.38*l;
    if(sausage)y+=.05*l;
    const tx=profile(cut.x,v);
    const ty=(high+low)*.5+(low-high)*.48*p*tip;
    const glaze=(.64+.43*q+.07*char)*(1-.12*abs(2*v-1)**6);
    return [x+l*cs-m*sn,y,z+l*sn+m*cs,tx/sheet,ty/sheet,glaze,turkey?meat:undefined];
  });
}

// A real cut face, curved outside and rounded bevel. The yolk sits slightly
// proud of the white. Cucumber and tomato have distinct skins at the edge.
function slice({grid,detail},kind,x,z,y,angle,scale,tilt){
  const egg=kind==='egg',tomato=kind==='tomato';
  const [cx,cy,ru,rv]=egg?[625,209,180,147]:tomato?[1042,212,176,178]:[207,624,174,172];
  const rx=(egg?.192:tomato?.133:.116)*scale,rz=(egg?.141:tomato?.124:.109)*scale;
  const cs=cos(angle),sn=sin(angle);
  const depth=(egg?.145:.033)*scale;
  const top=detail?(egg?19:10):5,rows=top+(detail?9:4);
  grid('cut',detail?50:14,rows,(u,v)=>{
    const a=tau*u,p=cos(a),q=sin(a),j=v*rows;
    const edge=max(0,(j-top)/(rows-top)),t=min(1,j/top);
    const r=t*(egg?cos(edge*1.55):1-.1*edge);
    const l=p*r*rx,m=q*r*rz*(egg?1-.12*p:1);
    const raised=egg?.015*(1-t**3)+.006*sin(37*l)*cos(39*m)*max(0,1-t):.002*sin(4*a)*t;
    const base=egg?1-sin(edge*1.55):1-edge;
    const level=y+depth*base+raised+tilt*m;
    const rim=edge>0;
    return [x+l*cs-m*sn,level,z+l*sn+m*cs,
      (cx+ru*p*t)/sheet,(cy+rv*q*t*(egg?1-.115*p:1))/sheet,
      (1-.72*edge)*(egg?.95:1.09),rim?(egg?skin:tomato?meat:green):undefined];
  });
}
export function eggs(ctx,x,z,scale=1,base=.036){
  slice(ctx,'egg',x-.151*scale,z+.081*scale,base,-1.15,scale,-.32);
  slice(ctx,'egg',x+.141*scale,z-.058*scale,base+.022,-.68,scale,.38);
}

export function salad({grid,detail},x,z,scale){
  const rng=dice(133);
  const count=detail?16:9;
  const greens=[0x97c454,0xd3e990,0xafd68b,0xe1f9bc].map(c=>new T.Color(c));
  for(let i=0;i<count;i++){
    const a=i*2.4,cs=cos(a),sn=sin(a);
    const phase=rng()*tau,s=(.79+rng()*.38)*scale;
    const width=(.079+rng()*.035)*s;
    grid('cut',detail?10:5,detail?12:4,(u,v)=>{
      const wave=sin(10*u+phase+v*3)+.54*cos(17*v+8*u)+.3*sin(33*u-v*12);
      const dx=(u*2-1)*width*(.45+.62*sin(v*2.36))*(1+.12*wave);
      const dz=(.015+.235*v+.015*wave*v)*s;
      const ridge=abs(2*u-1);
      const h=.053+(.079+.043*cos(phase))*v+.024*ridge+.024*v*wave+.021*(i%3);
      return [x+dx*cs+dz*sn,h,z+dz*cs-dx*sn,
        (631+193*(u-.5)-v*34)/sheet,(704-177*v+28*u)/sheet,.56+.53*v,greens[i%4]];
    });
  }
  const ctx={grid,detail};
  // A bed of slaw, with loose carrot ribbons curling away from the cut edges.
  const slaw=[0xf18924,0xeef4ce,0xdcf29b,0xee7116,0xf7f1cd].map(c=>new T.Color(c));
  for(let i=0;i<(detail?46:9);i++){
    const a=tau*rng(),t=rng()*tau,rad=sqrt(rng())*.177*scale;
    const length=(.09+.11*rng())*scale,h=.15+.05*rng();
    grid('plain',1,detail?9:4,(u,v)=>{
      const l=(v-.5)*length,m=(u-.5)*.017+.021*sin(5*v+2*a);
      return [x+cos(a)*rad+cos(t)*l+sin(t)*m,h+.014*cos(v*4+t)-.027*abs(v-.5),
        z+sin(a)*rad+sin(t)*l-cos(t)*m,0,0,.91+.14*u,slaw[i%5]];
    });
  }
  slice(ctx,'cucumber',x+.119*scale,z+.026*scale,.194,.6,scale,-.18);
  slice(ctx,'cucumber',x+.056*scale,z-.071*scale,.224,-.6,scale,-.31);
  slice(ctx,'tomato',x-.089*scale,z+.054*scale,.229,-.64,scale,-.42);
}
