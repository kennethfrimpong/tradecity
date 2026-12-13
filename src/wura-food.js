import * as T from 'three';
import {kitchen,kernel,dice,tau} from './wura-surfaces.js';
import {plateRice} from './wura-rice.js';
import {salad,grilled,eggs} from './wura-cuts.js';
const {cos,sin,sqrt,max,min,abs,pow}=Math;

// A trimmed section of leaf, folded at the rim. One short edge has small
// splits along the veins. The plate reads through at either end.
function leaf({grid,detail}){
  grid('liner',detail?165:44,detail?50:8,(u,v)=>{
    const a=tau*u,p=cos(a),q=sin(a);
    const split=pow(max(0,sin(67*a)),36)*max(0,p)*.046;
    const r=v*min(1.09,.954/(abs(q)+.001),1.033/(abs(p)+.001))*(1+.012*sin(11*a)+.006*cos(28*a)-split);
    const height=.012+max(0,r-.83)**2*1.6+.025*(.62+.43*sin(7*a)+.18*cos(25*a))*v**4;
    return [r*(.93*p-.367*q),height,r*(.367*p+.93*q),
      .5+.449*p*r,.5+.48*q*r,(.68+.42*v+.07*cos(34*a)*v)];
  });
}

// Sauces and small sides are plated with their own falloff and UV scale.
// tilt gives a ladle of stew the slope of the rice underneath it.
function scoop({grid,detail},type,x,z,rx,rz,h,base,bed){
  const rng=dice(95);
  const gari=type==='gari',noodles=type==='spaghetti',dark=type==='shito',hide=type==='wele';
  const [cx,cy,w,d]=gari?[1042,1042,186,146]:noodles?[1041,1039,178,167]:
    dark?[1046,621,179,157]:hide?[629,1042,141,114]:[630,625,172,163];
  const tone=hide?new T.Color(0xc58965):gari?new T.Color(0xffedbd):undefined;
  function surface(a,r,bottom=false){
    const p=cos(a)*r,q=sin(a)*r;
    const edge=1+(.052*sin(5*a)+.052*cos(9*a)+.026*sin(16*a))*(dark||noodles?.46:1);
    const ripples=.06*cos(p*13+q*9)+.04*sin(q*33)+.04*sin(q*25-p*31)+.025*cos(51*p);
    const dx=x+p*rx*edge,dz=z+q*rz*edge;
    const floor=bed?max(base,bed(dx,dz)):base;
    const top=floor+h*(.08+.92*pow(max(0,1-r*r),noodles?.46:.62)+ripples);
    const y=bottom?max(.015,floor-.078):top;
    return [dx,y,dz,(cx+p*w)/1254,(cy+q*d)/1254,
      bottom?.2:(1-.31*r**7)*(.99+.42*ripples),tone];
  }
  const rows=detail?19:7;
  grid(hide||noodles?'cut':gari?'surface':'glaze',detail?44:15,rows,(u,v)=>
    surface(u*tau,v===1?.78:sin(v*rows/(rows-1)*1.57),v===1));
  if(!detail)return;
  if(gari||type==='sauce'||dark){
    const colors=(gari?[0xf9c45b,0xe28f28,0xffde9b]:dark?[0x441809,0x260b07,0x693412]:
      [0xb42609,0xf58c28,0xa3200a]).map(c=>new T.Color(c));
    for(let i=0;i<(gari?176:33);i++){
      const a=rng()*tau,r=sqrt(rng())*.98;
      const [dx,dy,dz]=surface(a,r);
      const size=.005+.007*rng();
      kernel(grid,dx,dy,dz,size,.006,.007,rng()*tau,colors[i%3]);
    }
  }
  if(noodles){
    // Individual strands wind around the nest at varying radii and heights.
    const colors=[0xf4a345,0xe98b39,0xf7b150,0xe88f37].map(c=>new T.Color(c));
    for(let i=0;i<21;i++){
      const length=4.7+rng()*3.2,start=tau*rng(),s=.23+.69*rng();
      grid('silk',6,42,(u,v)=>{
        const a=start+length*v,t=u*tau;
        const r=s+.092*sin(a*3+i)+.042*cos(5*a+start)+.061*sin(6*v+i);
        const w=.009*(.78+.22*sin(3.14*v));
        const dh=.013*cos(a*2+start)+.008*(i%4)+.012;
        return [x+cos(a)*(rx*r+w*cos(t)),base+h*sqrt(max(.02,1-r*r))+.01+dh+w*sin(t),
          z+sin(a)*(rz*r+w*cos(t)),0,0,.73+.23*sin(t),colors[i%4]];
      });
    }
  }
}
// A flat-leaf garnish like the one on the kitchen's plain rice.
function herb({grid,detail},x,z,y){
  for(let i=0;i<5;i++){
    const a=i*1.37,cs=cos(a),sn=sin(a);
    grid('cut',detail?9:3,detail?11:5,(u,v)=>{
      const r=(u-.5)*sin(v*3.14)*(.103+.022*cos(24*v));
      const l=.157*v;
      return [x+l*cs+r*sn,y+.025*sin(4*v)+.024*abs(u-.5),z+l*sn-r*cs,
        (588+78*u)/1254,(676-120*v)/1254,.47+.18*v];
    });
  }
}
function side(ctx,id,x,z,s=1,y=.038){
  switch(id){
    case 'spaghetti':scoop(ctx,id,x,z,.286*s,.256*s,.19*s,y);break;
    case 'gari':scoop(ctx,id,x,z,.215*s,.167*s,.148*s,y);break;
    case 'vegetables':salad(ctx,x,z,s);break;
    case 'egg':eggs(ctx,x,z,s,y);break;
    case 'sausage':grilled(ctx,id,x,z,-.29,s,y);break;
    case 'plantain':
      for(let i=0;i<3;i++)grilled(ctx,id,x+(i-1)*.116*s,z-(i-1)*.042*s,1.27-.26*i,s*(.88+.11*i),y+.027*i);
      break;
    case 'wele':
      scoop(ctx,id,x,z,.166*s,.131*s,.148*s,y);
      scoop(ctx,id,x-.083*s,z+.081*s,.142*s,.086*s,.115*s,y+.049);
      break;
    default:scoop(ctx,'shito',x,z,.18*s,.147*s,.119*s,y);
  }
}
export function plateRecipe(product){
  const name=product.name;
  const rice=name.startsWith('Waakye ')?'rice':name.startsWith('Jollof')?'jollof':name.startsWith('Fried')?'fried':'white';
  const text=(name+' '+product.unit).toLowerCase();
  const extras=['egg','vegetables','wele','sausage','gari','spaghetti','plantain'].filter(k=>
    text.includes(k)||k==='vegetables'&&text.includes('salad'));
  if(text.includes('turkey'))extras.push('turkey');
  else if(/chicken|protein/.test(text)&&!product.sourceOnly)extras.push('chicken');
  if(/mixed|cowfoot/.test(text))extras.push('meat');
  return {rice,extras};
}

