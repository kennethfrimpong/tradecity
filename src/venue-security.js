import {terraceShops} from './terrace-shops.js';
import {pullAt,angle,smooth,beats,pickupRoute,pickupPose} from './escort-motion.js';
import {resist,grasp,landingBurst} from './escort-performance.js';
import {Vector3} from 'three';
import {parkGameTables,mazeStart,gamesTerrace} from './accra-park-layout.js';
import {events} from './recreation-layout.js';
import {stations,deck} from './arena-stations.js';
import {outdoorGames} from './game-directory.js';
import {casting,guards} from './venue-cast.js';
import {venueRoute,exitPose} from './escort-path.js';
import {commentaryLanguage,commentaryMode} from './commentary.js';
import {winnerView} from './venue-show.js';
import {line} from './voice-lines.js';

const sites=[
  ...parkGameTables,
  ...stations.map(s=>({...s,y:deck,id:s.kind})),
  ...outdoorGames.map(s=>({...s,id:s.kind})),
  ...Object.entries(events).map(([id,{point:[x,z]}])=>({id,x,z})),
  {id:'hide_and_seek',x:92,z:218},{id:'hedge_maze',x:mazeStart[0],z:mazeStart[1]}
];
const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z,a.y-(b.y??0));
const focus=new Vector3(),eye=new Vector3();
const floor=(physics,point)=>physics.followerSpawn(point,.32,2.09);
const preventCancel=event=>event.preventDefault();

