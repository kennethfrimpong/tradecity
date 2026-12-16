// Studio studies. Profiles are in local design units. Each root is scaled to metres.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const {PI,sin,cos,abs,sqrt,pow,max,min}=Math, tau=PI*2;
const lerp=(a,b,t)=>a+(b-a)*t;
const vec=(...a)=>new T.Vector3(...a);
const mat=(color,roughness=.5,metalness=0,options={})=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide,...options});
const curve=pts=>new T.CatmullRomCurve3(pts.map(a=>vec(...a)));
function mesh(root,geo,m,name,x=0,y=0,z=0){
  const obj=new T.Mesh(geo,m);obj.name=name;obj.position.set(x,y,z);root.add(obj);return obj;
}
function grid(root,m,name,n,k,fn){
  if(root.userData.shelf){
    n=min(n,40);k=min(k,12);
  }
  const positions=[],uv=[],ids=[],colors=[];
  for(let j=0;j<=k;j++)for(let i=0;i<=n;i++){
    const a=i/n,b=j/k,[x,y,z,u=a,v=b,value=1]=fn(a,b);
    positions.push(x,y,z);uv.push(u,v);colors.push(value,value,value);
    if(i*j){let w=j*(n+1)+i;ids.push(w-n-2,w-n-1,w,w-n-2,w,w-1)}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(ids);g.computeVertexNormals();
  if(!m.vertexColors){m=m.clone();m.vertexColors=true;}
  return mesh(root,g,m,name);
}
function tube(root,m,name,pts,r,n=64){
  if(root.userData.shelf)n=min(n,16);
  return mesh(root,new T.TubeGeometry(curve(pts),n,r,8,false),m,name);
}
function lathe(root,m,name,profile){
  return mesh(root,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),128),m,name);
}
function sample(rows,t){
  const j=max(1,rows.findIndex(([x])=>x>=t));
  const a=rows[j-1],b=rows[j];
  return a.slice(1).map((v,i)=>lerp(v,b[i+1],(t-a[0])/(b[0]-a[0])));
}
// A repeatable micro-surface, independent of any catalogue image.
function texture(size,fn){
  const c=document.createElement('canvas');c.width=c.height=size;
  const ctx=c.getContext('2d'),pixels=ctx.createImageData(size,size);
  let seed=372;
  for(let i=0;i<size*size;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    let v=fn((i%size)/size,Math.floor(i/size)/size,seed/4294967296);
    pixels.data.set([v,v,v,255],i*4);
  }
  ctx.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(c);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;return map;
}
function stitches(root,p,r,distance){
  const path=curve(p),count=Math.floor(path.getLength()/distance),parts=[];
  for(let i=0;i<count;i++){
    const a=path.getPointAt(i/count),b=path.getPointAt((i+.64)/count);
    const g=new T.CylinderGeometry(r,r,a.distanceTo(b),5);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),b.clone().sub(a).normalize()));
    g.translate(...a.lerp(b,.5).toArray());parts.push(g);
  }
  mesh(root,mergeGeometries(parts),mat(0xf4ceb0),'Saddle stitch');
}
function moon(root){
  const grain=root.userData.shelf?null:texture(256,(x,y,r)=>217+23*r+6*sin(25*x+sin(y*35))*sin(y*44));
  const hide=mat(0xa44615,.374,0,{map:grain,bumpMap:grain,bumpScale:.12});
  const edge=mat(0x4c2112,.43),brass=mat(0xc29254,.24,.94);
  // Profiles run from the tips of the crescent towards its centreline.
  const out=curve([[68,137,0],[100,98,0],[126,42,0],[138,-16,0],[134,-68,0],[108,-114,0],[74,-141,0],[43,-155,0],[0,-158,0]]);
  const inner=curve([[68,137,0],[69,119,0],[72,89,0],[69,51,0],[56,19,0],[31,-4,0],[0,-11,0]]);
  const seam=(u,v,side)=>{
    const t=1-abs(2*u-1),a=out.getPointAt(t),b=inner.getPointAt(t),p=a.lerp(b,v);
    const z=(1-Math.exp(-t*10))*(28+11*pow(max(0,sin(PI*v)),.56)+1.8*cos(8*u)*sin(PI*v))+3;
    return [Math.sign(2*u-1)*p.x,p.y,side*z];
  };
  for(const side of [-1,1]){
    grid(root,hide,'Domed cowhide panel',128,34,(u,v)=>{
      const [x,y,z]=seam(u,v,side);
      return [x,y,z,x/67,y/67,.84+.16*sin(v*PI)];
    });
    for(const border of [0,1]){
      const line=Array.from({length:161},(_,i)=>seam(i/160,border,side));
      tube(root,edge,'Edge paint',line,1.05,164);
      const pitch=Array.from({length:151},(_,i)=>{
        const u=.025+i*.95/150;
        const t=1-abs(2*u-1),d=out.getPointAt(t).distanceTo(inner.getPointAt(t));
        const [x,y,z]=seam(u,border+(border?-1:1)*min(.34,2.8/d),side);
        return [x,y,z+side*.24];
      });
      if(!root.userData.shelf)stitches(root,pitch,.46,3.65);
    }
  }
  grid(root,hide,'Base gusset',128,14,(u,v)=>{
    const [x,y,z]=seam(u,0,1);
    return [x,y,z*(2*v-1),x/57,v,.76];
  });
  grid(root,mat(0x502718,.93),'Recessed suede lining',128,16,(u,v)=>{
    const [x,y,z]=seam(u,1,1);
    return [x,y-5*sin(v*PI),z*(2*v-1),u,v,.31+.61*abs(2*v-1)];
  });
  for(const s of [-1,1]){
    tube(root,edge,'Handle welt',[[s*70,132,0],[s*60,144,0],[s*43,150,0],[0,151,0]],4,24);
    grid(root,hide,'Leather handle',32,8,(u,v)=>[s*73*u,151-14*u**5,v*16-8,u,v]);
  }
  mesh(root,new RoundedBoxGeometry(94,24,29,6,6),mat(0x692a0c,.34),'Handle wrap',0,148,0);
  for(const s of [-1,1]){
    tube(root,edge,'Bound handle edge',[[s*46,138,11],[s*46,148,14],[s*46,158,11],[s*46,160,-8],[s*46,144,-14]],.9,25);
    mesh(root,new T.SphereGeometry(2.1,16,8),brass,'Snap',s*31,155,13.2);
  }
  tube(root,edge,'Wrap overlap',[[-46,155,12],[0,155,14.5],[46,155,12]],1.2);
}
function beanie(root){
  const rib=root.userData.shelf?null:texture(512,(x,y,r)=>{
    const px=x*6,py=y*11,band=cos(tau*px);
    const stitch=cos(tau*(py+abs((px+.5)%1-.5)*1.52));
    return 179+54*band+13*stitch+113*(r-.5)+9*sin(tau*24*x);
  });
  // Individual flyaway fibres and paired yarn loops in a repeating rib.
  if(rib){
  const ctx=rib.image.getContext('2d');
  let seed=21;
  const random=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
  for(let ribIndex=0;ribIndex<=6;ribIndex++)for(let row=-1;row<=11;row++)for(const sign of [-1,1]){
    const x=ribIndex*512/6,y=row*512/11;
    for(let hair=0;hair<54;hair++){
      const dx=random()*19-9;
      ctx.strokeStyle=random()<.64?'rgba(255,255,255,.52)':'rgba(36,36,36,.35)';
      ctx.lineWidth=.4+random()*1.6;
      ctx.beginPath();ctx.moveTo(x+dx,y+22);
      ctx.bezierCurveTo(x+dx+sign*9,y+17,x+dx+sign*30,y-5,x+dx+sign*16,y-25);
      ctx.stroke();
    }
  }
  }
  const yarn=mat(0xff913c,.96,0,{map:rib,bumpMap:rib,bumpScale:.06});
  const warp=x=>Math.sign(x)*pow(abs(x),.62);
  // Four tapered gores meet at the crown. The central ribs narrow at the darts.
  const dome=(u,t)=>{
    const a=u*tau,sh=cos(t*PI/2),radius=pow(max(.00001,sh),.82);
    const x=warp(sin(a)),z=warp(cos(a));
    const edge=.64*(1-t)**1.49;
    const rx=x*radius,dist=abs(rx)-edge;
    const groove=Math.exp(-dist*dist*6000);
    const stitch=abs(z)>.54?(dist<0?rx:Math.sign(x)*(.64+dist*.93)):z*radius;
    const phase=stitch*19.5+.094*sin(7*t+10*rx);
    const relief=1+.006*cos(tau*phase)-.018*groove+.004*sin(a*7+t*3);
    return [185*rx*relief,-72+253*sin(t*PI/2)+3*sin(a*3)*sh,66*z*radius*relief,phase/6,t*6.3,.94-.22*groove-.28*Math.exp(-24*t)];
  };
  grid(root,yarn,'Shaped rib knit crown',320,85,dome);
  // A folded cuff with a turned lip, outer face and darker interior.
  grid(root,yarn,'Turned cuff',360,26,(u,t)=>{
    const a=u*tau,x=warp(sin(a)),z=warp(cos(a)),rx=abs(z)>.55?x:z;
    const phase=rx*19.5+.14*sin(t*3.8+a*4)+.05*sin(17*t+6*a);
    const [w,h,d]=sample([[0,177,-70,55],[.08,186,-63,65],[.14,193,-66,73],[.74,193,-176,74],[.8,190,-181,71],[1,175,-171,51]],t);
    const r=1+.006*cos(tau*phase)+.006*sin(5*a+2*t);
    return [w*x*r,h+1.3*sin(a*7)+cos(tau*phase)*.58,d*z*r,phase/6,h/43,t>.8?.53:.94];
  });
  grid(root,mat(0x994119,.96),'Knit interior',84,20,(u,t)=>{
    const [x,y,z]=dome(u,t);
    return [x*.935,y*.965-104*(1-t)**5,z*.82];
  });
}

