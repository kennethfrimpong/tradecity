import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { parkGameTables, parkGamePlace } from './accra-park-layout.js';
import { chessManModels } from './chess-men.js';
import { ludoCell, ludoDuration, newTableGame, tableSnapshot, owareTiming, owareMoveDuration } from './terrace-rules.js';
import { initDame } from './park-table-rules.js';
import { dotsEdges } from './dots-rules.js';
import { diceToss } from './ludo-dice-physics.js';
import { arm } from './character-poses.js';

const colors=['#d54236','#f1b53c','#248756','#376aaa'],ivory='#fff0d0',ink='#272034';
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>t*t*(3-2*t);
const square=s=>s.charCodeAt(0)-97+8*(8-Number(s[1]));
const cell=(index,n,side)=>[(index%n-(n-1)/2)*.647/n*side,(Math.floor(index/n)-(n-1)/2)*.647/n*side];
const token=(seat,value,i)=>ludoCell(seat,value,i).map(v=>(v-7)*.043);

const pipSets=[[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];

// One instanced draw per shape across the terrace. Only rebuild when a move or visibility changes.
function pieceBatch(scene){
  const batches=new Map(),dummy=new T.Object3D(),tint=new T.Color();
  const material=new T.MeshStandardMaterial({roughness:.52});
  const man=chessManModels();
  function shape(key){
    if(key==='box')return new T.BoxGeometry();
    if(key==='seed')return new T.SphereGeometry(.5,9,7);
    if(key==='disc')return new T.CylinderGeometry(.5,.5,1,16);
    const parts=[];
    const mesh=(g,m,x,y,z)=>parts.push((g.index?g.toNonIndexed():g).translate(x,y,z));
    man({mesh,box:(x,y,z,w,h,d)=>mesh(new T.BoxGeometry(w,h,d),null,x,y,z)},key,null,0,0,0,0);
    return mergeGeometries(parts);
  }
  function add(key,color,x,y,z,w=1,h=1,d=1,rotation=0){
    let batch=batches.get(key);
    if(!batch){
      batch=new T.InstancedMesh(shape(key),material,['seed','disc','box'].includes(key)?2048:128);
      batch.count=0;batch.frustumCulled=false;batch.name='Tabletop '+key;
      batches.set(key,batch);scene.add(batch);
    }
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
    if(typeof rotation==='number')dummy.rotation.set(0,rotation,0);
    else dummy.quaternion.copy(rotation);
    dummy.updateMatrix();
    batch.setMatrixAt(batch.count,dummy.matrix);
    batch.setColorAt(batch.count++,tint.set(color));
  }
  return {add,begin(){for(const b of batches.values())b.count=0;},end(){
    for(const b of batches.values()){
      b.visible=b.count>0;
      if(b.visible)b.instanceMatrix.needsUpdate=b.instanceColor.needsUpdate=true;
    }
  }};
}

export function createTabletops(scene,player){
  const tables=parkGameTables.filter(t=>t.id!=='eight-ball');
  const chairs=tables.flatMap(t=>Array.from({length:t.seats},(_,i)=>parkGamePlace(t.tableId,i)));
  const handPoint=new T.Vector3(),tip=new T.Vector3(),direction=new T.Vector3(),turn=new T.Quaternion(),parent=new T.Quaternion();
  function tableRig(person){
    const bone=name=>person.body?.getObjectByName(name);
    const sides=['Left','Right'];
    if(!sides.every(side=>bone(side+'Hand')&&bone(side+'Arm')&&bone(side+'ForeArm')))return null;
    return {spine:bone('Spine1'),hands:sides.map(side=>({
      solve:arm(person,side,undefined,person.unit),
      wrist:bone(side+'Hand'),finger:bone(side+'HandFinger1')
    }))};
  }
  const idle={chess:tableSnapshot(newTableGame('chess',2)),ludo:newTableGame('ludo',4),
    dame:initDame('multiplayer'),oware:newTableGame('oware',2),dominoes:{chain:[[3,4],[4,1],[1,5]]},
    dots:{edges:[],owners:[]},'kite-calabash':{market:[1,10,18],top:24}};
  const batch=pieceBatch(scene),live=new Map(),arms=new WeakMap();
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let dirty=true,previous='',now=0;
  function receive({table,state,seat=state?.last?.seat,first=0}){
    if(!state){
      const entry=live.get(table);
      if(entry&&entry.state.winner!=null)entry.clearAt=entry.start+entry.duration+900;
      else dirty=live.delete(table)||dirty;
      return;
    }
    if(!idle[state.game])return;
    const old=live.get(table),last=state.last;
    // Don't replay an old throw just because someone walked up to the table.
    const fresh=last&&old?.state.revision===state.revision-1&&!reduce.matches;
    const frames=last?.launch?diceToss(last.launch.seed,last.launch.flick,true).frames:null;
    const duration=state.game==='oware'?owareMoveDuration(last):state.game==='ludo'?ludoDuration(last):Math.max(820,(last?.path?.length??0)*420);
    live.set(table,{state,seat,first,frames,prior:old?.state,start:performance.now(),duration:fresh?duration:0});
    dirty=true;
  }
  function draw(t,entry){
    const state=entry?.state??idle[t.id],last=state.last;
    const side=entry?.first===1?1:-1;
    const pit=i=>[((i<6?i:11-i)-2.5)*.15*side,(i<6?.101:-.101)*side];
    const elapsed=entry?now-entry.start:Infinity;
    const moving=entry&&elapsed<entry.duration;
    const u=moving?clamp(elapsed/entry.duration):1;
    const put=(key,col,x,y,z,...args)=>batch.add(key,col,t.x+x,y,t.z+z,...args);
    const spot=entry?.seat!=null?parkGamePlace(t.tableId,entry.seat):null;
    if(entry)entry.target=null;
    // The wrist follows the same path as the piece, easing in and out at either end.
    function reach(x,z,y=.91){
      if(moving&&spot)entry.target={spot,x:t.x+x,z:t.z+z,y,weight:Math.min(1,u*6,(1-u)*5)};
    }
    function jump(a,b,f,high=.09){
      f=clamp(f);
      const x=T.MathUtils.lerp(a[0],b[0],ease(f)),z=T.MathUtils.lerp(a[1],b[1],ease(f)),lift=Math.sin(Math.PI*f)*high;
      reach(x,z,.9+lift);
      return [x,z,lift];
    }
    if(t.id==='chess'||t.id==='dame'){
      const chess=t.id==='chess',n=chess?8:10;
      const path=moving&&last.from!=null?(chess?[square(last.from),square(last.to)]:[last.from,...last.path]):[];
      const castle=chess&&path.length&&last.san?.startsWith('O-O');
      const rook=castle?(path[1]%8===6?[path[1]+1,path[1]-1]:[path[1]-2,path[1]+1]):[];
      const piece=(p,i,route)=>{
        if(!p)return;
        let [x,z]=cell(i,n,side),lift=0;
        if(route?.length){
          const leg=clamp((u-.19)/.63)*(route.length-1),j=Math.min(route.length-2,Math.floor(leg));
          [x,z,lift]=jump(cell(route[j],n,side),cell(route[j+1],n,side),leg-j);
        }
        if(chess)put(p.type,p.color==='w'?ivory:'#283632',x,.822+lift,z,1,1,1,(p.color==='w')===(side===1)?Math.PI:0);
        else{
          put('disc',p>0?ivory:'#225442',x,.833+lift,z,.052,.023,.052);
          put('disc',Math.abs(p)===2?'#ffc653':p>0?'#e1ba8c':'#377160',x,.846+lift,z,.036,.004,.036);
        }
      };
      state.board.forEach((p,i)=>piece(p,i,i===path.at(-1)?path:i===rook[1]?rook:null));
      if(path.length)entry.prior.board.forEach((p,i)=>{
        if(i!==path[0]&&i!==rook[0]&&(i===path.at(-1)||!state.board[i])&&u<.72)piece(p,i);
      });
      if(moving&&!path.length)reach(0,0);
    }else if(t.id==='oware'){
      const timing=owareTiming;
      const seed=(i,j,y=0)=>{
        const [x,z]=pit(i),a=j*2.4+i,r=.02+.019*(j%3)/2;
        put('seed',['#efc477','#a96b39','#d09047'][j%3],x+r*Math.cos(a),.871+y+.016*Math.floor(j/6),z+r*Math.sin(a),.027,.022,.032,a);
      };
      if(!moving){state.pits.forEach((n,i)=>{for(let j=0;j<n;j++)seed(i,j);});return;}
      const counts=last.before.slice();
      counts[last.index]=0;
      const bankStart=entry.duration-last.taken.length*timing.bank;
      last.trail.forEach((i,j)=>{
        const f=(elapsed-timing.pickup-j*timing.between)/timing.fall;
        if(f>=1)counts[i]++;
        else if(f>=0)seed(i,counts[i],.135*(1-f*f));
        else if(elapsed<timing.pickup)seed(last.index,j,.12*clamp(elapsed/timing.pickup*1.5-j/last.trail.length*.5));
      });
      last.taken.forEach((i,j)=>{if(elapsed>=bankStart+j*timing.bank)counts[i]=0;});
      counts.forEach((n,i)=>{for(let j=0;j<n;j++)seed(i,j);});
      const k=Math.min(last.trail.length-1,Math.floor(Math.max(0,elapsed-timing.pickup+timing.between)/timing.between));
      const target=last.taken[Math.floor((elapsed-bankStart)/timing.bank)];
      const [x,z]=target!=null?pit(target):jump(pit(last.trail[k-1]??last.index),pit(last.trail[k]),(elapsed-timing.pickup-k*timing.between+270)/270);
      reach(x,z,.992);
    }else if(t.id==='ludo'){
      const stacks=new Map();
      state.tokens.forEach((tokens,s)=>tokens.forEach((v,i)=>{
        let [x,z]=token(s,v,i),lift=0;
        if(moving&&last.seat===s&&last.index===i){
          const step=last.from===-1?530:245;
          const dir=Math.sign(v-last.from),n=Math.min(Math.abs(v-last.from)-1,Math.floor(elapsed/step));
          const start=last.from+dir*n;
          [x,z,lift]=jump(token(s,start,i),token(s,start+dir,i),elapsed/step-n,.047);
        }
        const back=moving&&last.returns?.find(r=>r.index===i&&r.seat===s);
        if(back){
          const f=(elapsed-entry.duration+715)/560;
          [x,z,lift]=jump(token(s,back.from,i),[x,z],f,.13);
        }
        const key=x+','+z,level=stacks.get(key)??0;
        stacks.set(key,level+1);
        const y=.834+lift+level*.018;
        put('disc',colors[s],x,y,z,.036,.023,.036);
        put('seed',colors[s],x,y+.02,z,.024,.029,.024);
      }));
      if(entry?.frames){
        const f=(moving?clamp(elapsed/(last.launch.duration??1150)):1)*(entry.frames.length-1);
        const a=entry.frames[Math.floor(f)],b=entry.frames[Math.ceil(f)],fraction=f%1;
        const q=new T.Quaternion().fromArray(a,3).slerp(new T.Quaternion().fromArray(b,3),fraction);
        const [x,y,z]=a.slice(0,3).map((v,i)=>T.MathUtils.lerp(v,b[i],fraction)*.095);
        put('box',ivory,.49+z,.817+y,-x,.051,.051,.051,q.clone().premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI/2)));
        pipSets.forEach((pips,face)=>pips.forEach(i=>{
          const u=(i%3-1)*.013,v=(Math.floor(i/3)-1)*.013,h=.0256;
          const p=new T.Vector3(...[[u,h,v],[h,u,v],[u,v,h],[u,v,-h],[-h,u,v],[u,-h,v]][face]).applyQuaternion(q);
          put('seed',ink,.49+z+p.z,.817+y+p.y,-x-p.x,.007,.007,.007);
        }));
        if(u<.48)reach(.4,0,.97);
      }
    }else if(t.id==='dots'){
      state.owners.forEach((s,i)=>{if(s>=0)put('box',colors[s],(i%4-1.5)*.102,.903,(Math.floor(i/4)-1)*.103,.087,.002,.087);});
      state.edges.forEach((s,i)=>{
        if(s<0)return;
        const {x,y,horizontal:h}=dotsEdges[i],f=moving&&i===last.edge?ease(u):1;
        const dx=(x-2)*.102,dz=(y-1.5)*.103;
        put('box',colors[s],dx+(h?.051*f:0),.906,dz+(h?0:.0515*f),h?.102*f:.011,.006,h?.011:.103*f);
        if(f<1)reach(dx+(h?.102*f:0),dz+(h?0:.103*f),.94);
      });
    }else if(t.id==='dominoes'){
      state.chain.forEach(([left,right],i)=>{
        const row=Math.floor(i/9),odd=row%2;
        let x=(i%9-4)*.112*(odd?-1:1),z=(row-1)*.093,lift=0;
        if(moving&&last.tile&&i===(last.end?state.chain.length-1:0)) [x,z,lift]=jump([0,spot.z-t.z>0?.35:-.35],[x,z],u);
        put('box',ivory,x,.83+lift,z,.103,.025,.051);
        put('box',ink,x,.843+lift,z,.003,.002,.05);
        [left,right].forEach((n,k)=>pipSets[n-1]?.forEach(j=>put('disc',ink,x+(k?.026:-.026)*(odd?-1:1)+(j%3-1)*.013,.844+lift,z+(Math.floor(j/3)-1)*.013,.008,.003,.008)));
      });
    }else if(t.id==='kite-calabash'){
      const card=(id,x,z,y,back=false)=>{
        put('box',ivory,x,y,z,.121,.009,.168);
        put('box',back?'#503966':(colors[Math.floor(id/8)]??'#713989'),x,y+.005,z,.108,.002,.155);
        if(!back)for(let i=0;i<id%8+1;i++)put('disc',ivory,x+(i%2-.5)*.036,y+.007,z+(Math.floor(i/2)-1.5)*.029,.019,.003,.019);
      };
      const deal=moving&&last.card!=null;
      const source=spot?[(spot.x-t.x)*.45,(spot.z-t.z)*.45]:[0,0];
      card(deal?entry.prior.top:state.top,-.09,-.1,.902);
      card(0,.09,-.1,.916,true);
      state.market.forEach((id,i)=>{if(id!=null)card(id,(i-1)*.16,.126,.898);});
      if(deal||moving&&last.drew){
        const market=last.slot>=0;
        const [x,z,lift]=deal?jump(source,[-.09,-.1],u):jump(market?[(last.slot-1)*.16,.126]:[.09,-.1],source,u);
        card(deal?state.top:market?entry.prior.market[last.slot]:0,x,z,.925+lift,!deal&&!market);
      }
    }
  }
  return {receive,reset(){live.clear();dirty=true;},
    tick(){
      now=performance.now();
      for(const [table,e] of live)if(now>=e.clearAt){live.delete(table);dirty=true;}
      const visible=tables.filter(t=>(t.x-player.x)**2+(t.z-player.z)**2<144);
      const key=visible.map(t=>t.tableId).join();
      if(!dirty&&key===previous)return;
      previous=key;dirty=false;batch.begin();
      for(const table of visible){
        const entry=live.get(table.tableId);
        draw(table,entry);
        if(entry&&now-entry.start<entry.duration)dirty=true;
      }
      batch.end();
    },
    pose(person,gesture=0){
      const p=person.group.position;
      const seat=chairs.find(s=>Math.abs(p.y-s.y)<.25&&(p.x-s.x)**2+(p.z-s.z)**2<.09);
      if(!seat)return;
      if(!arms.has(person))arms.set(person,tableRig(person));
      const rig=arms.get(person);
      if(!rig)return;
      const entry=live.get(seat.tableId);
      const reach=entry?.target?.spot.index===seat.index&&now-entry.start<entry.duration?entry.target:null;
      const dx=Math.sin(seat.facing),dz=-Math.cos(seat.facing);
      if(rig.spine&&reach)rig.spine.rotation.x+=.24*reach.weight;
      // Chair poses normally rest on knees. Give both wrists a tabletop rest,
      // including between turns, and ease the playing hand out toward the piece.
      for(let i=0;i<2;i++){
        const {solve,wrist,finger}=rig.hands[i];
        const side=(i?1:-1)*.206,forward=seat.index<2?.335:.415;
        handPoint.set(seat.x+dx*forward-dz*side,(finger?.89:.947)+(i?gesture:0),
          seat.z+dz*forward+dx*side);
        if(i&&reach){
          const w=ease(reach.weight);
          handPoint.x+=(reach.x-handPoint.x)*w;
          handPoint.z+=(reach.z-handPoint.z)*w;
          handPoint.y+=(Math.max(.951,reach.y)-handPoint.y)*w;
        }
        solve(handPoint);
        // Level the fingers independently of forearm angle for shorter rigs.
        if(!finger)continue;
        wrist.getWorldPosition(handPoint);
        finger.getWorldPosition(tip).sub(handPoint).normalize();
        direction.set(dx+dz*side,-.1,dz-dx*side).normalize();
        turn.setFromUnitVectors(tip,direction);
        wrist.parent.getWorldQuaternion(parent);
        wrist.quaternion.premultiply(turn.multiply(parent).premultiply(parent.invert()));
      }
    },
    info:()=>[...live].map(([table,e])=>({table,revision:e.state.revision,seat:e.seat,moving:now-e.start<e.duration}))
  };
}