// There is one pair of regulars near the camera. Only a nearby departure
// loads additional actors, even in a large public room.
export function venueSecurity({scene,physics,player,avatar,capsule,social,blocked,chair,unseat,feedback}){
  const parties=new Map();
  let active,watching,scan=0,post,regulars=[],nextReact=0;
  function dismiss(pair){
    for(const slot of pair){slot.gone=true;slot.actor?.dispose();}
  }
  function recruit(index,side){
    const slot={index};
    slot.ready=import('./terrace-film.js').then(({security})=>security(scene,side,index)).then(actor=>{
      if(slot.gone){actor.dispose();return;}
      actor.group.visible=false;slot.actor=actor;
    }).catch(()=>{slot.failed=true;});
    return slot;
  }
  function patrol(dt){
    scan-=dt;
    if(scan<=0){
      scan=.55;
      const near=sites.filter(s=>Math.abs(player.y-(s.y??0))<1&&distance(player,s)<15);
      const nearest=near.sort((a,b)=>distance(player,a)-distance(player,b))[0];
      if(!post||!nearest||distance(post,nearest)>5){
        dismiss(regulars.map(s=>s.entry));regulars=[];post=nearest;
        if(post)for(const side of [0,1]){
          for(const angle of [0,.65,-.65,1.4,-1.4]){
            const a=side*Math.PI+angle;
            const spot=floor(physics,{x:post.x+Math.cos(a)*2.42,y:post.y??0,z:post.z+Math.sin(a)*2.42});
            if(!spot||distance(player,spot)<1.1)continue;
            const index=(sites.indexOf(post)*3+side+1)%guards.length;
            regulars.push({entry:recruit(index,side),at:spot});break;
          }
        }
      }
    }
    for(const slot of regulars){
      const a=slot.entry.actor;
      if(!a)continue;
      const p=slot.at;
      a.group.position.copy(p);a.group.visible=!parties.size&&distance(p,player)>.67;
      if(!a.group.visible)continue;
      const target=distance(p,player)<4?player:post;
      const turn=Math.atan2(p.x-target.x,p.z-target.z)-a.group.rotation.y;
      a.group.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*5);
      a.animate(dt,0,.22*Math.sin(performance.now()/1120+slot.entry.index));
    }
  }
  function react(game,tone){
    if(!regulars.length||performance.now()<nextReact||post?.id!==game)return;
    nextReact=performance.now()+2200;
    for(const {entry} of regulars)entry.actor?.playEmote?.(tone==='loss'&&commentaryMode()==='banter'?'laugh':tone==='win'?'clap':'thumbs');
  }
  function prepare(game,plan){
    const cast=casting(game,plan.guard,plan.level,commentaryLanguage(),plan.multiple);
    const pair=[recruit(cast.lead,0),recruit(cast.partner,1)];
    return {game,plan,cast,pair,played:new Set(),t:0};
  }
  function end(id){
    const party=parties.get(id);
    if(!party)return;
    parties.delete(id);
    clearTimeout(party.loading);
    party.burst?.dispose();
    dismiss(party.pair);
    if(party===active||party===watching){
      party.dialog?.classList.remove('venue-observing');
      party.dialog?.removeEventListener('cancel',preventCancel);
      party.score?.remove();
      document.body.classList.remove('escort-in-progress');
      party.caption?.remove();
      if(party===watching){watching=null;return;}
      active=null;
      player.vx=player.vz=0;
      if(!chair()){player.pose=0;player.jumpVelocity=0;}
      capsule.place(player.x,player.y,player.z);
    }
  }
  function reset(){
    for(const id of parties.keys())end(id);
  }
  function show(party,dialog){
    document.body.classList.add('escort-in-progress');
    if(!dialog)return;
    party.dialog=dialog;
    dialog.addEventListener('cancel',preventCancel);
    if(party===active){
      const heading=document.createElement('div');
      heading.className='venue-outcome';
      heading.textContent='Defeat';
      const stats=party.stats.slice(0,4).map(([value,label])=>[label,...[value].flat()].map(v=>v?.textContent??v).join(' ').trim());
      if(stats.length){
        const detail=document.createElement('span');
        detail.textContent=stats.join('  ·  ');
        heading.append(detail);
      }
      party.score=heading;
      dialog.append(heading);
    }
    party.caption=document.createElement('div');
    party.caption.className='venue-caption';
    party.caption.textContent=party.cast.name+' · '+line(party.cast.line);
    dialog.classList.add('venue-observing');
    dialog.append(party.caption);
    party.caption.hidden=true;
  }
  function escort(game,plan,stats=[]){
    if(active||watching||blocked())return;
    const party=prepare(game,plan);
    party.stats=stats;
    active=party;
    parties.set('me',party);
    // Results are constructed before the game inserts them. Keep the camera
    // in this scene, even on a cold cache or with commentary disabled.
    queueMicrotask(()=>{
      if(active!==party)return;
      show(party,document.querySelector(':is(#park-event-dialog,#terrace-dialog,#seek-dialog,#park-maze-dialog)[open]'));
    });
    // A stalled network request must never lock the player in a modal.
    party.loading=setTimeout(()=>{if(active===party)end('me');},15000);
    Promise.all(party.pair.map(slot=>slot.ready)).then(()=>{
      clearTimeout(party.loading);
      if(active!==party)return;
      if(party.pair.some(slot=>!slot.actor))end('me');
      else party.ready=true;
    });
  }

  function planPickup(a){
    const seat=chair();
    const table=parkGameTables.find(s=>s.tableId===seat?.spot.tableId);
    const {x,y,z,facing}=player;
    const origin={x,y,z,facing,seated:!!seat};
    // Pull towards the aisle behind this seat. If it is blocked, use the
    // approach the player walked in on. Do not move them through a table.
    const exits=[];
    if(seat){
      const dx=Math.sin(facing),dz=-Math.cos(facing);
      for(const [d,s] of [[.82,0],[.72,.38],[.72,-.38]]){
        const at={x:x-dx*d-dz*s,y,z:z-dz*d+dx*s};
        const clear=floor(physics,at);
        if(clear&&Math.abs(clear.y-y)<.15)exits.push(clear);
      }
      const [ex,ey,ez]=seat.exit;
      exits.push({x:ex,y:ey,z:ez});
    }else exits.push(origin);
    for(const exit of exits){
      const path=venueRoute(physics,{...exit,facing},a.plan.level,table,gamesTerrace);
      if(!path)continue;
      a.pickup=pickupRoute(origin,exit,path);
      a.arrival=a.pickup.arrival;
      a.path=path;
      a.origin=origin;
      a.shot=shot(path);
      a.close=chairShot(origin,a.plan.multiple);
      a.t=-Math.min(3,a.plan.slot??0)*1.32;
      social()?.sendActivity?.({t:'chair-escort',game:a.game,yaw:path.yaw,walk:path.walk,width:path.width,
        start:[path.start.x,path.start.y,path.start.z],arrival:a.arrival,length:path.length});
      return true;
    }
    return false;
  }
  function returnView({end,yaw}){
    for(const offset of [0,.55,-.55,1.04,-1.04,1.42,-1.42,1.8,-1.8,2.2,-2.2]){
      const turn=yaw+Math.PI+offset,dx=Math.sin(turn),dz=-Math.cos(turn);
      const front={x:end.x+dx*1.2,y:end.y,z:end.z+dz*1.2};
      const rear={x:end.x-dx*4.25,y:end.y,z:end.z-dz*4.25};
      // Open counters have walkable floor underneath their canopies.
      // Check the overhead boom as well as the body capsule.
      if(end.y<1&&terraceShops.some(shop=>{
        const along=Math.max(0,Math.min(4.25,(end.x-shop.x)*dx+(end.z-shop.z)*dz));
        return Math.hypot(shop.x-end.x+along*dx,shop.z-end.z+along*dz)<2.25;
      }))continue;
      if(physics.clearFollowerPath(end,front,.26,1.74)&&physics.clearFollowerPath(end,rear,.34,2.22))return turn;
    }
    return yaw+Math.PI/2;
  }
  function step(dt){
    if(!active)return null;
    const a=active;
    if(!a.ready)return 0;
    if(!a.path&&!planPickup(a)){
      end('me');
      return null;
    }
    a.t+=dt;
    if(a.t<pullAt)return 0;
    if(!a.freed){a.freed=true;unseat();}
    if(a.t<a.arrival){
      const pose=pickupPose(a.pickup,a.path,a.t);
      const d=Math.hypot(pose.x-player.x,pose.z-player.z);
      Object.assign(player,pose);
      return d;
    }
    const {done,gait,...pose}=exitPose(a.path,a.t-a.arrival);
    if(a.t<a.arrival+.69){
      const last=pickupPose(a.pickup,a.path,a.arrival);
      pose.facing=angle(last.facing,pose.facing,smooth(a.arrival,a.arrival+.69,a.t));
    }
    // Turn back along the collision-tested flight path while getting up.
    // This gives the player a clear first step, even on a short landing.
    const recovery=a.t-a.arrival-(2.4+.72+.115*a.plan.level);
    if(recovery>.78){
      pose.facing=a.path.yaw+Math.PI*smooth(.78,1.5,recovery);
      // A stall behind the landing can swallow the walking camera. Pick
      // a clear sightline and first walking step once, on recovery.
      a.returnYaw??=returnView(a.path);
      player.yaw=a.returnYaw;
    }
    Object.assign(player,pose);
    if(done){
      end('me');
      if(a.dialog?.open){
        // Auto-close isn't a voluntary break. Never interrupt the first
        // step out of the landing with an offer or an interstitial.
        const panel=a.dialog;
        panel.dataset.escortLanded='true';
        panel.addEventListener('close',()=>{delete panel.dataset.escortLanded;},{once:true});
        panel.dispatchEvent(new Event('venue-landed'));
        a.dialog.close();
      }
      return 0;
    }
    return gait*dt;
  }
  function witness(m){
    if(parties.has(m.id)||parties.size>=4)return;
    const [x,y,z]=m.origin;
    if(distance(player,{x,y,z})>32)return;
    const party=prepare(m.game,m);
    const [sx,sy,sz]=m.start??m.origin;
    party.path={start:{x:sx,y:sy,z:sz},yaw:m.yaw,walk:m.walk,width:m.width??.67,
      length:m.length??2.8+1.4*m.level,dx:Math.sin(m.yaw),dz:-Math.cos(m.yaw)};
    party.origin={x,y,z,facing:m.facing??m.yaw,seated:m.seated};
    party.arrival=m.arrival??pullAt;
    party.t=-.12-Math.min(3,m.slot??0)*1.32;
    const panel=winnerView(m);
    if(panel&&!active&&!watching&&!blocked()){
      party.shot=shot(party.path);party.close=chairShot(party.origin,m.multiple);
      show(party,panel);
      watching=party;
    }
    parties.set(m.id,party);
  }
  function effects(a,b,subject){
    const local=a===active||a===watching;
    const near=local||distance(player,subject.group.position)<9;
    const cue=(key,ready,options)=>{
      if(!ready||a.played.has(key))return;
      a.played.add(key);
      if(near)feedback(key,options);
    };
    cue('escort-boots',a.t>=0);
    cue('terrace-line',local&&a.t>.32&&commentaryMode()==='banter',{key:a.cast.line});
    cue('escort-grip',a.t>.87);
    cue('escort-tug',a.t>1.25);
    cue('escort-chair',a.origin.seated&&a.t>1.56);
    cue('escort-scuff',b.elapsed>.93);
    cue('escort-heave',b.thrown>-.29);
    cue('escort-throw',b.thrown>0);
    cue('escort-land',b.landed>=0);
    cue('escort-crowd',b.landed>.13);
    if(b.landed>=0&&b.landed<.1&&!a.burst&&!reduced())
      a.burst=landingBurst(scene,subject.group.position,a.plan.level);
    if(a.burst&&!a.burst.update(b.landed))a.burst=null;
  }
  function tick(dt,hunting){
    if(hunting){reset();for(const slot of regulars)if(slot.entry.actor)slot.entry.actor.group.visible=false;return;}
    patrol(dt);
    for(const [id,a] of parties){
      const subject=a===active?avatar():social()?.sportAvatar?.(id);
      if(a!==active){
        a.t+=dt;
        if(a.t>a.arrival+4.72+.115*a.plan.level||a.t>.5&&!subject?.group.visible){end(id);continue;}
      }
      // A late ranking response can re-render the underlying dialog.
      if(a.dialog?.open){
        if(!a.caption.isConnected)a.dialog.append(a.caption);
        if(a.score&&!a.score.isConnected)a.dialog.append(a.score);
      }
      if(!a.origin||!subject)continue;
      const t=a.t,path=a.path;
      const b=beats(t,a.arrival,a.plan.level,a.plan.guard);
      if(a.caption)a.caption.hidden=commentaryMode()!=='banter'||t<.25||b.thrown>-.28;
      if(t<0)continue;
      effects(a,b,subject);
      resist(subject,t,b,a.plan.guard);
      // Use the actual moving upper arms as contacts. The guards follow the
      // snapshots on other devices, including a player's turn out of the chair.
      const pos=subject.group.position;
      const yaw=angle(-subject.group.rotation.y,path.yaw,smooth(-.46,.02,b.thrown));
      const dx=Math.sin(yaw),dz=-Math.cos(yaw);
      const stop=smooth(-.07,.04,b.thrown);
      const reach=path.walk+.19*smooth(-.1,.29,b.thrown);
      const cx=pos.x*(1-stop)+(path.start.x+reach*dx)*stop;
      const cz=pos.z*(1-stop)+(path.start.z+reach*dz)*stop;
      for(const [i,slot] of a.pair.entries()){
        const p=slot.actor;
        if(!p)continue;
        const side=i?1:-1;
        const approach=smooth(i*.11,.91+i*.09,t);
        if(!slot.from){
          for(const [width,back] of [[1.14,1.14],[1.39,.68],[.74,1.04],[.66,.55]]){
            const at=floor(physics,{x:cx-side*dz*width-dx*back,y:a.origin.y,z:cz+side*dx*width-dz*back});
            if(at&&physics.clearFollowerPath(at,{x:cx-side*dz*.6,z:cz+side*dx*.6},.22,1.98)){slot.from=at;break;}
          }
          slot.from??={x:cx-side*dz*.7-dx*.48,z:cz+side*dx*.7-dz*.48};
        }
        const width=.576+(path.width-.576)*smooth(-.35,.47,b.elapsed)+.09*stop;
        const back=.13+.16*(1-smooth(1.42,2.1,t))+.05*side+.07*b.brace-.07*b.launch;
        const x=slot.from.x*(1-approach)+(cx-side*dz*width-dx*back)*approach;
        const z=slot.from.z*(1-approach)+(cz+side*dx*width-dz*back)*approach;
        const gait=p.group.visible?Math.min(3.4,Math.hypot(x-p.group.position.x,z-p.group.position.z)/Math.max(dt,.005)):0;
        p.group.visible=true;
        p.group.position.set(x,a.origin.y+(path.start.y-a.origin.y)*smooth(1.48,2.3,t),z);
        const turn=.39+.32*(1-smooth(1.4,2.05,t))+.12*b.brace-.24*b.launch;
        p.group.rotation.y=-yaw+side*turn;
        if(b.landed>-.08+i*.23&&!slot.cheer){slot.cheer=true;p.playEmote?.(i?'wave':'laugh');}
        p.animate(Math.min(dt,.08),gait,side*-.18,0,.09*(1-smooth(1.6,2.3,t)));
        if(b.thrown<.72)grasp(p,subject,i,t,b,a.origin.seated);
      }
    }
  }
  function chairShot({x,y,z,facing},multiple){
    const scale=Math.min(1.65,Math.max(1,innerHeight/innerWidth*.93));
    // In a group, stay above the other seated heads. Keep a clear view
    // of both faces as the pair at the next chair comes into frame.
    const angles=multiple?[.45,-.45,.77,-.77,0]:[.8,-.8,.48,-.48,1.27,-1.27];
    for(const up of multiple?[2.15,2.65,3.1]:[1.19,1.78,2.6])for(const side of angles){
      const dx=Math.sin(facing+side)*2.85*scale,dz=-Math.cos(facing+side)*2.85*scale;
      if([.75,1.51].every(h=>physics.clearSight({x,y:y+h,z},{x:x+dx,y:y+up+1,z:z+dz})))return {x:dx,y:up,z:dz};
    }
    return {x:1.7,y:2.7,z:1.5};
  }
  // Plant the camera at the release point and pan with the flight. Tracking
  // the full distance laterally sweeps poles and signs across the landing.
  function shot({dx,dz,start,length,walk}){
    const scale=Math.max(1,Math.min(1.5,.78*innerHeight/innerWidth));
    const radius=3.42*scale;
    for(const rise of [1.53,2.2,3.3])for(const angle of [-1.7,1.7,-1.32,1.32,-2.12,2.12]){
      const x=start.x+dx*walk+(dx*Math.cos(angle)-dz*Math.sin(angle))*radius;
      const z=start.z+dz*walk+(dz*Math.cos(angle)+dx*Math.sin(angle))*radius;
      const to={x,y:start.y+rise+1,z};
      if([0,.25,.5,.75,1].every(f=>{
        const cx=start.x+f*length*dx,cz=start.z+f*length*dz;
        return [0,-.65,.65].every(s=>[.83,1.8].every(h=>physics.clearSight({x:cx-dz*s,y:start.y+h,z:cz+dx*s},to)));
      }))return {fixed:true,...to};
    }
    return {x:-dz*2.7,y:3.3,z:dx*2.7};
  }
  function camera(view){
    const a=active??watching;
    if(!a?.path)return;
    const subject=watching?social()?.sportAvatar?.(watching.plan.id)?.group.position??a.origin:player;
    const {dx,dz,start,length}=a.path;
    const b=beats(a.t,a.arrival,a.plan.level,a.plan.guard);
    const impact=reduced()?0:b.hit*.085*Math.sin(48*b.landed);
    const lag=Math.min(.68,length*.13)*smooth(.01,.85,b.thrown)*(1-smooth(.35,1.4,b.landed));
    const pickup=a.t<2.09,transit=!pickup&&b.elapsed<-.22;
    const offset=pickup?a.close:transit?{x:dx*1.85-dz*1.4,z:dz*1.85+dx*1.4,y:2.68}:a.shot;
    const push=pickup?1-.075*smooth(.25,1.55,a.t):1-.04*b.brace+.13*b.air;
    focus.set(subject.x-dx*lag,subject.y*.54+start.y*.46+1-.35*b.drop+impact,subject.z-dz*lag);
    if(offset.fixed)eye.copy(offset);
    else eye.set(focus.x+offset.x*push,focus.y+offset.y*push-.28*b.air,focus.z+offset.z*push);
    if(!a.eye||a.pickupShot!==pickup||a.inTransit!==transit){
      a.eye=eye.clone();a.focus=focus.clone();a.pickupShot=pickup;a.inTransit=transit;
    }
    const dt=Math.max(0,a.t-(a.prev??a.t));a.prev=a.t;
    a.eye.lerp(eye,1-Math.exp(-dt*9));
    a.focus.lerp(focus,1-Math.exp(-dt*20));
    view.position.copy(a.eye);view.position.y+=impact;
    view.up.set(0,1,0);view.lookAt(a.focus);
  }
  return {step,escort,witness,react,reset,tick,camera,active:()=>!!active,framing:()=>!!active||!!watching};
}
