// The two Parkside Billiards tables in the park, built to the same geometry the
// physics uses, with live balls, a cue, the aim guide and the camera for 3D play.
import * as THREE from 'three';
import { parkGameTables } from './accra-park-layout.js';
import { poolTable,poolSurface,poolRack,headString,ballGroup } from './park-pool-rules.js';
import { sinCos } from './park-ball-physics.js';
import { ballColor,poolCloth,poolClothDeep,poolWood } from './park-pool-play.js';

const {width:W,height:H,radius:R}=poolSurface;
export const clothY=.8875;
const ballY=clothY+R;
const railTop=clothY+.042;

function ballTexture(id){
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const g=c.getContext('2d');
  const base=ballColor(id),stripe=id>8;
  g.fillStyle=stripe||id===0?'#FBF6EA':base;g.fillRect(0,0,512,256);
  if(stripe){g.fillStyle=base;g.fillRect(0,256/3,512,256/3);}
  for(const u of [128,384]){
    if(id===0){g.fillStyle='#E5304A';g.beginPath();g.arc(u,128,7,0,7);g.fill();continue;}
    g.fillStyle='#FBF6EA';g.beginPath();g.arc(u,128,33,0,7);g.fill();
    g.save();g.translate(u,128);g.scale(-1,1);
    g.fillStyle='#14112B';g.font='800 36px Unbounded, system-ui, sans-serif';g.textAlign='center';g.textBaseline='middle';
    g.fillText(String(id),0,2);g.restore();
  }
  const texture=new THREE.CanvasTexture(c);
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

function ribbon(color,opacity=1){
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false}));
  mesh.geometry.rotateX(-Math.PI/2);mesh.geometry.translate(.5,0,0);
  mesh.renderOrder=3;mesh.visible=false;
  return mesh;
}

// ── Walking round the table ────────────────────────────────────────────────
// Players step back from the rail while the other one plays, and walk round the
// table (never through it) to reach the cue ball.
const tableHalf=[W/2+.16,H/2+.16], cornerGap=.38;
const tableAt=tableId=>parkGameTables.find(table=>table.tableId===tableId&&table.id==='eight-ball');

/** Where a player waits while the other one shoots: off a corner on their own side. */
export function poolRest(tableId,seat){
  const table=tableAt(tableId);
  if(!table)return null;
  const side=seat===1?1:-1;
  const x=table.x+side*(tableHalf[0]-.25), z=table.z+side*(tableHalf[1]+1.05);
  return {x,z,facing:Math.atan2(table.x-x,-(table.z-z))};
}

function crossesTable(table,[ax,az],[bx,bz]){
  // Liang–Barsky against the table top, a hair smaller so walking along a rail is fine.
  const hx=tableHalf[0]-.03,hz=tableHalf[1]-.03;
  let t0=0,t1=1;
  const dx=bx-ax,dz=bz-az;
  for(const [p,q] of [[-dx,ax-(table.x-hx)],[dx,table.x+hx-ax],[-dz,az-(table.z-hz)],[dz,table.z+hz-az]]){
    if(Math.abs(p)<1e-9){if(q<0)return false;continue;}
    const r=q/p;
    if(p<0){if(r>t1)return false;if(r>t0)t0=r;}else{if(r<t0)return false;if(r<t1)t1=r;}
  }
  return t1-t0>1e-6;
}
/** The next point to walk to on the way from `from` to `to`, going round the table. */
export function poolWalkStep(tableId,from,to){
  const table=tableAt(tableId);
  if(!table||!crossesTable(table,from,to))return to;
  const ax=tableHalf[0]+cornerGap,az=tableHalf[1]+cornerGap;
  const corners=[[-ax,-az],[ax,-az],[ax,az],[-ax,az]].map(([x,z])=>[table.x+x,table.z+z]);
  const length=points=>points.reduce((sum,point,i)=>i?sum+Math.hypot(point[0]-points[i-1][0],point[1]-points[i-1][1]):0,0);
  let best=null;
  for(let start=0;start<4;start++){
    // Standing on a corner already: walk on to the next one rather than to this one.
    if(Math.hypot(corners[start][0]-from[0],corners[start][1]-from[1])<.05||crossesTable(table,from,corners[start]))continue;
    for(const turn of [1,3]){
      const path=[from,corners[start]];
      for(let k=0;k<3&&crossesTable(table,path.at(-1),to);k++)path.push(corners[(start+turn*(k+1))%4]);
      if(crossesTable(table,path.at(-1),to))continue;
      path.push(to);
      const total=length(path);
      if(!best||total<best.total)best={total,next:path[1]};
    }
  }
  return best?.next??to;
}