export function meal(product,detail){
  const {rice,extras}=plateRecipe(product);
  const k=kitchen(detail);
  const has=id=>extras.includes(id);
  const simple=extras.length<=2,custom=extras.length===0;
  const protein=has('chicken')||has('turkey');
  leaf(k);
  if(custom){
    const bed=plateRice(k,rice,-.162,.016,.661,.635,.315);
    scoop(k,'sauce',.398,.206,.254,.227,.091,.064,bed);
    scoop(k,'shito',.472,-.141,.164,.139,.104,.077,bed);
    if(rice==='white')herb(k,-.224,-.081,.398);
    return k.finish();
  }
  const bed=plateRice(k,rice,simple?-.326:-.345,simple?.096:.175,simple?.582:.545,simple?.578:.507,.335);
  if(has('spaghetti'))side(k,'spaghetti',-.483,-.439,1.12);
  if(has('gari'))side(k,'gari',-.115,-.647,1.1,.047);
  if(has('vegetables'))side(k,'vegetables',simple?.064:.21,-.51,simple?1.34:1.11);
  if(has('plantain'))side(k,'plantain',-.519,.496,1.15,.312);
  if(has('wele'))side(k,'wele',protein?.507:.464,protein?-.423:-.095,protein?.95:1.51,.05);
  if(has('meat'))grilled(k,'meat',.631,.374,.52,1.08,.058);
  if(protein)grilled(k,has('turkey')?'turkey':'chicken',simple?.482:.581,simple?.039:.01,-1.16,simple?1.53:1.19,.032);
  if(has('egg'))side(k,'egg',.173,.627,1.07,.017);
  if(has('sausage'))side(k,'sausage',-.242,-.59,1,.214);
  if(simple){
    scoop(k,'sauce',.083,.565,.203,.158,.099,.054,bed);
    scoop(k,'shito',.236,.515,.122,.118,.087,.087,bed);
  }else{
    scoop(k,'sauce',.068,-.092,.238,.203,.098,.091,bed);
    if(rice==='rice')scoop(k,'shito',.092,.174,.136,.13,.092,.105,bed);
  }
  return k.finish();
}

export function portion(id,detail=true,refresh){
  const k=kitchen(detail);
  if(id.startsWith('rice'))plateRice(k,'rice',0,0,.54,.515,.33);
  else side(k,id,0,0);
  const out=k.finish(refresh);
  if(id==='rice-2')out.scale.setScalar(.8);
  return out;
}
export function discardMeal(group){
  group.traverse(o=>{
    if(!o.isMesh)return;
    o.geometry.dispose();o.material.dispose();
  });
}