function adilette(root){
  const rubber=root.userData.shelf?null:texture(384,(x,y,r)=>161+94*r+10*sin(80*x+4*sin(y*45)));
  const sole=mat(0x1e3553,.55,0,{map:rubber,bumpMap:rubber,bumpScale:.68});
  const tread=mat(0x172942,.61),navy=mat(0x1c395e,.413),white=mat(0xfffefd,.55);
  // Longitudinal stations along the moulded sole. The heel cup sits below
  // the outer lip and the underside rolls upwards under the toes.
  const outline=curve([[-271,0,0],[-264,46,0],[-240,72,0],[-172,84,0],[-80,79,0],[0,83,0],[104,101,0],[190,101,0],[245,73,0],[270,23,0],[270,0,0]]);
  const profile=(u,v)=>{
    const q=outline.getPointAt(u),x=q.x;
    const [bottom,h]=sample([[-272,13,57],[-240,4,61],[-175,1,66],[-68,1,71],[0,1,73],[150,3,49],[183,4,41],[213,6,45],[249,11,51],[265,17,49],[270,23,46],[271,24,45]],x);
    const r=sample([[0,.01,0],[.14,.965,0],[.19,.993,.052],[.26,1,.16],[.72,1,.88],[.8,.987,.983],[.85,.95,1],[1,.005,1]],v);
    const centre=max(0,min(1,(v-.85)/.15));
    const depth=sin(centre*PI*.5)*min(1,q.y/63)*(15+7*cos((x+169)*.027));
    return [x,bottom+(h-bottom)*r[1]-depth,q.y*r[0]];
  };
  for(const s of [-1,1]){
    grid(root,sole,'Contoured footbed',146,46,(u,v)=>{
      const [x,y,z]=profile(u,v);
      return [x,y,z*s,x/78,(z+y)/88,v<.23?.67:v>.87?.87:1];
    });
    tube(root,tread,'Outsole seam',Array.from({length:80},(_,i)=>{
      const [x,y,z]=profile(i/79,.27);return [x,y,s*z];
    }),.91,90);
  }
  if(!root.userData.shelf){
  const cuts=[];
  for(let i=-238;i<249;i+=9){
    const g=new RoundedBoxGeometry(5,2.7,136+19*sin(i/74),1,2);
    g.translate(i,2.3+max(0,i-147)**2*.001+max(0,-i-173)**2*.0007,0);cuts.push(g);
  }
  mesh(root,mergeGeometries(cuts),tread,'Outsole channels');
  }
  // The saddle has a sloping crest. Across its arch the crown shifts
  // towards the toe. White inserts sit in the same curved surface.
  const band=(u,v,extra=0)=>{
    const a=PI*v,f=sin(a),c=cos(a);
    const x=-38+194*u+f*(71-54*u)+pow(1-f,12)*(1-2*u)*10;
    const y=14+f*(145-79*u)+6*f*sin(PI*u)-3.3*pow(2*u-1,12)*f+6*pow(1-f,24)*pow(2*u-1,8);
    const z=(90+16*sin(PI*u*.61)+extra+16*f)*c;
    return [x,y+extra*f,z];
  };
  grid(root,tread,'Padded backing',38,68,(u,v)=>band(u,v,-4));
  grid(root,navy,'Embossed vamp',120,200,(u,v)=>{
    const row=v*24,cell=u*16+.18*sin(row*PI);
    const tile=sin(tau*cell)*cos(tau*row)+.38*cos(tau*(cell*2-row));
    const p=band(u,v,1.6*tile);
    return [...p,u,v,.76+.22*tile];
  });
  for(const s of [0,1]){
    grid(root,navy,'Rolled edge',6,64,(u,v)=>band(s,v,u*5-4));
    grid(root,navy,'Strap attachment',32,5,(u,v)=>band(u,s,v*5-4));
    tube(root,navy,'Piped edge',Array.from({length:33},(_,i)=>band(s,i/32)),2.2,64);
  }
  for(let i=0;i<3;i++){
    grid(root,white,'Stripe '+(i+1),9,80,(u,v)=>band(.14+i*.283+.111*u,v,2.16));
  }
  if(root.userData.shelf)return;
  // Small raised wordmark on the lateral heel, drawn as relief.
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;
  const ctx=canvas.getContext('2d');ctx.fillStyle='black';ctx.fillRect(0,0,512,160);
  ctx.fillStyle='white';ctx.font='bold 103px Arial';ctx.fillText('adidas',10,121);
  for(const a of [-.76,0,.76]){
    ctx.save();ctx.translate(405,113);ctx.rotate(a);
    ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-33,-40,0,-94);ctx.quadraticCurveTo(33,-40,0,0);ctx.fill();ctx.restore();
  }
  ctx.fillStyle='black';for(let j=0;j<3;j++)ctx.fillRect(338,79+j*10,144,5);
  const relief=new T.CanvasTexture(canvas);
  const logo=mat(0x182f4f,.61,0,{bumpMap:relief,bumpScale:1.9,alphaMap:relief,alphaTest:.18});
  grid(root,logo,'Lateral heel stamp',40,3,(u,v)=>{
    const [x,,z]=profile(.222+.18*u,.5);
    return [x,17+v*37,z+.85,u,v];
  });
}
function charlotte(root){
  const gold=mat(0xffd78b,.245,.943);
  const ribs=22;
  // One continuous band. Radius eases into each flute and tapers to the
  // thinner shank on the palm side, with a polished bore.
  const profile=curve([[8.65,4.32,0],[9.12,4.65,.16],[10.1,4.665,.78],[10.83,4.38,.96],[11.18,3.6,1],[11.45,2.1,1],[11.48,0,1],[11.45,-2.1,1],[11.18,-3.6,1],[10.83,-4.38,.96],[10.1,-4.665,.78],[9.12,-4.65,.16],[8.65,-4.32,0],[8.62,0,0],[8.65,4.32,0]]);
  grid(root,gold,'Fluted vermeil',ribs*26,76,(u,v)=>{
    const a=u*tau,at=profile.getPoint(v);
    const flutes=pow(.5+.5*cos(a*ribs),.40);
    const r=at.x-(1-flutes)*.74*at.z;
    return [r*sin(a),at.y*(.975+.025*cos(a))*(1-.038*at.z*(1-flutes)),r*cos(a),u,v,(.65+.35*flutes)*(.89+.11*cos(a))];
  });
}
function componibili(root){
  if(root.userData.shelf){
    const lacquer=mat(0xb80610,.27);
    for(let i=0;i<3;i++){
      mesh(root,new T.CylinderGeometry(160,160,186,32),lacquer,'Module',0,112+i*189);
      mesh(root,new T.CircleGeometry(22,16),mat(0x200606),'Pull',-71,110+i*189,146).rotation.y=-.46;
    }
    mesh(root,new T.CylinderGeometry(152,152,19,32),mat(0x1c1619),'Foot',0,9.5);
    return;
  }
  const red=mat(0xf60007,.385),face=mat(0xe80003,.485),dark=mat(0x360000,.83);
  lathe(root,mat(0x231b22,.36),'Recessed black base',[[0,0],[149,0],[153,3],[154,17],[151,19],[0,19]]);
  // Bend extruded shells around the central axis. Each perforated door
  // can slide behind the shell without crossing its neighbour.
  // Tessellate around the apertures explicitly. A planar triangulator can
  // bridge a long edge with a single chord when wrapped onto a cylinder.
  function panel(name,R,half,hole,thick,m){
    const g=new T.Group();g.name=name;root.add(g);
    const parts=[];
    function section(n,k,point){
      const o=grid(g,m,name,n,k,(u,v)=>{
        const [a,y,r,l=1]=point(u,v);
        const shade=half<200?.38+.62*min(1,max(0,min(h-y-4,y-3,half-12-abs(a)))/16):1;
        return [sin(a/R)*r,y,cos(a/R)*r,u,v,l*shade];
      });
      g.remove(o);parts.push(o.geometry);
    }
    const {cx,cy,x,y,rad,h}=hole;
    for(const side of [1,-1]){
      const left=side<0?-half:half,fx=side<0?0:1;
      for(const offset of [0,-thick]){
        const rr=R+offset;
        const height=side<0?0:h;
        section(120,6,(u,v)=>[lerp(-half,half,u),lerp(height,cy+side*y,v),rr]);
        section(58,9,(u,v)=>[lerp(left,cx+side*x,u),cy+(2*v-1)*y,rr]);
        for(const up of [1,-1]){
          // A fan fills each corner between the outer square and its quarter arc.
          section(22,1,(u,v)=>[cx+side*(x-rad+rad*lerp(1,cos(u*PI*.5),v)),cy+up*(y-rad+rad*lerp(1,sin(u*PI*.5),v)),rr]);
        }
      }
      section(120,1,(u,v)=>[lerp(-half,half,u),fx*h,R-thick*v,.63]);
      section(1,1,(u,v)=>[left,h*u,R-thick*v,.58]);
    }
    const edge=[];
    for(let i=0;i<4;i++){
      const ix=i===0||i===3?1:-1,iy=i<2?1:-1;
      for(let j=0;j<=22;j++){
        const a=(i+j/22)*PI/2;
        edge.push([cx+ix*(x-rad)+rad*cos(a),cy+iy*(y-rad)+rad*sin(a)]);
      }
      if(x>rad&&i%2===0){
        for(let k=1;k<60;k++)edge.push([cx+ix*(x-rad)*(1-k/30),cy+iy*y]);
      }
    }
    section(edge.length,4,(u,v)=>{
      const [xx,yy]=edge[Math.round(u*edge.length)%edge.length];
      return [xx,yy,R-thick*v,.41+.49*(1-v)];
    });
    const rim=edge.map(([xx,yy])=>[sin(xx/R)*R,yy,cos(xx/R)*R]);
    const line=rim.filter((p,i)=>!i||Math.hypot(...p.map((x,j)=>x-rim[i-1][j]))>.01);
    tube(g,m,'Rolled lip',[...line,line[0]],.84,230);
    const finish=m.clone();finish.vertexColors=true;
    mesh(g,mergeGeometries(parts),finish,'Moulded panel');
    return g;
  }
  for(let i=0;i<3;i++){
    const y=17+i*189;
    const outer=panel('Shell',160,160*PI,{cx:0,cy:93,x:146,y:76,rad:13,h:186},6,red);
    outer.position.y=y;
    const slide=panel('Door '+(i+1),150,165,{cx:-77,cy:84,x:22,y:22,rad:22,h:168},4,face);
    slide.position.y=y+9;slide.userData.slide=true;
    // The dark inner back wall leaves the shelves clear when a door is open.
    grid(root,dark,'Lined interior',80,1,(u,v)=>{
      const a=1.07+(tau-2.14)*u;return [144*sin(a),y+4+v*178,144*cos(a)];
    });
    lathe(root,dark,'Inner shadow',[[146,y+3],[146,y+6],[134,y+6],[134,y+3],[146,y+3]]);
    lathe(root,face,'Shelf',[[0,y+3],[153,y+3],[154,y+5],[0,y+5]]);
    if(i<2)lathe(root,dark,'Panel gap',[[145,y+184],[156,y+186],[156,y+190],[145,y+191]]);
  }
  lathe(root,red,'Dished top',[[0,572],[158,572],[160,580],[160,584],[158,585],[154,585],[153,584],[152,576],[0,576]]);
}
export function build(id,detail=true){
  const root=new T.Group();
  root.userData.shelf=!detail||typeof document==='undefined';
  [moon,beanie,adilette,charlotte,componibili,pliage,polo,arizona,bracelet,lack][id](root);
  const bounds=new T.Box3().setFromObject(root);
  const extent=bounds.getSize(vec());
  const scale=vec(.001,.001,.001);
  // Match the assembled product dimensions including seams and folded edges.
  if(id===0)scale.copy(vec(11.4,13,3.15)).multiplyScalar(.0254).divide(extent);
  if(id===1)scale.setScalar(.21/extent.x);
  if(id===2)scale.setScalar(.27/extent.x);
  if(id===3)scale.y=.00935/extent.y;
  if(id===4)scale.copy(vec(.32,.585,.32)).divide(extent);
  if(id===5)scale.copy(vec(.47,.55,.19)).divide(extent);
  if(id===8)scale.z=.00082;
  if(id===7)scale.setScalar(.27/extent.x);
  root.position.copy(bounds.getCenter(vec())).multiply(scale).negate();
  root.scale.copy(scale);
  const pivot=new T.Group();pivot.name=['Moon','Remade','Adilette','Charlotte','Componibili','Le Pliage','Mesh Polo','Arizona','Love','Lack'][id];
  pivot.add(root);return pivot;
}

