// Parkside Billiards: the playing screen for 8-ball. One controller owns the stroke
// (aim, power, spin, cue ball placement, called pocket), replays every shot from the
// shared physics, and drives either the top-down table (2D) or the table in the
// park (3D, see park-pool-3d.js). The rules and the server never see which view
// a player chose.
import { simulatePool,sinCos } from './park-ball-physics.js';
import { poolTable,poolSurface,poolSpeed,ballGroup,groupName,cuePlace,finishGroup,headString,footSpot,poolSimTime } from './park-pool-rules.js';
import { h } from './business/kit.js';
import './park-pool.css';

const {width:W,height:H,radius:R}=poolSurface;
export const poolColors=['#FBF6EA','#FFC83D','#3346C9','#E5304A','#6B4FD0','#FF7F24','#159A5C','#8A1F3E','#14112B'];
export const ballColor=id=>poolColors[id===0?0:id===8?8:((id-1)%8)+1];
export const poolCloth='#16756F', poolClothDeep='#0F5753', poolWood='#4A2A1E';
const pocketNames=['top left','top middle','top right','bottom left','bottom middle','bottom right'];
const VIEW_KEY='tc-pool-view';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=a=>((a+180)%360+360)%360-180;

// ── Quaternions for rolling balls (x, y, z, w) ────────────────────────────────
function spinQuat(q,wx,wy,wz,dt){
  const speed=Math.hypot(wx,wy,wz);
  if(speed<1e-6)return q;
  const half=speed*dt/2,s=Math.sin(half)/speed;
  const ax=wx*s,ay=wy*s,az=wz*s,aw=Math.cos(half);
  const [x,y,z,w]=q;
  const out=[aw*x+ax*w+ay*z-az*y, aw*y-ax*z+ay*w+az*x, aw*z+ax*y-ay*x+az*w, aw*w-ax*x-ay*y-az*z];
  const l=Math.hypot(...out);
  return out.map(v=>v/l);
}
function rotate([x,y,z,w],[vx,vy,vz],inverse=false){
  if(inverse){x=-x;y=-y;z=-z;}
  const tx=2*(y*vz-z*vy),ty=2*(z*vx-x*vz),tz=2*(x*vy-y*vx);
  return [vx+w*tx+y*tz-z*ty, vy+w*ty+z*tx-x*tz, vz+w*tz+x*ty-y*tx];
}
// A fresh rack shows its numbers to the sky, each turned a little differently.
const restQuat=id=>{const a=(id*1.37)%(2*Math.PI);return [0,0,Math.sin(a/2),Math.cos(a/2)];};

/** Where the aim line meets the first ball or cushion, with the ghost ball and both departure lines. */
export function predictAim(balls,from,angle){
  const [s,c]=sinCos(angle);
  let best=Infinity,hit=-1;
  for(let id=1;id<balls.length;id++){
    const ball=balls[id];
    if(!ball)continue;
    const px=ball[0]-from[0],py=ball[1]-from[1];
    const along=px*c+py*s;
    if(along<=0)continue;
    const off=px*px+py*py-along*along;
    if(off>=4*R*R)continue;
    const t=along-Math.sqrt(4*R*R-off);
    if(t<best){best=t;hit=id;}
  }
  // Otherwise run to the cushion rectangle the ball centre can reach.
  let rail=Infinity;
  for(const [d,lo,hi] of [[c,R,W-R],[s,R,H-R]]){
    const p=d===c?from[0]:from[1];
    if(d>1e-9)rail=Math.min(rail,(hi-p)/d);else if(d< -1e-9)rail=Math.min(rail,(lo-p)/d);
  }
  if(hit<0||best>rail){
    const end=[from[0]+c*rail,from[1]+s*rail];
    return {hit:-1,end,ghost:end,dir:[c,s]};
  }
  const ghost=[from[0]+c*best,from[1]+s*best], ball=balls[hit];
  const nx=(ball[0]-ghost[0])/(2*R),ny=(ball[1]-ghost[1])/(2*R);
  const cut=c*nx+s*ny;
  let tx=c-cut*nx,ty=s-cut*ny;const tl=Math.hypot(tx,ty)||1;tx/=tl;ty/=tl;
  return {hit,end:ghost,ghost,dir:[c,s],object:[nx,ny],objectReach:.18+.55*cut,cue:[tx,ty],cueReach:.05+.32*Math.sqrt(Math.max(0,1-cut*cut))};
}
function predictPocket(balls,aim){
  if(aim.hit<0)return null;
  const ball=balls[aim.hit];
  let best=null,score=-Infinity;
  for(const [index,pocket] of poolTable.pockets.entries()){
    const dx=pocket.aim[0]-ball[0],dy=pocket.aim[1]-ball[1],l=Math.hypot(dx,dy);
    const dot=(dx*aim.object[0]+dy*aim.object[1])/l;
    if(dot>score){score=dot;best=index;}
  }
  return score>.94?best:null;
}

