import {pulse} from './game-touch.js';
import { h } from './business/kit.js';
import { owareTiming as timing, owareMoveDuration } from './terrace-rules.js';

function seed(i,pit){
  const angle=i*2.39996+pit*.91,r=Math.min(.70,.25*Math.sqrt(i));
  const x=Math.cos(angle)*r,y=Math.sin(angle)*r;
  const el=h('i',{'aria-hidden':'true'});
  return {el,x,y,z:0,vx:0,vy:0,vz:0,orientation:(i*37+pit*11)%180};
}
function paint(s){
  s.el.style.left=(50+43*s.x)+'%';s.el.style.top=(50+43*s.y-36*s.z)+'%';
  s.el.style.transform='translate(-50%,-50%) rotate('+s.orientation+'deg)';
  s.el.style.zIndex=String(Math.round((s.y+1)*10+s.z*20));
}
// Planar impulses within a cupped bowl, with a separate vertical bounce for a dropped seed.
export function settleOware(seeds,dt,impact){
  for(const s of seeds){
    s.vz-=15*dt;s.z+=s.vz*dt;
    if(s.z<0){
      if(s.vz<-.48)impact?.('wood',Math.min(1,-s.vz/4));
      s.z=0;s.vz=s.vz<-.48?-s.vz*.24:0;
    }
    s.vx=(s.vx-s.x*1.1*dt)*Math.exp(-5*dt);s.vy=(s.vy-s.y*1.1*dt)*Math.exp(-5*dt);
    s.x+=s.vx*dt;s.y+=s.vy*dt;
    const distance=Math.hypot(s.x,s.y);
    if(distance>.85){
      const nx=s.x/distance,ny=s.y/distance,normal=s.vx*nx+s.vy*ny;
      s.x=nx*.85;s.y=ny*.85;
      if(normal>0){s.vx-=nx*normal*1.35;s.vy-=ny*normal*1.35;}
    }
  }
  // Crowded pits form a pile. Reduce horizontal clearance as upper layers fill.
  const spacing=Math.min(.39,1.5/Math.sqrt(seeds.length));
  for(let i=0;i<seeds.length;i++)for(let j=i+1;j<seeds.length;j++){
    const a=seeds[i],b=seeds[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
    if(d>=spacing||Math.abs(a.z-b.z)>.19)continue;
    const nx=d?dx/d:1,ny=d?dy/d:0,push=(spacing-d)*.5;
    a.x-=nx*push;a.y-=ny*push;b.x+=nx*push;b.y+=ny*push;
    const closing=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
    if(closing>0){const impulse=closing*.65;a.vx-=nx*impulse;a.vy-=ny*impulse;b.vx+=nx*impulse;b.vy+=ny*impulse;}
    if(Math.abs(a.vz-b.vz)>1.1){
      const falling=a.z>b.z?a:b,other=falling===a?b:a;
      if(falling.vz<0){
        impact?.('seed',Math.min(1,-falling.vz/3));
        other.vx+=(falling===a?1:-1)*nx*.72;other.vy+=(falling===a?1:-1)*ny*.72;
        falling.vz*=-.20;
      }
    }
  }
}
export function owareBoard(round,seat,playing,move,animate,sound,started=performance.now()){
  const last=round.last,duration=owareMoveDuration(last),upper=1-seat;
  const replay=animate&&last?.before&&performance.now()-started<duration&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const counts=replay?[...last.before]:[...round.pits],score=replay?[...last.bankBefore]:[...round.score];
  const pits=[],stores=[];
  function pit(index){
    const layer=h('span.oware-seeds',{'aria-hidden':'true'}),label=h('b',String(counts[index]));
    const enabled=playing&&round.turn===seat&&round.legal.includes(index);
    const button=h('button.oware-pit',{type:'button',disabled:!enabled||replay,
      dataset:{move:'pit'+index,source:index===last?.index},onclick:()=>move('pit',index)},layer,label);
    const seeds=Array.from({length:counts[index]},(_,i)=>seed(i,index));
    seeds.forEach(s=>{paint(s);layer.append(s.el);});
    pits[index]={button,layer,seeds,label,enabled};
    button.setAttribute('aria-label',`Pit ${index%6+1}, ${seeds.length} seeds`);
    return button;
  }
  function row(owner,reverse){return h('div.oware-row',Array.from({length:6},(_,i)=>pit(owner*6+(reverse?5-i:i))));}
  function store(owner){return stores[owner]=h('div.oware-store',{'aria-label':owner===seat?'Your bank':'Opponent bank'},String(score[owner]));}
  const board=h('div.oware-board',{'aria-label':'Oware board'},store(upper),h('div.oware-pits',row(upper,seat===0),row(seat,seat!==0)),store(seat));
  if(!replay)return board;
  const t=timing,events=[],active=new Set();
  const update=i=>{const p=pits[i];p.label.textContent=p.seeds.length;p.button.setAttribute('aria-label',`Pit ${i%6+1}, ${p.seeds.length} seeds`);};
  function lift(i,bank){
    const p=pits[i],seeds=p.seeds.splice(0);update(i);
    const destination=bank?stores[last.seat].getBoundingClientRect():null;
    for(const [n,s] of seeds.entries()){
      const rect=s.el.getBoundingClientRect(),dx=bank?destination.x+destination.width/2-rect.x:-s.x*rect.width,
        dy=bank?destination.y+destination.height/2-rect.y:-rect.height*1.35;
      const ghost=s.el.cloneNode();ghost.className='oware-carried';
      Object.assign(ghost.style,{left:rect.x+'px',top:rect.y+'px',width:rect.width+'px',height:rect.height+'px',transform:'none'});
      board.append(ghost);s.el.remove();
      const flight=ghost.animate([{transform:'translate(0,0)'},{transform:`translate(${dx*.49}px,${dy*.48-rect.height}px)`},
        {transform:`translate(${dx}px,${dy}px) scale(.72)`,opacity:bank?1:0}],{duration:bank?285:240,delay:Math.min(n,8)*6,fill:'both'});
      flight.onfinish=()=>ghost.remove();
    }
    return seeds.length;
  }
  events.push([0,()=>{lift(last.index,false);sound?.('pickup',.55);}]);
  for(const [n,i] of last.trail.entries())events.push([t.pickup+n*t.between,()=>{
    const p=pits[i],s=seed(p.seeds.length,i);
    // Aim into the existing pile; the first seed in an empty pit strikes wood.
    s.x=p.seeds.length?p.seeds[0].x+.17:.12;s.y=p.seeds.length?p.seeds[0].y+.04:-.10;
    s.z=.66;s.vx=n%2?.37:-.32;s.vy=.16;s.vz=-1.6;
    p.seeds.push(s);p.layer.append(s.el);active.add(i);update(i);
  }]);
  last.taken.forEach((i,n)=>{
    const when=duration-(last.taken.length-n)*t.bank;
    let count=0;
    events.push([when,()=>{count=lift(i,true);
        const pit=pits[i].button;
        pit.dataset.bank='+'+count;
        pit.animate([{boxShadow:'inset 0 0 0 3px #ffd083'},{boxShadow:'inset 0 0 0 1px transparent'}],{duration:360});
        sound?.('pickup',.45);}],
      [when+335,()=>{score[last.seat]+=count;stores[last.seat].textContent=score[last.seat];const step=n+1;
        const finish=step===last.taken.length&&step>1;
        if(nowFresh(when+335)){
          sound?.('bank',.72,{step,finish,pan:(i%6-2.5)*.12*(i<6?1:-1)*(seat===0?1:-1)});
          if(last.seat===seat&&!board.closest('#table-watch-dialog'))pulse(finish?'score':'step');
        }}]);
  });
  const nowFresh=at=>!document.hidden&&performance.now()-started-at<160;
  let cursor=0,then=started,lastSound=-Infinity;
  function frame(now){
    if(!board.isConnected||board.closest('dialog:not([open])'))return;
    while(cursor<events.length&&now-started>=events[cursor][0])events[cursor++][1]();
    const delta=Math.min(.05,Math.max(0,(now-then)/1000));then=now;
    for(const i of active){
      const {seeds}=pits[i];
      for(let step=0;step<3;step++)settleOware(seeds,delta/3,(kind,strength)=>{
        if(now-lastSound>30){lastSound=now;sound?.(kind,strength);}
      });
      seeds.forEach(paint);
    }
    if(now-started<duration){requestAnimationFrame(frame);return;}
    pits.forEach((p,i)=>{
      p.button.disabled=!p.enabled;
      if(round.pits[i]===0)p.layer.replaceChildren();
      p.label.textContent=round.pits[i];p.button.setAttribute('aria-label',`Pit ${i%6+1}, ${round.pits[i]} seeds`);
    });
    stores.forEach((s,i)=>s.textContent=round.score[i]);
  }
  requestAnimationFrame(frame);
  return board;
}