const box=(r,m,name,x,y,z,w,h,d,radius)=>mesh(r,new RoundedBoxGeometry(w,h,d,2,radius),m,name,x,y,z);
const stud=(root,m,x,y,z,r)=>mesh(root,new T.SphereGeometry(r,16,10),m,'Stud',x,y,z).scale.z=.46;
function pliage(root){
  const navy=mat(0x16223d,.64),tan=mat(0x924618,.48),thread=mat(0xda9a58),gold=mat(0xdeae5a,.24,.82);
  tan.userData.fabric=6;
  grid(root,navy,'Foldable canvas',102,28,(u,t)=>{
    const a=tau*u,fx=Math.sign(sin(a))*abs(sin(a))**.32,fz=Math.sign(cos(a))*abs(cos(a))**.4;
    const wave=sin(12*a+3*t)*2.6+sin(7*a-t*4)*3;
    return [fx*(155+72*t)+t*wave,14*t*fx**2+287*t,fz*(87-69*t+16*sin(t*PI)+wave),u,t,.82+.17*cos(5*a+t)];
  });
  box(root,navy,'Base',0,4,0,311,9,160,4);
  box(root,tan,'Zip',0,290,0,455,9,21,4);
  for(const s of [-1,1]){
    const handle=[[-88,269,42*s],[-82,389,49*s],[-56,504,48*s],[0,537,48*s],[56,504,48*s],[82,389,49*s],[88,269,42*s]];
    tube(root,tan,'Rolled leather strap',handle,8);
    if(!root.userData.shelf)tube(root,thread,'Handle binding',handle.map(([x,y,z])=>[x,y,z+7.9*s]),.58);
    for(const x of [-88,88]){
      box(root,tan,'Anchor',x,269,37*s,31,55,9,4).rotation.z=-x*.002;
      stud(root,gold,x,255,43*s,3.8);
    }
    box(root,tan,'Side tab',s*224,295,0,46,17,24,7).rotation.z=s*.24;
  }
  grid(root,tan,'Grained leather flap',32,15,(u,t)=>{
    const x=(u-.5)*105;
    return [x,211+18*(x/52)**4+t*(82-18*(x/52)**4),57-23*t+4*sin(PI*u)];
  });
  tube(root,thread,'Flap seam',[[-50,288,36],[-49,233,55],[-37,219,57],[0,215,60],[37,219,57],[49,233,55],[50,288,36]],.9);
  stud(root,gold,0,238,56,8);
  mesh(root,new T.TorusGeometry(12,2.5,8,28),gold,'Zip pull',200,272,24);
}
function polo(root){
  const cloth=mat(0x164737,.93),trim=mat(0x0c3527,.83),pearl=mat(0xf5e9cc,.36);
  cloth.userData.fabric=4;
  const shape=(a,t)=>{
    const x=sin(a),w=249-14*sin(PI*t)+28*t**4;
    return [x*w,t*(737-52*abs(x)**3)+2*sin(8*a),cos(a)*(69+7*sin(8*a+t*2)+3*cos(a*15-t*5))];
  };
  grid(root,cloth,'Cotton mesh body',82,22,(u,v)=>shape(tau*u,v));
  for(const s of [-1,1]){
    const sleeve=(a,t)=>[s*(220+133*t)+sin(a)*84,608-193*t+s*sin(a)*52,cos(a)*(66-10*t)];
    grid(root,cloth,'Sleeve',36,14,(u,t)=>sleeve(u*tau,t));
    grid(root,trim,'Rib cuff',36,3,(u,t)=>sleeve(u*tau,1+.115*t));
    grid(root,trim,'Folded collar',24,12,(u,t)=>[s*(8+u*94+37*t*u),746-29*u-t*(119-52*u),58+38*t-10*u]);
    tube(root,cloth,'Shoulder seam',[[s*93,714,43],[s*179,702,32],[s*267,672,0]],3.5);
  }
  box(root,trim,'Placket',0,650,80,39,166,10,4);
  for(const y of [605,671])stud(root,pearl,0,y,88,8);
  tube(root,trim,'Neckband',[[-110,706,23],[-80,741,-38],[0,756,-69],[80,741,-38],[110,706,23]],15);
  grid(root,trim,'Hem',80,2,(u,t)=>shape(tau*u,-.017*t));
}
function arizona(root){
  const base=mat(0x302118),cork=mat(0xb57c46,.88),foot=mat(0xaf7647,.91),strap=mat(0x86543a,.75),metal=mat(0xa58153,.28,.82);
  strap.userData.fabric=6;
  const shape=curve([[-136,0],[-126,31],[-81,42],[-10,39],[49,53],[108,46],[133,15],[135,0]]);
  for(const s of [-1,1]){
    for(const [m,y,h] of [[base,0,6],[cork,6,12],[foot,18,6]]){
      grid(root,m,'Moulded footbed',62,12,(u,t)=>{
        const q=shape.getPointAt(u),r=sample([[0,.002,0],[.23,.96,0],[.29,1,.1],[.63,1,.91],[.73,.955,1],[1,.002,1]],t);
        return [q.x,y+h*r[1]+max(0,q.x-75)**2*.003+(m===foot?-5*max(0,t-.73)/.27:0),q.y*s*r[0]];
      });
    }
  }
  for(const [cx,rise,w] of [[-19,68,42],[66,51,54]]){
    grid(root,strap,'Leather band',14,62,(u,v)=>[cx+(u-.5)*49+6*sin(PI*v),12+rise*sin(PI*v),w*cos(PI*v)]);
    const loop=[[cx-19,55,w*.83],[cx+19,55,w*.83],[cx+19,33,w],[cx-19,33,w],[cx-19,55,w*.83]];
    for(let i=0;i<4;i++)tube(root,metal,'Brass buckle',[loop[i],loop[i+1]],2.2,6);
    tube(root,metal,'Pin',[[cx,54,w*.84],[cx,35,w+1]],1.55,6);
    for(let k=0;k<3;k++){
      const v=.28+.055*k;
      mesh(root,new T.SphereGeometry(1.8,8,6),base,'Adjustment hole',cx+5,12+rise*sin(PI*v),w*cos(PI*v));
    }
  }
  for(let i=-113;i<115;i+=9)box(root,base,'Tread',i,-1+max(0,i-75)**2*.003,0,6,3,64,1);
}
function bracelet(root){
  const gold=mat(0xf4bd62,.19,.94),etch=mat(0x633717,.38,.65);
  lathe(root,gold,'Rounded gold band',[[29,-2.9],[29.3,-3.05],[30.5,-3.05],[30.8,-2.85],[30.8,2.85],[30.5,3.05],[29.3,3.05],[29,2.9],[29,-2.9]]);
  for(let i=0;i<10;i++){
    const a=i*tau/10,b=new T.Group();b.rotation.y=a;root.add(b);
    mesh(b,new T.TorusGeometry(1.98,.12,8,26),etch,'Engraved circle',0,0,30.78);
    box(b,etch,'Slot',0,0,30.83,3.89,.34,.11,.045).rotation.z=.68;
  }

}
function lack(root){
  const lacquer=mat(0xeeeae0,.39);
  box(root,lacquer,'Lacquered top',0,422,0,550,56,550,2.7);
  for(const x of [-249,249])for(const z of [-249,249]){
    box(root,lacquer,'Square leg',x,198,z,50,393,50,1.5);
    box(root,mat(0xd1cdc4),'Glide',x,1,z,42,2,42,.8);
  }
}