export function createPoolPlay({audio,scene3d,onMode}){
  const saved=(()=>{try{return localStorage.getItem(VIEW_KEY);}catch{return null;}})();
  let mode=saved==='2d'?'2d':'3d', topView=false;
  let view=null,ctx=null,revision=-1,shown=null,quats=Array.from({length:16},(_,id)=>restQuat(id));
  let replay=null,pendingKey=null,pendingSince=0,lastClock=0,toastTimer,shift=false;
  const aim={angle:0,power:0,spin:[0,0],cue:null,pocket:null,charging:false,fine:0};
  let aimedRevision=-1;

  // ── DOM ─────────────────────────────────────────────────────────────────────
  const canvas=h('canvas.pool-table-2d',{'aria-label':'Pool table, seen from above'});
  const touch=h('div.pool-touch',{'aria-hidden':'true'});
  const chips=[0,1].map(()=>h('div.pool-chip',h('b'),h('span.pool-chip-group'),h('span.pool-chip-dots')));
  const status=h('p.pool-status',{role:'status'});
  const toast=h('div.pool-toast',{role:'status','aria-live':'polite'});
  const spinDot=h('i');
  const spinButton=h('button.pool-spin',{type:'button','aria-label':'Cue ball spin'},h('span.pool-spin-ball',spinDot),h('small','Spin'));
  const spinBig=h('div.pool-spin-face',h('i'),h('span.pool-spin-cross'));
  const spinLabel=h('small.pool-spin-label');
  const spinPanel=h('div.pool-spin-panel',{hidden:true,role:'group','aria-label':'Choose where the cue tip strikes'},
    spinBig,spinLabel,h('button.pool-mini',{type:'button',onclick:()=>{aim.spin=[0,0];sync();}},'Centre'));
  const powerFill=h('i.pool-power-fill'),powerHandle=h('span.pool-power-handle',h('b'));
  const powerValue=h('output.pool-power-value','0');
  const power=h('div.pool-power',{role:'slider','aria-label':'Pull the cue back to set power, release to shoot','aria-valuemin':0,'aria-valuemax':100,'aria-valuenow':0,tabIndex:0},
    h('span.pool-power-track',powerFill,powerHandle),powerValue,h('small','Pull'));
  const fine=h('div.pool-fine',{role:'slider','aria-label':'Fine aim','aria-valuemin':-180,'aria-valuemax':180,tabIndex:0},h('span.pool-fine-wheel'));
  const viewButton=h('button.pool-tool.pool-view',{type:'button',onclick:()=>setMode(mode==='3d'?'2d':'3d')});
  const topButton=h('button.pool-tool.pool-top',{type:'button',onclick:()=>{topView=!topView;sync();}});
  const placeButton=h('button.pool-tool.pool-place',{type:'button',hidden:true,onclick:()=>{aim.cue=null;sync();}},'Move cue ball');
  const element=h('section.pool-hud',{dataset:{mode}},
    canvas,touch,
    h('header.pool-bar',chips[0],h('span.pool-vs','vs'),chips[1]),
    status,toast,
    h('div.pool-left',spinButton,spinPanel),
    h('div.pool-right',fine,power),
    h('div.pool-tools',placeButton,topButton,viewButton));

  function setMode(next){
    mode=next;element.dataset.mode=mode;
    try{localStorage.setItem(VIEW_KEY,mode);}catch{}
    onMode?.(mode);
    sync();
  }

  // ── Who is up, what they may do ─────────────────────────────────────────────
  const myTurn=()=>view&&ctx&&ctx.seat!==null&&view.turn===ctx.seat&&view.winner===null;
  const moving=()=>Boolean(replay);
  const canShoot=()=>myTurn()&&!moving()&&!ctx.locked&&pendingKey===null;
  const placing=()=>view&&(view.ballInHand||view.breaking)&&canShoot();
  const onEight=()=>view&&!view.breaking&&ctx?.seat!=null&&finishGroup(view,ctx.seat);
  const cueSpot=()=>placing()&&aim.cue?aim.cue:shown?.[0]??view?.balls[0];
  const kitchen=()=>Boolean(view?.breaking);

  function defaultAim(){
    const cue=cueSpot();
    if(!cue)return;
    if(view.breaking){const apex=view.balls.find((b,id)=>id&&b);aim.angle=Math.atan2(apex[1]-cue[1],apex[0]-cue[0])*180/Math.PI;return;}
    const group=view.groups[ctx.seat??view.turn];
    const eight=onEight();
    let best=null,d=Infinity;
    for(const [id,ball] of view.balls.entries()){
      if(!ball||!id||(eight?id!==8:id===8||(group&&ballGroup(id)!==group)))continue;
      const dist=Math.hypot(ball[0]-cue[0],ball[1]-cue[1]);
      if(dist<d){d=dist;best=ball;}
    }
    if(best)aim.angle=Math.round(Math.atan2(best[1]-cue[1],best[0]-cue[0])*180/Math.PI*10)/10;
  }

  // ── Shots ───────────────────────────────────────────────────────────────────
  const keyOf=(last)=>last&&JSON.stringify([last.seat,last.start?.[0],last.angle,last.power,last.spin]);
  function startReplay(last,preroll){
    const result=simulatePool({table:poolTable,balls:last.start,angle:last.angle,speed:last.speed,spin:last.spin??[0,0],record:true});
    replay={frames:result.frames,events:result.events,next:0,duration:result.duration,start:performance.now()+preroll*1000,
      preroll,key:keyOf(last),last,result};
    shown=last.start.slice();
  }
  function shoot(){
    if(!canShoot())return;
    const strength=aim.power;
    aim.power=0;aim.charging=false;
    if(strength<1)return sync();
    const cue=cueSpot();
    if(placing()&&view.ballInHand&&!aim.cue)return flash('Place the cue ball first.');
    const called=aim.pocket??aim.autoPocket;
    if(onEight()&&called==null)return flash('Call a pocket for the 8.');
    const move={kind:'shot',angle:Math.round(wrap(aim.angle)*100)/100,power:Math.round(clamp(strength,1,100)*10)/10,
      spin:aim.spin.map(v=>Math.round(v*100)/100),pocket:onEight()?called:undefined,
      ...(placing()&&aim.cue?{cue:aim.cue}:{})};
    // Play our own stroke at once; the server's answer replays the identical shot.
    const start=view.balls.slice();if(move.cue)start[0]=cuePlace(view.balls,...move.cue,view.breaking)??start[0];
    const local={seat:ctx.seat,angle:move.angle,power:move.power,spin:move.spin,start,speed:poolSpeed(move.power)};
    startReplay(local,0);
    pendingKey=replay.key;pendingSince=performance.now();
    audio?.pool?.('cue',strength/100,0);
    ctx.move(move);
    sync();
  }

  function flash(text,tone='info',ms=2200){
    toast.textContent=text;toast.dataset.tone=tone;toast.dataset.show='true';
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.dataset.show='false';},ms);
  }
  function describe(last){
    if(!last)return;
    const names=ctx.names??[];
    const who=last.seat===ctx.seat?'You':names[last.seat]??'Opponent';
    const own=last.potted.filter(([id])=>id>0).map(([id])=>id);
    if(view.winner!==null){
      flash(view.winner===ctx.seat?'The 8 drops. You win the rack.':view.winner===-1?'Rack drawn':`${names[view.winner]??'Opponent'} wins the rack`,'win',3200);return;
    }
    if(last.foul){
      const what={scratch:`${who} scratched`,'wrong ball first':`${who} hit the wrong ball first`,'no contact':`${who} missed every ball`,
        'no cushion':'No ball reached a cushion','illegal break':'Illegal break'}[last.reason]??`${who} fouled`;
      const taker=view.turn===ctx.seat?'You have':`${names[view.turn]??'Opponent'} has`;
      flash(`Foul · ${what}. ${taker} ball in hand.`,'foul',3000);return;
    }
    if(last.break)flash(own.length?`Break · ${own.length} down`:'Break · nothing down','info');
    else if(own.length)flash(`${who==='You'?'You pot':who+' pots'} ${own.join(', ')}`,'pot');
    else if(last.seat===ctx.seat)flash('No pot. Table passes.','info',1600);
  }

  // ── State from the match ───────────────────────────────────────────────────
  function update(nextView,nextCtx){
    const fresh=!view||nextView.started!==view.started;
    view=nextView;ctx=nextCtx;
    if(fresh){
      if(replay)audio?.roll?.(0);
      replay=null;pendingKey=null;shown=view.balls.slice();quats=Array.from({length:16},(_,id)=>restQuat(id));aimedRevision=-1;
      if(view.breaking&&view.winner==null)audio?.pool?.('rack',1,0);
    }
    if(view.revision!==revision){
      revision=view.revision;
      const key=keyOf(view.last);
      if(view.last?.start&&key!==replay?.key&&key!==pendingKey&&!fresh){
        // Someone else's shot: show the cue strike, then the balls.
        startReplay(view.last,view.last.seat===ctx.seat?0:.75);
      }else if(fresh||!replay)shown=view.balls.slice();
      if(key===pendingKey){pendingKey=null;if(!replay)describe(view.last);}
      if(replay)replay.after=view;
      aim.cue=null;aim.pocket=null;aim.autoPocket=null;aim.power=0;aim.charging=false;
    }
    if(!replay&&aimedRevision!==view.revision&&myTurn()){aimedRevision=view.revision;defaultAim();}
    sync();
  }
  function finishReplay(){
    const done=replay;replay=null;
    audio?.roll?.(0);
    // Our own stroke can finish before the room confirms it: hold its final table until then.
    shown=pendingKey&&done.key===pendingKey?done.result.balls.slice():view.balls.slice();
    if(!pendingKey)describe(view.last);
    if(myTurn()&&aimedRevision!==view.revision){aimedRevision=view.revision;defaultAim();}
    ctx?.settled?.();
    sync();
  }

  // ── The HUD ─────────────────────────────────────────────────────────────────
  function sync(){
    if(!view||!ctx)return;
    const names=ctx.names??['You','Opponent'];
    for(const [seat,chip] of chips.entries()){
      const solo=view.mode==='solo'&&seat===1;
      chip.hidden=solo;
      const [name,group,dots]=chip.children;
      name.textContent=seat===ctx.seat?'You':names[seat]??'Player '+(seat+1);
      const g=view.groups[seat];
      group.textContent=g?groupName[g]:view.breaking?'Break':'Open';
      dots.replaceChildren(...(g?Array.from({length:7},(_,i)=>{
        const id=g===1?i+1:i+9;
        return h('i',{style:`--c:${ballColor(id)}`,dataset:{stripe:id>8,gone:!view.balls[id]}});
      }):[]));
      chip.dataset.turn=String(view.turn===seat&&view.winner===null);
    }
    const mine=myTurn();
    status.textContent=moving()?'':!mine?(view.winner!==null?'':`${names[view.turn]??'Opponent'} is at the table`):
      view.breaking?'Your break · place the cue ball behind the line':view.ballInHand&&!aim.cue?'Ball in hand · drag the cue ball anywhere':
      onEight()?((aim.pocket??aim.autoPocket)==null?'On the 8 · tap a pocket to call it':`8 called · ${pocketNames[aim.pocket??aim.autoPocket]} pocket${aim.pocket==null?' · tap a pocket to change':''}`):
      view.groups[ctx.seat]?`Your shot · ${groupName[view.groups[ctx.seat]]}`:'Your shot · open table';
    element.dataset.turn=String(mine&&!moving());
    element.dataset.moving=String(moving());
    const ready=canShoot();
    power.ariaDisabled=String(!ready);
    power.dataset.ready=String(ready);
    const pct=Math.round(aim.power);
    powerFill.style.height=pct+'%';powerHandle.style.top=pct+'%';
    powerValue.textContent=String(pct);power.ariaValueNow=String(pct);
    const [sx,sy]=aim.spin;
    spinDot.style.cssText=`left:${50+sx*36}%;top:${50-sy*36}%`;
    spinBig.firstElementChild.style.cssText=`left:${50+sx*42}%;top:${50-sy*42}%`;
    spinLabel.textContent=spinName(aim.spin);
    spinButton.disabled=!ready;
    if(!ready)spinPanel.hidden=true;
    viewButton.textContent=mode==='3d'?'2D view':'3D view';
    topButton.hidden=mode!=='3d';
    topButton.textContent=topView?'Cue view':'Top view';
    placeButton.hidden=!(placing()&&view.ballInHand&&aim.cue);
  }
  const spinName=([x,y])=>{
    if(Math.hypot(x,y)<.08)return 'Centre ball';
    const v=y>.12?'Follow':y< -.12?'Draw':'Stun';
    const s=x>.12?' · right English':x< -.12?' · left English':'';
    return v+s;
  };

  // ── Input ───────────────────────────────────────────────────────────────────
  let drag=null;
  function tableAt(event){
    if(mode==='2d')return fromScreen(event.clientX,event.clientY);
    return scene3d?.pick(event.clientX,event.clientY)??null;
  }
  function pocketAt(event){
    const p=tableAt(event);
    if(!p)return -1;
    let best=-1,d=.11;
    for(const [i,pocket] of poolTable.pockets.entries()){
      const dist=Math.hypot(p[0]-pocket.aim[0],p[1]-pocket.aim[1]);
      if(dist<d){d=dist;best=i;}
    }
    return best;
  }
  const surface=()=>mode==='2d'?canvas:touch;
  function down(event){
    if(event.button>0||!view)return;
    spinPanel.hidden=true;
    if(!canShoot())return;
    const point=tableAt(event);
    const cue=cueSpot();
    if(onEight()){
      const pocket=pocketAt(event);
      if(pocket>=0){aim.pocket=pocket;flash(`8 called · ${pocketNames[pocket]} pocket`,'info',1400);sync();return;}
    }
    if(placing()&&point&&cue&&(Math.hypot(point[0]-cue[0],point[1]-cue[1])<R*3.2||view.ballInHand&&!aim.cue)){
      drag={kind:'cue',id:event.pointerId};
    }else if(mode==='3d'&&!topView){
      drag={kind:'turn',id:event.pointerId,x:event.clientX,angle:aim.angle};
    }else drag={kind:'point',id:event.pointerId};
    surface().setPointerCapture?.(event.pointerId);
    move(event);
  }
  function move(event){
    if(!drag||drag.id!==event.pointerId)return;
    if(drag.kind==='turn'){
      // Over the cue, a sideways drag turns the stroke; further from the start it speeds up.
      const dx=event.clientX-drag.x;
      aim.angle=drag.angle-dx*(.045+Math.min(.25,Math.abs(dx)/2600));
      sync();return;
    }
    const point=tableAt(event);
    if(!point)return;
    if(drag.kind==='cue'){
      const spot=cuePlace(view.balls,point[0],point[1],kitchen());
      if(spot){aim.cue=spot;drag.bad=false;}else drag.bad=true;
    }else{
      const cue=cueSpot();
      if(cue&&Math.hypot(point[0]-cue[0],point[1]-cue[1])>R*1.2)aim.angle=Math.atan2(point[1]-cue[1],point[0]-cue[0])*180/Math.PI;
    }
    sync();
  }
  function up(event){
    if(!drag||drag.id!==event.pointerId)return;
    if(drag.kind==='cue'&&!aim.cue)flash('Choose a clear spot on the cloth.','info',1600);
    drag=null;
  }
  for(const target of [canvas,touch]){
    target.addEventListener('pointerdown',down);
    target.addEventListener('pointermove',move);
    target.addEventListener('pointerup',up);
    target.addEventListener('pointercancel',()=>{drag=null;});
  }
  touch.addEventListener('wheel',event=>{if(canShoot()){event.preventDefault();aim.angle+=event.deltaY*.01;sync();}},{passive:false});

  // Power: pull the cue back along the rail, let go to strike.
  let pull=null;
  power.addEventListener('pointerdown',event=>{
    if(!canShoot())return;
    const rect=power.firstElementChild.getBoundingClientRect();
    pull={id:event.pointerId,top:rect.top,height:rect.height,from:event.clientY};
    power.setPointerCapture(event.pointerId);
    aim.charging=true;
    event.preventDefault();
  });
  power.addEventListener('pointermove',event=>{
    if(pull?.id!==event.pointerId)return;
    aim.power=clamp((event.clientY-pull.from)/(pull.height*.92)*100,0,100);
    sync();
  });
  const release=event=>{
    if(pull?.id!==event.pointerId)return;
    pull=null;
    if(event.type==='pointercancel'){aim.power=0;aim.charging=false;sync();return;}
    shoot();
  };
  power.addEventListener('pointerup',release);
  power.addEventListener('pointercancel',release);
  power.addEventListener('keydown',event=>{
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){aim.power=clamp(aim.power+(event.key==='ArrowDown'?5:-5),0,100);sync();event.preventDefault();}
    if(event.key==='Enter'){shoot();event.preventDefault();}
  });

  // Fine aim: a knurled wheel, a hundredth of the main drag's turn.
  let wheel=null;
  fine.addEventListener('pointerdown',event=>{if(!canShoot())return;wheel={id:event.pointerId,y:event.clientY,angle:aim.angle};fine.setPointerCapture(event.pointerId);});
  fine.addEventListener('pointermove',event=>{
    if(wheel?.id!==event.pointerId)return;
    aim.angle=wheel.angle+(event.clientY-wheel.y)*.02;
    aim.fine=event.clientY-wheel.y;fine.style.setProperty('--turn',aim.fine+'px');sync();
  });
  fine.addEventListener('pointerup',()=>{wheel=null;});
  fine.addEventListener('keydown',event=>{
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){aim.angle+=event.key==='ArrowDown'?.05:-.05;sync();event.preventDefault();}
  });

  // Spin: tap the little cue ball, then put the tip where you want it.
  spinButton.addEventListener('click',()=>{spinPanel.hidden=!spinPanel.hidden;});
  let spinning=null;
  const setSpin=event=>{
    const rect=spinBig.getBoundingClientRect();
    let x=(event.clientX-rect.left)/rect.width*2-1,y=-((event.clientY-rect.top)/rect.height*2-1);
    const l=Math.hypot(x,y)/.84;if(l>1){x/=l;y/=l;}
    aim.spin=[Math.round(x/.84*100)/100,Math.round(y/.84*100)/100];
    const m=Math.hypot(...aim.spin);if(m>1)aim.spin=aim.spin.map(v=>v/m);
    sync();
  };
  spinBig.addEventListener('pointerdown',event=>{spinning=event.pointerId;spinBig.setPointerCapture(event.pointerId);setSpin(event);});
  spinBig.addEventListener('pointermove',event=>{if(spinning===event.pointerId)setSpin(event);});
  spinBig.addEventListener('pointerup',()=>{spinning=null;});

  // Keyboard: arrows aim (Shift for fine), hold Space to draw the cue back and let go to strike.
  const held=new Set();
  function key(event){
    shift=event.shiftKey;
    if(!element.isConnected||event.target.closest?.('input,textarea,select'))return false;
    const k=event.key.toLowerCase();
    if(event.type==='keyup'){
      held.delete(k);
      if(k===' '&&aim.charging){shoot();event.preventDefault();return true;}
      return false;
    }
    if(k==='v'&&!event.repeat){setMode(mode==='3d'?'2d':'3d');return true;}
    if(k==='t'&&!event.repeat&&mode==='3d'){topView=!topView;sync();return true;}
    if(!canShoot())return false;
    if(k==='arrowleft'||k==='arrowright'||k==='arrowup'||k==='arrowdown'||k===' '||'wasd'.includes(k)&&k.length===1){
      held.add(k);event.preventDefault();
      if(k===' '&&!event.repeat){aim.charging=true;aim.power=0;}
      return true;
    }
    return false;
  }
  window.addEventListener('keydown',event=>{if(key(event))event.stopPropagation();},true);
  window.addEventListener('keyup',event=>{if(key(event))event.stopPropagation();},true);
  function keys(dt){
    if(!held.size||!canShoot())return;
    const step=(shift?.05:.6)*dt*60;
    const side=(held.has('arrowright')?1:0)-(held.has('arrowleft')?1:0);
    const flip=mode==='2d'&&portrait?-1:1;
    if(side)aim.angle+=side*step*(mode==='3d'&&!topView?-1:1)*flip;
    const tipX=(held.has('d')?1:0)-(held.has('a')?1:0),tipY=(held.has('w')?1:0)-(held.has('s')?1:0);
    if(tipX||tipY){
      let [x,y]=aim.spin;x=clamp(x+tipX*dt*1.4,-1,1);y=clamp(y+tipY*dt*1.4,-1,1);
      const m=Math.hypot(x,y);if(m>1){x/=m;y/=m;}aim.spin=[x,y];
    }
    if(held.has(' ')&&aim.charging)aim.power=clamp(aim.power+dt*58,0,100);
    sync();
  }

  // Controller: left stick aims, right stick sets spin, pull the right trigger back and let go to shoot.
  let trigger=0,triggerPeak=0;
  function gamepad(pad,buttons,previous,back){
    if(!active())return false;
    const pressed=i=>buttons[i]&&!previous[i];
    if(pressed(1)){back?.();return true;}
    if(pressed(3))setMode(mode==='3d'?'2d':'3d');
    if(pressed(8)&&mode==='3d'){topView=!topView;}
    if(!canShoot())return true;
    const dead=v=>Math.abs(v)<.16?0:v;
    const lx=dead(pad.axes[0]??0),ly=dead(pad.axes[1]??0);
    const nudge=(buttons[5]?1:0)-(buttons[4]?1:0);
    if(placing()&&(view.ballInHand&&(!aim.cue||buttons[0])||view.breaking&&buttons[0])){
      const cue=cueSpot();
      const spot=cuePlace(view.balls,cue[0]+lx*.012,cue[1]+ly*.012,kitchen());
      if(spot)aim.cue=spot;
    }else aim.angle+=(-lx*Math.abs(lx)*1.6*(mode==='3d'&&!topView?1:-1))+nudge*.04;
    const rx=dead(pad.axes[2]??0),ry=dead(pad.axes[3]??0);
    if(rx||ry){let x=rx,y=-ry;const m=Math.hypot(x,y);if(m>1){x/=m;y/=m;}aim.spin=[x,y];}
    if(pressed(10))aim.spin=[0,0];
    if(onEight()&&pressed(2)){aim.pocket=((aim.pocket??-1)+1)%6;}
    const value=pad.buttons[7]?.value??0;
    if(value>.04){aim.charging=true;aim.power=Math.max(aim.power*(value<trigger-.15?1:0),value*100);triggerPeak=Math.max(triggerPeak,value);}
    // A quick release after a pull is the stroke; easing off slowly cancels it.
    if(aim.charging&&value<.04){if(triggerPeak>.08&&trigger>.12)shoot();else{aim.power=0;aim.charging=false;}triggerPeak=0;}
    trigger=value;
    sync();
    return true;
  }

  // ── 2D table ────────────────────────────────────────────────────────────────
  let portrait=false,scale=1,ox=0,oy=0,dpr=1;
  const ctx2d=canvas.getContext('2d');
  function layout(){
    const rect=canvas.getBoundingClientRect();
    dpr=Math.min(2.5,window.devicePixelRatio||1);
    const w=Math.max(1,Math.round(rect.width*dpr)),hgt=Math.max(1,Math.round(rect.height*dpr));
    if(canvas.width!==w||canvas.height!==hgt){canvas.width=w;canvas.height=hgt;sprites.clear();}
    portrait=rect.height>rect.width*1.08;
    const frame=.16;
    const long=W+2*frame,short=H+2*frame;
    const top=Math.min(92,rect.height*.13),bottom=Math.min(150,rect.height*.2);
    // Portrait: the fine wheel and power rail stand down the right-hand side, so the
    // table keeps clear of them and sits a little left of centre.
    const left=12,right=Math.min(108,rect.width*.3);
    const availW=portrait?rect.width-left-right:rect.width-150,availH=portrait?rect.height-top-96:rect.height-top-bottom;
    scale=portrait?Math.min(availW/short,availH/long):Math.min(availW/long,(rect.height-top-60)/short);
    if(portrait){ox=left+(availW-short*scale)/2+frame*scale;oy=top+(availH-long*scale)/2+frame*scale;}
    else{ox=(rect.width-long*scale)/2+frame*scale;oy=top+(rect.height-top-60-short*scale)/2+frame*scale;}
  }
  const toScreen=(x,y)=>portrait?[ox+(H-y)*scale,oy+x*scale]:[ox+x*scale,oy+y*scale];
  function fromScreen(cx,cy){
    const rect=canvas.getBoundingClientRect();
    const sx=cx-rect.left,sy=cy-rect.top;
    return portrait?[(sy-oy)/scale,H-(sx-ox)/scale]:[(sx-ox)/scale,(sy-oy)/scale];
  }
  function tableTransform(){
    const s=scale*dpr;
    if(portrait)ctx2d.setTransform(0,s,-s,0,(ox+H*scale)*dpr,oy*dpr);
    else ctx2d.setTransform(s,0,0,s,ox*dpr,oy*dpr);
  }
  const sprites=new Map();
  // Each ball is shaded per pixel from its own orientation, so stripes and numbers roll with it.
  function ballSprite(id,q){
    const size=Math.max(8,Math.ceil(2*R*scale*dpr*1.12));
    let entry=sprites.get(id);
    if(!entry||entry.size!==size){
      const c=document.createElement('canvas');c.width=c.height=size;
      entry={size,canvas:c,ctx:c.getContext('2d'),image:null};
      entry.image=entry.ctx.createImageData(size,size);
      sprites.set(id,entry);
    }
    const base=hexRgb(ballColor(id)),white=[251,246,234],stripe=id>8,data=entry.image.data;
    const lx=-.42,ly=-.5,lz=-.76,hx=lx,hy=ly,hz=lz-1,hl=Math.hypot(hx,hy,hz);
    const rad=size/2/1.12;
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const u=(i+.5-size/2)/rad,v=(j+.5-size/2)/rad,rr=u*u+v*v,o=(j*size+i)*4;
      if(rr>1.04){data[o+3]=0;continue;}
      const nz=-Math.sqrt(Math.max(0,1-rr));
      const [px,py,pz]=rotate(q,[u,v,nz],true);
      let col=stripe?(Math.abs(py)<.5?base:white):base;
      if(Math.abs(pz)>.9&&id>0)col=white;
      if(id===0&&Math.abs(pz)>.975)col=[229,48,74];
      const diffuse=.5+.55*Math.max(0,u*lx+v*ly+nz*lz);
      const spec=Math.max(0,(u*hx+v*hy+nz*hz)/hl)**40*.75;
      const edge=rr>1?1-(rr-1)/.04:1;
      data[o]=Math.min(255,col[0]*diffuse+255*spec);data[o+1]=Math.min(255,col[1]*diffuse+255*spec);data[o+2]=Math.min(255,col[2]*diffuse+255*spec);
      data[o+3]=255*edge;
    }
    entry.ctx.putImageData(entry.image,0,0);
    if(id>0){
      for(const sign of [-1,1]){
        const [dx,dy,dz]=rotate(q,[0,0,sign]);
        if(dz>-.35)continue;
        const g=entry.ctx;g.save();
        g.translate(size/2+dx*rad,size/2+dy*rad);
        g.rotate(Math.atan2(dy,dx));g.scale(Math.max(.25,-dz),1);g.rotate(-Math.atan2(dy,dx));
        if(portrait)g.rotate(-Math.PI/2);
        g.fillStyle='#14112B';g.font=`800 ${Math.round(rad*.62)}px Unbounded, system-ui, sans-serif`;
        g.textAlign='center';g.textBaseline='middle';g.fillText(String(id),0,rad*.04);
        g.restore();
      }
    }
    return entry.canvas;
  }
  const hexRgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));

  function draw2d(){
    if(mode!=='2d'||!view)return;
    layout();
    const g=ctx2d;
    g.setTransform(1,0,0,1,0,0);
    g.clearRect(0,0,canvas.width,canvas.height);
    tableTransform();
    const px=1/(scale);
    // Frame, cloth, cushions, pockets.
    g.fillStyle='#14112B';roundRect(g,-.165,-.165,W+.33,H+.33,.07);g.fill();
    g.fillStyle=poolWood;roundRect(g,-.15,-.15,W+.3,H+.3,.06);g.fill();
    g.fillStyle=poolClothDeep;g.fillRect(-.055,-.055,W+.11,H+.11);
    g.fillStyle=poolCloth;g.fillRect(0,0,W,H);
    for(const poly of poolTable.cushions){g.beginPath();poly.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=poolClothDeep;g.fill();}
    g.strokeStyle='#0A3B38';g.lineWidth=1.5*px;
    for(const [ax,ay,bx,by] of poolTable.segments){g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke();}
    for(const [i,pocket] of poolTable.pockets.entries()){
      const r=pocket.corner?.064:.058;
      g.beginPath();g.arc(pocket.x,pocket.y,r,0,7);g.fillStyle='#0B0918';g.fill();
      const called=(aim.pocket??aim.autoPocket)===i&&onEight(),open=onEight()&&canShoot();
      if(called||open){g.beginPath();g.arc(pocket.aim[0],pocket.aim[1],.05,0,7);g.lineWidth=(called?4:2)*px;g.strokeStyle=called?'#FFD43B':'#FFD43B88';g.stroke();}
    }
    // Diamonds on the wood.
    g.fillStyle='#FFD43B';
    for(let k=1;k<8;k++)if(k!==4)for(const y of [-.1,H+.1])diamond(g,k*W/8,y,.012);
    for(let k=1;k<4;k++)for(const x of [-.1,W+.1])diamond(g,x,k*H/4,.012);
    // Head string and spots.
    g.fillStyle='#FFFFFF33';
    for(const [x,y] of [footSpot,[headString,H/2]]){g.beginPath();g.arc(x,y,.007,0,7);g.fill();}
    if(placing()&&kitchen()){g.fillStyle='#2DD4E81c';g.fillRect(0,0,headString,H);g.strokeStyle='#2DD4E8aa';g.setLineDash([.02,.015]);g.lineWidth=2*px;g.beginPath();g.moveTo(headString,0);g.lineTo(headString,H);g.stroke();g.setLineDash([]);}
    const balls=displayBalls();
    // Shadows, then balls.
    g.fillStyle='#00000055';
    for(const ball of balls)if(ball){g.beginPath();g.ellipse(ball[0]+.006,ball[1]+.008,R*1.02,R*.95,0,0,7);g.fill();}
    const guide=!moving()&&canShoot()&&balls[0];
    if(guide)drawGuide(g,balls,px);
    for(const [id,ball] of balls.entries()){
      if(!ball)continue;
      const sprite=ballSprite(id,quats[id]);
      const s=2*R*1.12;
      g.save();g.translate(ball[0],ball[1]);
      g.drawImage(sprite,-s/2,-s/2,s,s);
      g.restore();
    }
    if(placing()&&balls[0]){
      g.beginPath();g.arc(balls[0][0],balls[0][1],R*1.6,0,7);g.lineWidth=2.5*px;g.strokeStyle=drag?.bad?'#FF3D8B':'#2DD4E8';g.setLineDash([.012,.009]);g.stroke();g.setLineDash([]);
    }
    if(balls[0]&&(canShoot()||replay?.preroll&&performance.now()<replay.start))drawCue(g,balls[0],px);
  }
  function drawGuide(g,balls,px){
    const cue=balls[0];
    const p=predictAim(balls,cue,aim.angle);
    g.lineCap='round';
    g.strokeStyle='#FFFFFFd0';g.lineWidth=2*px;
    g.beginPath();g.moveTo(cue[0]+p.dir[0]*R,cue[1]+p.dir[1]*R);g.lineTo(p.ghost[0],p.ghost[1]);g.stroke();
    g.beginPath();g.arc(p.ghost[0],p.ghost[1],R,0,7);g.lineWidth=2*px;g.strokeStyle='#FFFFFFe0';g.stroke();
    if(p.hit>=0){
      const ball=balls[p.hit];
      const legal=legalTarget(p.hit);
      g.strokeStyle=legal?'#FFD43B':'#FF3D8B';g.lineWidth=3*px;
      g.beginPath();g.moveTo(ball[0],ball[1]);g.lineTo(ball[0]+p.object[0]*p.objectReach,ball[1]+p.object[1]*p.objectReach);g.stroke();
      g.strokeStyle='#FFFFFF80';g.lineWidth=2*px;
      g.beginPath();g.moveTo(p.ghost[0],p.ghost[1]);g.lineTo(p.ghost[0]+p.cue[0]*p.cueReach,p.ghost[1]+p.cue[1]*p.cueReach);g.stroke();
      if(!legal){g.beginPath();g.arc(ball[0],ball[1],R*1.35,0,7);g.strokeStyle='#FF3D8B';g.lineWidth=2.5*px;g.stroke();}
    }
  }
  function drawCue(g,cue,px){
    const back=(aim.power/100)*.26+.012+(replay?.preroll?strike():0);
    const [c,s]=[Math.cos(aim.angle*Math.PI/180),Math.sin(aim.angle*Math.PI/180)];
    const angle=replay?.preroll?replay.last.angle:aim.angle;
    const [dc,ds]=[Math.cos(angle*Math.PI/180),Math.sin(angle*Math.PI/180)];
    const dx=replay?.preroll?dc:c,dy=replay?.preroll?ds:s;
    const tip=[cue[0]-dx*(R+back),cue[1]-dy*(R+back)];
    const len=1.46;
    const nx=-dy,ny=dx;
    const at=(t,w)=>[[tip[0]-dx*t+nx*w,tip[1]-dy*t+ny*w],[tip[0]-dx*t-nx*w,tip[1]-dy*t-ny*w]];
    const band=(t0,t1,w0,w1,color)=>{const [a,b]=at(t0,w0),[c2,d]=at(t1,w1);g.beginPath();g.moveTo(...a);g.lineTo(...c2);g.lineTo(...d);g.lineTo(...b);g.closePath();g.fillStyle=color;g.fill();};
    g.save();g.shadowColor='#00000066';g.shadowBlur=0;
    band(0,.012,.0062,.0063,'#2DD4E8');
    band(.012,.035,.0063,.0066,'#F4F1FF');
    band(.035,1.0,.0066,.0105,'#E9D2A2');
    band(1.0,1.03,.0105,.0108,'#FFD43B');
    band(1.03,1.3,.0108,.0135,'#FF3D8B');
    band(1.3,len,.0135,.0145,'#14112B');
    g.restore();
  }
  const strike=()=>{
    const t=(performance.now()-(replay.start-replay.preroll*1000))/1000/replay.preroll;
    return t<.6?.18*t/.6:Math.max(0,.18*(1-(t-.6)/.4*1.1));
  };
  function legalTarget(id){
    if(view.breaking)return true;
    if(onEight())return id===8;
    const g=view.groups[ctx.seat];
    return g?ballGroup(id)===g:id!==8;
  }
  const diamond=(g,x,y,r)=>{g.beginPath();g.moveTo(x-r,y);g.lineTo(x,y-r*.7);g.lineTo(x+r,y);g.lineTo(x,y+r*.7);g.closePath();g.fill();};
  function roundRect(g,x,y,w,hh,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+hh,r);g.arcTo(x+w,y+hh,x,y+hh,r);g.arcTo(x,y+hh,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}

  // ── Frames ──────────────────────────────────────────────────────────────────
  function displayBalls(){
    const balls=(shown??view.balls).slice();
    if(placing()&&aim.cue)balls[0]=aim.cue;
    return balls;
  }
  function advanceReplay(now,dt){
    if(!replay)return;
    if(now<replay.start)return;
    const elapsed=(now-replay.start)/1000;
    const sim=poolSimTime(elapsed);
    const {frames,events}=replay;
    const f=Math.min(frames.length-1,sim*60);
    const a=Math.floor(f),b=Math.min(frames.length-1,a+1),t=f-a;
    const A=frames[a],B=frames[b];
    const step=Math.min(.1,dt)*(elapsed>6?2.5:1);
    shown=A.map((ball,id)=>{
      if(!ball)return null;
      const next=B[id];
      if(!next)return t<.5?[ball[0],ball[1]]:null;
      quats[id]=spinQuat(quats[id],ball[2],ball[3],ball[4],step);
      return [ball[0]+(next[0]-ball[0])*t,ball[1]+(next[1]-ball[1])*t];
    });
    // The cloth rumbles with how fast the balls are rolling, centred on where they are.
    let rolling=0,weighted=0;
    for(const [id,ball] of A.entries()){
      const next=B[id];
      if(!ball||!next)continue;
      const speed=Math.hypot(next[0]-ball[0],next[1]-ball[1])*60;
      rolling+=speed;weighted+=speed*ball[0];
    }
    audio?.roll?.(Math.min(1,rolling/2.4),rolling>.01?pan([weighted/rolling,0]):0);
    while(replay.next<events.length&&events[replay.next].t<=sim){
      const e=events[replay.next++];
      if(e.kind==='cue'&&!replay.preroll)continue;
      const at=e.kind==='pocket'?poolTable.pockets[e.b]:shown[e.a]??replay.result.balls[e.a];
      let kind=e.kind,strength=Math.min(1,e.strength/(e.kind==='ball'?5:e.kind==='rail'?4:2.5));
      if(kind==='ball'){
        // The break is one big crack; the first half-second of the scatter is in it.
        if(replay.last?.break&&replay.breakAt===undefined){replay.breakAt=e.t;kind='break';}
        else if(replay.breakAt!==undefined&&e.t-replay.breakAt<.5)kind=null;
        else if(e.strength<.7)kind='kiss';
      }else if(kind==='rail'&&at&&poolTable.pockets.some(p=>Math.hypot((at.x??at[0])-p.x,(at[1]??at.y)-p.y)<p.r+.05)){
        kind='rattle';  // a cushion hit right in the mouth of a pocket is the jaws
      }
      if(kind)audio?.pool?.(kind,strength,pan(at),e);
      scene3d?.event?.(e);
    }
    if(sim>=replay.duration)finishReplay();
  }
  const pan=at=>at?clamp(((at.x??at[0])/W-.5)*1.2,-.8,.8):0;

  function frame(now=performance.now()){
    const dt=lastClock?Math.min(.1,(now-lastClock)/1000):0;lastClock=now;
    if(!view||!active())return;
    keys(dt);
    advanceReplay(now,dt);
    if(mode==='2d')draw2d();
    renderState=null;
    scene3d?.render(snapshot(now,dt));
    if(onEight()&&canShoot()&&aim.pocket==null&&!moving()){
      const balls=displayBalls(),guess=predictPocket(balls,predictAim(balls,balls[0],aim.angle));
      if(guess!==aim.autoPocket){aim.autoPocket=guess;sync();}
    }
    if(pendingKey&&!replay&&now-pendingSince>4000){
      pendingKey=null;shown=view.balls.slice();flash('That shot did not reach the room. Try again.','foul');sync();
    }
  }
  const active=()=>Boolean(element.isConnected&&view&&view.game==='eight-ball');
  let renderState=null;
  function snapshot(now=performance.now(),dt=0){
    if(renderState)return renderState;
    if(!view||!ctx)return null;
    const balls=displayBalls();
    renderState={view,balls,quats,aim,mode,topView,canShoot:canShoot(),placing:placing(),
      kitchen:kitchen(),replay,onEight:onEight(),dt,seat:ctx.seat,legal:legalTarget,strike:replay?.preroll&&now<replay.start?strike():0,
      predict:canShoot()&&!moving()&&balls[0]?predictAim(balls,balls[0],aim.angle):null};
    return renderState;
  }

  return {element,update,frame,gamepad,active,renderState:()=>snapshot(),
    get mode(){return mode;},get topView(){return topView;},
    busy:()=>moving(),
    info:()=>({mode,topView,aim:{...aim},moving:moving(),replay:replay?{duration:replay.duration,events:replay.events.length}:null,shown}),
    reset(){if(replay)audio?.roll?.(0);view=null;replay=null;pendingKey=null;revision=-1;},
  };
}