export function createPool3D(scene){
  const tables=parkGameTables.filter(table=>table.id==='eight-ball');
  const shared={
    sphere:new THREE.SphereGeometry(R,32,20).rotateX(Math.PI/2),
    cloth:new THREE.MeshStandardMaterial({color:poolCloth,roughness:.93}),
    cushion:new THREE.MeshStandardMaterial({color:poolClothDeep,roughness:.9}),
    wood:new THREE.MeshStandardMaterial({color:poolWood,roughness:.55}),
    night:new THREE.MeshStandardMaterial({color:'#0B0918',roughness:.8}),
    sun:new THREE.MeshStandardMaterial({color:'#FFD43B',roughness:.4,emissive:'#5a4300',emissiveIntensity:.25}),
  };
  const materials=Array.from({length:16},(_,id)=>new THREE.MeshPhysicalMaterial({map:ballTexture(id),roughness:.2,clearcoat:1,clearcoatRoughness:.06}));
  const rack=poolRack((()=>{let s=7;return()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);})()).balls;
  const quat=new THREE.Quaternion();

  function buildTable(table){
    const group=new THREE.Group();
    group.position.set(table.x-W/2,0,table.z-H/2);
    // Cloth with the pocket holes cut out (shape drawn in table x/y, laid flat so y becomes world z).
    const shape=new THREE.Shape();
    shape.moveTo(-.12,-.12);shape.lineTo(W+.12,-.12);shape.lineTo(W+.12,H+.12);shape.lineTo(-.12,H+.12);shape.closePath();
    for(const pocket of poolTable.pockets){
      const hole=new THREE.Path();hole.absarc(pocket.x,pocket.y,pocket.corner?.062:.056,0,Math.PI*2,true);shape.holes.push(hole);
    }
    const clothGeometry=new THREE.ShapeGeometry(shape,24);clothGeometry.rotateX(Math.PI/2);
    const cloth=new THREE.Mesh(clothGeometry,shared.cloth);cloth.position.y=clothY;cloth.receiveShadow=true;
    cloth.material.side=THREE.DoubleSide;
    group.add(cloth);
    for(const poly of poolTable.cushions){
      const s=new THREE.Shape(poly.map(([x,y])=>new THREE.Vector2(x,y)));
      const geo=new THREE.ExtrudeGeometry(s,{depth:.04,bevelEnabled:false});geo.rotateX(Math.PI/2);
      const mesh=new THREE.Mesh(geo,shared.cushion);mesh.position.y=railTop-.002;mesh.castShadow=mesh.receiveShadow=true;
      group.add(mesh);
    }
    // Wooden rails around the cushions, notched at the pockets by the dark pocket cups.
    const rail=(x,z,w,d)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,.07,d),shared.wood);m.position.set(x,railTop-.033,z);m.castShadow=m.receiveShadow=true;group.add(m);};
    for(const y of [-.13,H+.13])rail(W/2,y,W+.32,.06);
    for(const x of [-.13,W+.13])rail(x,H/2,.06,H+.2);
    const half=W/2-.062-.07;
    for(const y of [-.077,H+.077])for(const x of [.07+half/2,W-.07-half/2])rail(x,y,half,.054);
    for(const x of [-.077,W+.077])rail(x,H/2,.054,H-.14);
    for(const pocket of poolTable.pockets){
      const cup=new THREE.Mesh(new THREE.CylinderGeometry(pocket.corner?.068:.062,.05,.11,20,1,true),shared.night);
      cup.position.set(pocket.x,clothY-.05,pocket.y);group.add(cup);
      const floor=new THREE.Mesh(new THREE.CircleGeometry(.06,16),shared.night);floor.rotation.x=-Math.PI/2;floor.position.set(pocket.x,clothY-.1,pocket.y);group.add(floor);
      const rim=new THREE.Mesh(new THREE.TorusGeometry(pocket.corner?.072:.066,.012,8,24,Math.PI*1.25),shared.night);
      rim.rotation.x=-Math.PI/2;rim.position.set(pocket.x,railTop+.004,pocket.y);
      rim.rotation.z=Math.atan2(pocket.y-H/2,pocket.x-W/2)-Math.PI*.625;
      group.add(rim);
    }
    const diamond=new THREE.CircleGeometry(.009,4);diamond.rotateX(-Math.PI/2);
    for(let k=1;k<8;k++)if(k!==4)for(const y of [-.105,H+.105]){const m=new THREE.Mesh(diamond,shared.sun);m.position.set(k*W/8,railTop+.003,y);group.add(m);}
    for(let k=1;k<4;k++)for(const x of [-.105,W+.105]){const m=new THREE.Mesh(diamond,shared.sun);m.position.set(x,railTop+.003,k*H/4);group.add(m);}
    const spot=new THREE.Mesh(new THREE.CircleGeometry(.008,12),new THREE.MeshBasicMaterial({color:'#e9f2ee',transparent:true,opacity:.5}));
    spot.rotation.x=-Math.PI/2;spot.position.set(W*.75,clothY+.0008,H/2);group.add(spot);
    const balls=Array.from({length:16},(_,id)=>{
      const mesh=new THREE.Mesh(shared.sphere,materials[id]);
      mesh.castShadow=true;
      const at=rack[id];mesh.position.set(at[0],ballY,at[1]);
      mesh.quaternion.set(0,Math.sin((id*1.37)%(2*Math.PI)/-2),0,Math.cos((id*1.37)%(2*Math.PI)/2));
      group.add(mesh);
      return mesh;
    });
    scene.add(group);
    return {table,group,balls};
  }
  const built=tables.map(buildTable);

  // Aim aids and the cue live on whichever table is in play.
  const aids=new THREE.Group();
  const line=ribbon('#ffffff',.85),objectLine=ribbon('#FFD43B',.95),cueLine=ribbon('#ffffff',.45);
  const ghost=new THREE.Mesh(new THREE.SphereGeometry(R,20,12),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.28,depthWrite:false}));
  const ghostRing=new THREE.Mesh(new THREE.RingGeometry(R*.92,R*1.06,28),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.9,depthWrite:false}));
  ghostRing.rotation.x=-Math.PI/2;
  const foulRing=new THREE.Mesh(new THREE.RingGeometry(R*1.25,R*1.45,28),new THREE.MeshBasicMaterial({color:'#FF3D8B',depthWrite:false}));
  foulRing.rotation.x=-Math.PI/2;
  const placeRing=new THREE.Mesh(new THREE.RingGeometry(R*1.45,R*1.7,32),new THREE.MeshBasicMaterial({color:'#2DD4E8',depthWrite:false}));
  placeRing.rotation.x=-Math.PI/2;
  const kitchen=new THREE.Mesh(new THREE.PlaneGeometry(headString,H),new THREE.MeshBasicMaterial({color:'#2DD4E8',transparent:true,opacity:.14,depthWrite:false}));
  kitchen.rotation.x=-Math.PI/2;kitchen.position.set(headString/2,clothY+.0012,H/2);
  const pocketRings=poolTable.pockets.map(pocket=>{
    const ring=new THREE.Mesh(new THREE.RingGeometry(.038,.05,28),new THREE.MeshBasicMaterial({color:'#FFD43B',transparent:true,depthWrite:false}));
    ring.rotation.x=-Math.PI/2;ring.position.set(pocket.aim[0],clothY+.002,pocket.aim[1]);aids.add(ring);return ring;
  });
  for(const mesh of [ghost,ghostRing,foulRing,placeRing,kitchen])mesh.renderOrder=3;
  aids.add(line,objectLine,cueLine,ghost,ghostRing,foulRing,placeRing,kitchen);
  aids.visible=false;

  // A two-piece cue in Festival colours: cyan tip, ivory ferrule, maple shaft, sun ring, magenta wrap, night butt.
  const cue=new THREE.Group();
  const stick=new THREE.Group();
  const part=(from,to,r0,r1,color,rough=.45)=>{
    const m=new THREE.Mesh(new THREE.CylinderGeometry(r0,r1,to-from,18),new THREE.MeshStandardMaterial({color,roughness:rough}));
    m.rotation.z=-Math.PI/2;m.position.x=-(from+to)/2;m.castShadow=true;stick.add(m);
  };
  part(0,.012,.0062,.0062,'#2DD4E8',.8);part(.012,.035,.0063,.0066,'#F4F1FF',.3);part(.035,1.0,.0066,.0105,'#E9D2A2',.35);
  part(1.0,1.03,.0105,.0108,'#FFD43B',.3);part(1.03,1.3,.0108,.0135,'#FF3D8B',.7);part(1.3,1.46,.0135,.0145,'#14112B',.4);
  cue.add(stick);cue.visible=false;
  let current=null;

  const tmp=new THREE.Vector3(),look=new THREE.Vector3(),rigPos=new THREE.Vector3(),rigTarget=new THREE.Vector3(),rigUp=new THREE.Vector3(0,1,0);
  let rigReady=false,rigFov=50,shotView=null,camera=null,waitView=null;
  const world=(x,y,h=ballY)=>tmp.set(current.table.x-W/2+x,h,current.table.z-H/2+y);

  function attach(tableId){
    const next=built.find(entry=>entry.table.tableId===tableId)??null;
    if(next===current)return;
    current=next;rigReady=false;waitView=null;
    aids.removeFromParent();cue.removeFromParent();
    if(current){current.group.add(aids);current.group.add(cue);}
  }
  function idle(entry){
    for(const [id,mesh] of entry.balls.entries()){mesh.visible=true;mesh.position.set(rack[id][0],ballY,rack[id][1]);}
  }
  function placeRibbon(mesh,from,dir,length,width,lift=.0016){
    mesh.visible=length>.004;
    if(!mesh.visible)return;
    mesh.position.set(from[0],clothY+lift,from[1]);
    mesh.rotation.y=-Math.atan2(dir[1],dir[0]);
    mesh.scale.set(length,1,width);
  }

  function render(o){
    if(!current)return;
    const {balls,quats,aim,canShoot,placing,predict,mode,onEight,view,replay,strike}=o;
    for(const [id,mesh] of current.balls.entries()){
      const at=balls[id];
      mesh.visible=Boolean(at);
      if(!at)continue;
      mesh.position.set(at[0],ballY,at[1]);
      const q=quats[id];mesh.quaternion.set(q[0],-q[2],q[1],q[3]);
    }
    const showAids=canShoot&&!replay&&mode==='3d';
    aids.visible=showAids||Boolean(placing&&mode==='3d');
    if(predict&&showAids){
      const cueBall=balls[0];
      placeRibbon(line,[cueBall[0]+predict.dir[0]*R,cueBall[1]+predict.dir[1]*R],predict.dir,
        Math.hypot(predict.ghost[0]-cueBall[0],predict.ghost[1]-cueBall[1])-R,.0042);
      ghost.visible=ghostRing.visible=true;
      ghost.position.set(predict.ghost[0],ballY,predict.ghost[1]);
      ghostRing.position.set(predict.ghost[0],clothY+.0018,predict.ghost[1]);
      if(predict.hit>=0){
        const target=balls[predict.hit];
        const legal=o.legal(predict.hit);
        objectLine.material.color.set(legal?'#FFD43B':'#FF3D8B');
        placeRibbon(objectLine,target,predict.object,predict.objectReach,.006);
        placeRibbon(cueLine,predict.ghost,predict.cue,predict.cueReach,.0035);
        foulRing.visible=!legal;foulRing.position.set(target[0],clothY+.0018,target[1]);
      }else{objectLine.visible=cueLine.visible=foulRing.visible=false;}
    }else{line.visible=objectLine.visible=cueLine.visible=ghost.visible=ghostRing.visible=foulRing.visible=false;}
    placeRing.visible=Boolean(placing&&balls[0]);
    if(placeRing.visible)placeRing.position.set(balls[0][0],clothY+.0018,balls[0][1]);
    kitchen.visible=Boolean(placing&&o.kitchen);
    const called=aim.pocket??aim.autoPocket;
    for(const [i,ring] of pocketRings.entries()){
      ring.visible=Boolean(onEight&&canShoot&&!replay);
      ring.material.opacity=called===i?1:.4;
      ring.scale.setScalar(called===i?1.25:1);
    }
    // The cue: drawn back with the power, or striking for someone else's shot.
    const prerolling=Boolean(replay?.preroll&&strike!==undefined&&performance.now()<replay.start);
    cue.visible=Boolean(balls[0])&&(canShoot&&mode==='3d'||prerolling);
    if(cue.visible){
      const angle=prerolling?replay.last.angle:aim.angle;
      const back=prerolling?strike:(aim.power/100)*.26+.012;
      const [s,c]=sinCos(angle);
      const at=prerolling?replay.last.start[0]:balls[0];
      const lift=.11;
      cue.position.set(at[0]-c*(R+back),ballY+aim.spin[1]*R*.45*(prerolling?0:1),at[1]-s*(R+back));
      cue.rotation.set(0,-Math.atan2(s,c),0);
      stick.rotation.z=-lift;
      stick.position.z=prerolling?0:aim.spin[0]*R*.45;
    }
  }

  // ── Camera clearance ───────────────────────────────────────────────────────
  // The tables sit under a pavilion with trees close by. Once per table, copy the
  // scenery triangles around it into one small, unrendered mesh, so the cameras can
  // check their line to the table cheaply every frame and stay out of leaves, posts
  // and the roof.
  const clearance=new Map(),probe=new THREE.Raycaster(),probeDir=new THREE.Vector3(),probeFrom=new THREE.Vector3();
  function scenery(entry){
    if(clearance.has(entry))return clearance.get(entry);
    const {x,z}=entry.table,reach=4.5;
    const area=new THREE.Box3(new THREE.Vector3(x-reach,clothY+.05,z-reach),new THREE.Vector3(x+reach,clothY+4.5,z+reach));
    const own=new Set();for(const item of built)item.group.traverse(child=>own.add(child));
    const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),tri=new THREE.Triangle(),sphere=new THREE.Sphere(),m=new THREE.Matrix4();
    const points=[];
    scene.updateMatrixWorld();
    scene.traverseVisible(object=>{
      // Skinned meshes are people and pets: they move, and the camera may pass them.
      if(!object.isMesh||object.isSkinnedMesh||own.has(object))return;
      const geometry=object.geometry,position=geometry?.attributes?.position;
      if(!position)return;
      if(!geometry.boundingSphere)geometry.computeBoundingSphere();
      const index=geometry.index,count=index?index.count:position.count;
      for(let k=0;k<(object.isInstancedMesh?object.count:1);k++){
        if(object.isInstancedMesh){object.getMatrixAt(k,m);m.premultiply(object.matrixWorld);}else m.copy(object.matrixWorld);
        if(!area.intersectsSphere(sphere.copy(geometry.boundingSphere).applyMatrix4(m)))continue;
        for(let i=0;i+2<count;i+=3){
          a.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(m);
          b.fromBufferAttribute(position,index?index.getX(i+1):i+1).applyMatrix4(m);
          c.fromBufferAttribute(position,index?index.getX(i+2):i+2).applyMatrix4(m);
          if(area.intersectsTriangle(tri.set(a,b,c)))points.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
        }
      }
    });
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geometry.computeBoundingSphere();
    const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
    mesh.updateMatrixWorld();
    // The lowest thing straight above the table (a lamp, the roof) caps the top view.
    probe.set(probeFrom.set(x,clothY+.05,z),probeDir.set(0,1,0));probe.far=10;
    const ceiling=probe.intersectObject(mesh,false)[0]?.point.y??Infinity;
    const result={mesh,ceiling,cache:new Map()};
    clearance.set(entry,result);
    return result;
  }
  /** How far from `target` towards `pos` the camera can sit with a little room to spare. */
  function room(target,pos){
    const near=scenery(current);
    probeDir.set(pos[0]-target[0],pos[1]-target[1],pos[2]-target[2]);
    const length=probeDir.length();
    if(length<1e-6)return 0;
    const key=pos.map(v=>Math.round(v*20)).join()+'|'+target.map(v=>Math.round(v*20)).join();
    if(near.cache.has(key))return near.cache.get(key);
    probe.set(probeFrom.set(...target),probeDir.divideScalar(length));probe.far=length+.3;
    const hit=probe.intersectObject(near.mesh,false)[0];
    const free=hit?Math.max(0,hit.distance-.3):length;
    if(near.cache.size>400)near.cache.clear();
    near.cache.set(key,free);
    return free;
  }
  /** Keep a camera's line to its target clear: first tilt it up over whatever is in the
   *  way (same distance, steeper look), and only pull it in when no tilt is clear. */
  function clear(target,pos,least=.35){
    const offset=pos.map((v,i)=>v-target[i]);
    const length=Math.hypot(...offset);
    let best=pos,bestFree=room(target,pos);
    if(bestFree>=length-1e-6)return pos;
    const flat=Math.hypot(offset[0],offset[2]),rise=Math.atan2(offset[1],flat);
    for(const k of [.2,.4,.6,.8]){
      const up=rise+(1.4-rise)*k,reach=Math.cos(up)*length/(flat||1);
      const at=[target[0]+offset[0]*reach,target[1]+Math.sin(up)*length,target[2]+offset[2]*reach];
      const free=room(target,at);
      if(free>=length-1e-6)return at;
      if(free>bestFree){best=at;bestFree=free;}
    }
    const k=Math.max(least,bestFree)/length;
    return target.map((v,i)=>v+(best[i]-v)*k);
  }

  // ── Camera ─────────────────────────────────────────────────────────────────
  function rig(o,dt){
    if(!current||o.mode!=='3d')return null;
    const {balls,aim,view,replay,topView,placing,canShoot,seat}=o;
    const narrow=window.innerWidth<window.innerHeight;
    const cueBall=balls[0]??[W/2,H/2];
    let pos,target,up=[0,1,0],fov=narrow?62:50,rate=4.5;
    const center=[current.table.x,current.table.z];
    if(topView||placing&&view.ballInHand&&!aim.cue||placing&&view.breaking&&!canShoot){
      // Fit the whole table; under a low roof, come down and widen the lens instead.
      const aspect=window.innerWidth/window.innerHeight;
      const halfV=narrow?(W+.4)/2:(H+.4)/2*1.06,halfH=narrow?(H+.4)/2:(W+.4)/2;
      const need=Math.max(halfV,halfH/aspect)*1.04;
      let height=need/Math.tan(fov*Math.PI/360);
      const cap=scenery(current).ceiling-.14-clothY;
      if(height>cap){height=Math.max(.9,cap);fov=Math.min(100,2*Math.atan(need/height)*180/Math.PI);}
      pos=[center[0],clothY+height,center[1]+.0001];
      target=[center[0],clothY,center[1]];
      up=narrow?[1,0,0]:[0,0,-1];rate=6;
    }else if(replay&&performance.now()>=replay.start){
      // Follow the shot from high behind the stroke, then let it drift with the balls.
      if(!shotView){
        const [s,c]=sinCos(replay.last.angle);
        shotView={dir:[c,s],from:replay.last.start[0]};
      }
      const moving=balls.filter(Boolean);
      const mid=moving.reduce((a,b)=>[a[0]+b[0]/moving.length,a[1]+b[1]/moving.length],[0,0]);
      const focus=[(mid[0]*.55+W/2*.45),(mid[1]*.55+H/2*.45)];
      const [dx,dy]=shotView.dir;
      const p=world(focus[0]-dx*1.35,focus[1]-dy*1.35,clothY+1.15);pos=[p.x,p.y,p.z];
      const t=world(focus[0]+dx*.15,focus[1]+dy*.15,clothY);target=[t.x,t.y,t.z];
      pos=clear(target,pos,.8);
      rate=2.2;
    }else if(canShoot||replay){
      shotView=null;
      const angle=replay?.preroll?replay.last.angle:aim.angle;
      const [s,c]=sinCos(angle);
      const from=replay?.preroll?replay.last.start[0]:cueBall;
      const pull=aim.power/100;
      const back=(narrow?1.02:.86)+pull*.06, height=(narrow?.36:.27)-pull*.04;
      const p=world(from[0]-c*back,from[1]-s*back,ballY+height);pos=[p.x,p.y,p.z];
      const t=world(from[0]+c*.62,from[1]+s*.62,clothY);target=[t.x,t.y,t.z];
      pos=clear(target,pos,.45);
      rate=7;
    }else{
      shotView=null;
      // Waiting: an easy view of the whole table from the player's long side, or the
      // other side, or an end, whichever has a clear line (trees stand close by).
      target=[center[0],clothY,center[1]];rate=3;
      const key=`${current.table.tableId}:${seat}:${narrow}`;
      if(waitView?.key!==key){
        const side=seat===1?-1:1,across=narrow?2.3:1.75,along=W/2+(narrow?1.9:1.5);
        const options=[[0,side*across],[0,-side*across],[-along,0],[along,0]]
          .map(([dx,dz])=>[center[0]+dx,clothY+1.35,center[1]+dz]);
        const scored=options.map(at=>({at,free:room(target,at)/Math.hypot(at[0]-target[0],at[1]-target[1],at[2]-target[2])}));
        const best=scored.find(option=>option.free>.98)??scored.reduce((a,b)=>b.free>a.free?b:a);
        waitView={key,pos:clear(target,best.at,.9),choice:scored.map(option=>+option.free.toFixed(2)).join(' ')};
      }
      pos=waitView.pos;
    }
    const k=rigReady?1-Math.exp(-dt*rate):1;
    rigPos.lerp(look.set(...pos),k);rigTarget.lerp(look.set(...target),k);
    rigUp.lerp(look.set(...up),k).normalize();
    rigFov+= (fov-rigFov)*k;
    rigReady=true;
    return {position:rigPos,target:rigTarget,up:rigUp,fov:rigFov};
  }

  const raycaster=new THREE.Raycaster(),ndc=new THREE.Vector2(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),-ballY),hit=new THREE.Vector3();
  function pick(clientX,clientY){
    if(!current||!camera)return null;
    ndc.set(clientX/window.innerWidth*2-1,-(clientY/window.innerHeight)*2+1);
    raycaster.setFromCamera(ndc,camera);
    if(!raycaster.ray.intersectPlane(plane,hit))return null;
    return [hit.x-(current.table.x-W/2),hit.z-(current.table.z-H/2)];
  }

  /** Where a player stands to take the shot: behind the cue ball, just off the rail. */
  function stance(balls,angle,tableId=current?.table.tableId){
    const entry=built.find(item=>item.table.tableId===tableId);
    if(!entry||!balls?.[0])return null;
    const [s,c]=sinCos(angle);
    const [x,y]=balls[0];
    const reach=[];
    if(c>1e-6)reach.push((x+.2)/c);else if(c< -1e-6)reach.push((x-W-.2)/c);
    if(s>1e-6)reach.push((y+.2)/s);else if(s< -1e-6)reach.push((y-H-.2)/s);
    const t=Math.min(...reach)+.2;
    return {x:entry.table.x-W/2+x-c*t,z:entry.table.z-H/2+y-s*t,facing:Math.atan2(c,-s)};
  }

  return {
    attach,render,rig,pick,stance,
    setCamera(next){camera=next;},
    release(){if(current)idle(current);attach(null);},
    reset(tableId){const entry=built.find(item=>item.table.tableId===tableId);if(entry)idle(entry);},
    info:()=>{
      const near=current&&clearance.get(current);
      return {table:current?.table.tableId??null,cue:cue.visible,aids:aids.visible,
        camera:near?{ceiling:+near.ceiling.toFixed(2),triangles:near.mesh.geometry.attributes.position.count/3,wait:waitView?.choice??null}:null};
    },
  };
}
