import {resultStamp} from './daily-games-ui.js';
import {pulse} from './game-touch.js';
import {h} from './business/kit.js';
import {afterMatch} from './match-offers.js';
import {flourish} from './finish-flourish.js';
import {venueSound} from './venue-audio.js';
import './sports.css';
import { delivery } from './sunset-lanes.js';
import { lapLength,trackAt } from './palm-circuit.js';

const clamp=(v,limit)=>Math.min(limit,Math.max(-limit,Math.round(v)));
const seconds=ms=>(Math.max(0,ms)/1000).toFixed(2)+' s';
const buttons={ArrowUp:'gas',ArrowDown:'brake',ArrowLeft:'left',ArrowRight:'right',w:'gas',s:'brake',a:'left',d:'right'};
const raceControls=`
  <div class="steering"><button data-drive="left" aria-label="Steer left">‹</button><button data-drive="right" aria-label="Steer right">›</button></div>
  <div class="pedals"><button data-drive="brake">Brake</button><button data-drive="gas" class="go">Gas</button></div>`;
const bowlControls=`
  <div class="lineup"><button data-delta="-3" aria-label="Aim left">‹</button><output></output><button data-delta="3" aria-label="Aim right">›</button></div>
  <div class="lineup"><button data-hook="-5" aria-label="Curve left">‹</button><output></output><button data-hook="5" aria-label="Curve right">›</button></div>
  <button class="go roll">Roll</button>`;

function courseMap(){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','-164 228 196 181');
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('sport-map');
  const points=Array.from({length:120},(_,i)=>{
    const {x,z}=trackAt(i*lapLength/120);
    return x.toFixed(2)+','+z.toFixed(2);
  });
  svg.innerHTML='<polygon fill="none" stroke="#c4e2ef" stroke-width="6" points="'+points.join(' ')+'"/>';
  const dots=Array.from({length:8},()=>{
    const dot=document.createElementNS(svg.namespaceURI,'circle');
    dot.setAttribute('stroke','#161d32');dot.setAttribute('stroke-width',2);
    svg.append(dot);return dot;
  });
  return {svg,update(cars,seat){
    dots.forEach((dot,i)=>{
      const c=cars[i];
      dot.style.display=c?'':'none';
      if(!c)return;
      const {x,z}=trackAt(c.s,c.lane);
      dot.setAttribute('cx',x);dot.setAttribute('cy',z);dot.setAttribute('r',i===seat?9:7);
      dot.setAttribute('fill',i===seat?'#ffda55':'#38d9fc');
    });
  }};
}

function frameText(rolls){
  return rolls.map((v,i)=>i&&rolls[i-1]!==10&&v+rolls[i-1]===10&&
    (i===1||rolls[0]===10)?'/':v===10?'X':v||'–').join(' ');
}
export function createSportsVenue({dialog,game,drive,move,leave,again,bus,resultMusic,ground}){
  const kart=game==='kart',fx=venueSound(bus,kart);
  const abort=new AbortController(),opts={signal:abort.signal};
  const held=new Map(),aim={aim:0,hook:0,power:80};
  let state,before,seat,names,updated,release=0,revision=0,finished=false,press,beep,hit=false,impact,ids,angle=0;
  let strikeRun=0,announced=false,charging=null,flagAt,sequence=0;
  const control=cmd=>drive({...cmd,round:state.started,seq:++sequence});
  let auto=false,armed=false,axis=0,steeringFinger,released=false,swept=false;
  const touch=matchMedia('(pointer: coarse)').matches;
  try{auto=localStorage.getItem('tc.autoGas')==='on';}catch{}
  let lastInput='',lastSent=-Infinity,awaiting=0;
  dialog.dataset.sport=game;
  dialog.innerHTML=`<section class="sport-scene">
    <div class="sport-top"><div><strong id="park-event-title">${kart?'Palm Circuit':'Sunset Lanes'}</strong>
    <span class="sport-stage"></span></div><button class="exit">Leave</button></div>
    <div class="sport-score"></div>
    ${kart?'<div class="race-tools"><button class="view">Camera</button><button class="auto"></button><button class="reset">Recover</button></div>':''}
    ${kart?'':'<div class="sport-rack" role="img">'+Array.from({length:10},()=>'<i></i>').join('')+'<b></b></div>'}<div class="sport-call" role="status"></div>
    <div class="sport-bottom">
      <div class="sport-help"></div><div class="sport-keys">${kart?raceControls:bowlControls}</div>
    </div></section>`;
  const find=s=>dialog.querySelector(s),scene=find('.sport-scene'),call=find('.sport-call'),keys=find('.sport-keys');
  const reset=find('.reset'),driveKeys=keys.querySelectorAll('[data-drive]');
  let nextHud=0,lastCount;
  if(kart){
    const fps=document.createElement('small');
    fps.className='race-fps';
    find('.sport-top strong').append(fps);
  }
  const stage=find('.sport-stage'),help=find('.sport-help'),score=find('.sport-score');
  find('.exit').onclick=leave;
  const map=kart?courseMap():null;
  if(map)scene.append(map.svg);
  const rack=find('.sport-rack');
  let lastMask;
  const roll=find('.roll');
  function input(now){
    if(!kart||finished)return;
    const down=new Set(held.values());
    const brake=down.has('brake');
    if(down.has('gas'))armed=true;
    const command={steer:axis||Number(down.has('right'))-Number(down.has('left')),gas:!brake&&(down.has('gas')||auto&&armed),brake};
    for(const el of driveKeys)el.classList.toggle('held',down.has(el.dataset.drive));
    command.steer=Math.round(command.steer*50)/50;
    const id=JSON.stringify(command);
    if((id!==lastInput&&now-lastSent>=50)||now-lastSent>300){
      lastInput=id;lastSent=now;control(command);
    }
    return command;
  }
  function line(){
    const label=(value,unit)=>value?Math.abs(value)+unit+(value>0?' right':' left'):'straight';
    rack.querySelector('b').style.left=(50+aim.aim*.68)+'%';
    const [a,b]=keys.querySelectorAll('output');
    a.textContent='Aim · '+label(aim.aim,' cm');b.textContent='Hook · '+label(aim.hook,'');
  }
  function bowl(){
    if(roll.disabled||finished||state.turn!==seat||performance.now()<awaiting)return;
    awaiting=performance.now()+1200;
    move({kind:'bowl',...aim});
    // A fresh approach needs a fresh line. Keep identical deliveries repeatable.
    aim.aim=aim.hook=0;aim.power=80;line();
  }
  if(kart){
    const toggle=find('.auto');
    function showAuto(){
      toggle.textContent=auto?'Auto gas on':'Auto gas';
      toggle.setAttribute('aria-pressed',String(auto));
    }
    toggle.onclick=()=>{
      auto=!auto;armed=auto;showAuto();
      try{localStorage.setItem('tc.autoGas',auto?'on':'off');}catch{}
    };
    showAuto();
    // A continuous thumb motion across the arrows steers proportionally.
    // A separate pointer can hold the brake or throttle at the same time.
    const steering=keys.querySelector('.steering');
    const steer=e=>{
      if(e.pointerId!==steeringFinger)return;
      const r=steering.getBoundingClientRect();
      const raw=(e.clientX-r.left)/r.width*2-1;
      axis=Math.sign(raw)*Math.min(1,Math.max(0,(Math.abs(raw)-.045)/.75)**1.35);
      steering.style.setProperty('--turn',(50+axis*46)+'%');
    };
    steering.onpointerdown=e=>{
      if(steeringFinger!=null)return;
      steeringFinger=e.pointerId;steering.setPointerCapture(e.pointerId);steer(e);
    };
    steering.onpointermove=steer;
    steering.onpointerup=steering.onlostpointercapture=steering.onpointercancel=e=>{
      if(e.pointerId===steeringFinger){axis=0;steeringFinger=null;steering.style.removeProperty('--turn');}
    };
    find('.view').onclick=()=>{angle=(angle+1)%3;find('.view').textContent=['Chase','Driver','Trackside'][angle];};
    find('.reset').onclick=()=>control({gas:false,brake:false,steer:0,recover:true});
    for(const el of keys.querySelectorAll('.pedals button')){
      el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);held.set(e.pointerId,el.dataset.drive);};
      el.onpointerup=el.onlostpointercapture=el.onpointercancel=e=>held.delete(e.pointerId);
    }
  }else{
    line();roll.onclick=e=>{if(!e.detail)bowl();};
    roll.onpointerdown=e=>{
      if(roll.disabled||charging!==null)return;
      roll.setPointerCapture(e.pointerId);charging=performance.now();
    };
    roll.onpointerup=()=>{
      if(charging===null)return;
      if(performance.now()-charging<160)aim.power=80;
      charging=null;roll.textContent='Roll';bowl();
    };
    roll.onpointercancel=roll.onlostpointercapture=()=>{charging=null;roll.textContent='Roll';};
    for(const b of keys.querySelectorAll('button:not(.roll)'))b.onclick=()=>{
      aim.aim=clamp(aim.aim+Number(b.dataset.delta??0),70);
      aim.hook=clamp(aim.hook+Number(b.dataset.hook??0),40);line();
    };
    scene.onpointerdown=e=>{
      if(e.target.closest('button,.sport-bottom')||roll.disabled||press||finished)return;
      press={x:e.clientX,y:e.clientY,id:e.pointerId,aim:aim.aim,t:performance.now()};
      scene.setPointerCapture(e.pointerId);
    };
    scene.onpointermove=e=>{
      if(press?.id!==e.pointerId)return;
      const dx=e.clientX-press.x,dy=press.y-e.clientY;
      if(dy>16&&!press.forward){
        press.forward=true;press.t=performance.now();press.launchX=e.clientX;
      }
      if(!press.forward){
        aim.aim=clamp(press.aim+dx*140/Math.min(innerWidth,630),70);
        if(dy<0)press.t=performance.now();
        line();
      }
    };
    scene.onpointerup=e=>{
      if(press?.id!==e.pointerId)return;
      const d=press.y-e.clientY;
      if(d>Math.min(55,innerHeight*.1)){
        aim.power=Math.min(100,Math.round(30+90*d/Math.max(70,performance.now()-press.t)));
        const curve=e.clientX-(press.launchX??e.clientX);
        if(Math.abs(curve)>30)aim.hook=clamp(curve*.42,40);
        line();bowl();
      }
      press=null;
    };
    scene.onlostpointercapture=e=>{if(press?.id===e.pointerId)press=null;};
  }
  function keyboard(e){
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    if(kart&&['KeyC','KeyR'].includes(e.code)){
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat&&e.type==='keydown')find(e.code==='KeyC'?'.view':'.reset').click();
      return;
    }
    const key=buttons[e.key]??buttons[e.key.toLowerCase()]??(e.code==='Space'?kart?'brake':'roll':null);
    if(!key||finished)return;
    if(e.code==='Space'&&e.target.closest?.('button')&&e.target!==roll&&e.target.matches(':focus-visible'))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.type==='keyup'){held.delete(e.code);return;}
    if(kart)held.set(e.code,key);
    else if(key==='roll'){if(!e.repeat)bowl();}
    else if(!roll.disabled){
      if(key==='left'||key==='right')aim.aim=clamp(aim.aim+(key==='left'?-2:2),70);
      else aim.hook=clamp(aim.hook+(key==='gas'?2:-2),40);
      line();
    }
  }
  for(const type of ['keydown','keyup'])window.addEventListener(type,keyboard,{...opts,capture:true});
  window.addEventListener('blur',()=>{held.clear();axis=0;armed=false;steeringFinger=null;press=null;},opts);
  function standings(){
    const rows=names.map((name,i)=>({i,name:i===seat?'You':name,car:state.cars?.[i],value:state.score[i]}));
    return rows.sort((a,b)=>kart?(a.car.finish??Infinity)-(b.car.finish??Infinity)||b.car.s-a.car.s:b.value-a.value);
  }
  function finish(){
    finished=true;fx.stop();
    const win=state.winner===seat;
    const dnf=kart&&state.cars.every(c=>c.finish===null);
    const tone=dnf?'loss':state.winner===-1?'draw':win?'win':'loss';
    if(tone!=='win')flourish(scene,tone);
    const panel=document.createElement('div');panel.className='sport-results';
    const order=standings(), place=order.findIndex(row=>row.i===seat)+1;
    const title=dnf?'Time’s up':state.winner===-1?'Draw':kart?
      (state.cars[seat].finish==null?'Did not finish':names.length===1?'Finish':win?'Race winner':'P'+place):
      state.score[seat]===300?'Perfect game':names.length>1&&win?'Lane champion':'Final pinfall';
    const card=state.cards?.[seat]??[];
    const stats=kart?((state.cars[seat].finish==null?'DNF':seconds(state.cars[seat].finish))+' · '+state.laps+' laps'):
      state.score[seat]+' pins · '+card.filter(f=>f[0]===10).length+' strike frames · '+card.filter(f=>frameText(f).includes('/')).length+' spares';
    panel.dataset.discipline=game;
    panel.append(h('div.sport-ribbon',kart?'Palm Circuit  /  Classification':'Sunset Lanes  /  Game card'),
      h('h2',title),h('strong',stats));
    const stamp=(!kart||state.cars[seat].finish!=null)?resultStamp(game):null;
    if(stamp)panel.append(stamp);
    const reel=resultMusic?.(tone,{stats:order.map(({name,value,car})=>
      [kart?(car.finish==null?'DNF':seconds(car.finish)):value+' pins',name])});
    if(reel)panel.append(reel);
    if(!kart)panel.append(h('div.frame-card',card.map((frame,i)=>h('div',h('small',i+1),h('b',frameText(frame)||'–')))));
    const list=h('ol');
    for(const [pos,{name,value,car,i}] of order.entries()){
      const gap=kart&&pos&&car.finish!=null?'+'+seconds(car.finish-order[0].car.finish):'';
      list.append(h('li',{dataset:{me:i===seat}},h('b',String(pos+1).padStart(2,'0')),h('span',name),
        h('small',gap),h('strong',kart?car.finish==null?'DNF':seconds(car.finish):value+' pins')));
    }
    panel.append(list,h('button.go',{type:'button',onclick:again},kart?'Race again':'Bowl again'));
    const offer=afterMatch(game,names.length>1&&state.mode==='multiplayer');
    if(offer)panel.append(offer);
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      panel.animate([{opacity:0,translate:'0 20px'},{opacity:1,translate:'0 0'}],{duration:350});
      for(const [i,row] of [...list.children].entries())row.animate([{opacity:0,translate:kart?'-60px 0':'0 -14px'},{opacity:1,translate:'0 0'}],{duration:330,delay:150+i*85,fill:'backwards'});
    }
    for(const item of scene.querySelectorAll('.race-tools,.sport-score,.sport-rack'))item.hidden=true;
    find('.sport-bottom').hidden=true;call.hidden=true;scene.append(panel);
  }
  let padAim=0,padHook=0,padGlyph=false;
  return {
    clearPad(){axis=0;held.delete('pad');armed=false;padGlyph=false;if(!kart)roll.onpointercancel();},
    gamepad(p){
      if(finished){if(p.press)again();else if(p.back)leave();return true;}
      if(p.back){leave();return true;}
      padGlyph=p.glyph;
      if(kart){
        axis=p.x;held.delete('pad');
        if(p.brake||p.held)held.set('pad',p.brake?'brake':'gas');
        if(p.down(3))find('.view').click();
        if(p.down(4))find('.reset').click();
      }else if(!roll.disabled){
        padAim+=p.x*p.dt*63;padHook-=p.y*p.dt*42;
        if(Math.abs(padAim)>=1||Math.abs(padHook)>=1){
          aim.aim=clamp(aim.aim+Math.trunc(padAim),70);aim.hook=clamp(aim.hook+Math.trunc(padHook),40);
          padAim%=1;padHook%=1;line();
        }
        if(p.press)charging=performance.now();
        if(p.release)roll.onpointerup();
      }
      return true;
    },
    update(view,index,players,people){
      ids=people;
      if(!kart&&state?.revision!==view.revision)before=state;
      if(!kart&&names&&names.length!==players.length){before=null;release=-Infinity;}
      state=kart?view:structuredClone(view);seat=index;names=players;updated=performance.now();

      if(!kart&&view.last&&revision!==view.revision){
        revision=view.revision;release=updated;hit=false;announced=false;awaiting=0;
        released=swept=false;
      }
    },
    render(renderer,dt){
      const now=performance.now(),age=Math.min(.14,(now-updated)/1000),elapsed=(now-release)/1000;
      if(!kart&&charging!==null&&(state.turn!==seat||finished))roll.onpointercancel();
      const busy=!kart&&state.last&&elapsed*1000<state.last.duration;
      if(kart&&state.cars[seat]?.finish!=null&&flagAt==null){
        flagAt=now;pulse('home');bus?.()?.callGame?.('kart-finish');
      }
      const rollout=flagAt===undefined?0:Math.max(0,1-(now-flagAt)/3200);
      if(!finished&&state.winner!==null&&!busy&&!rollout)finish();
      if(!kart&&charging!==null){
        aim.power=Math.round(30+70*(1-Math.abs(((now-charging)/880)%2-1)));
        roll.textContent=aim.power+'%';
      }
      let command;
      if(kart&&!finished){
        command=input(now);
        const c=state.cars[seat],time=state.elapsed+age*1000;
        const count=Math.max(0,Math.ceil(-time/1000));
        if(beep!==count){beep=count;fx.note(count?460:960,count?460:960,.28,.08);}
        if(c.impact&&impact!==c.impact){impact=c.impact;fx.play('kart-bump',.66);}
        fx.motor(c.finish==null?c:{...c,v:c.v*rollout,gas:false});
        if(now>=nextHud||count!==lastCount){
          lastCount=count;
          nextHud=now+80;
          map.update(state.cars,seat);
          reset.hidden=c.v>1.9||count>0;
          const order=standings(),rank=order.findIndex(r=>r.i===seat)+1;
          stage.textContent='Lap '+Math.max(1,Math.min(state.laps,Math.floor(c.s/lapLength)+1))+' / '+state.laps+'  ·  '+seconds(c.finish??time);
          score.textContent=(names.length>1?rank+' / '+names.length+'   ·   ':'')+Math.round(c.v*3.6)+' km/h';
          call.textContent=c.finish!==null?'Finished · '+seconds(c.finish):count>3?'':count||(time<900?'GO!':c.surface==='gravel'?'Gravel':'');
          help.textContent=c.finish!==null?'Waiting for racers':state.deadline-time<20000?Math.ceil((state.deadline-time)/1000)+' seconds left':c.v<2?padGlyph?'Steer L · '+padGlyph(7)+' gas · '+padGlyph(6)+' brake · '+padGlyph(3)+' camera':touch?(auto?'Tap Gas once · Slide to steer':'Hold Gas · Slide to steer'):'WASD or arrows · Space to brake · C for camera':'';
        }
      }else if(!kart&&!finished){
        const who=busy?state.last.seat:state.turn;
        const mine=who===seat;
        stage.textContent='Frame '+((busy?state.last.frame:state.frame)+1)+' / 10  ·  '+(mine?'You':names[who]);
        const settled=busy&&hit&&elapsed>delivery+(18.29-.19)/(5+state.last.power*.055)+.47;
        const display=busy&&!settled&&before?before:state;
        const card=display.cards[who];
        rack.hidden=!!busy||!mine;
        if(!rack.hidden&&lastMask!==state.mask){
          lastMask=state.mask;
          rack.setAttribute('aria-label','Standing pins '+[...rack.querySelectorAll('i')].flatMap((dot,i)=>{
            dot.classList.toggle('down',!(state.mask&(1<<i)));
            return state.mask&(1<<i)?[i+1]:[];
          }).join(', '));
        }
        score.textContent=names.map((name,i)=>(i===seat?'You':name)+' '+display.score[i]).join('   ·   ')+'\n'+card.map(f=>frameText(f)||'·').join('  |  ');
        if(busy&&!hit&&elapsed>=delivery){
          if(!released){fx.play('lane-release',.54);released=true;}
          fx.roll(state.last.power);
        }
        if(!busy)fx.stop();
        if(busy&&hit&&!swept&&elapsed>state.last.duration/1000-.86){swept=true;fx.play('lane-sweep',.29);}
        if(busy&&!hit&&elapsed>=delivery+(18.29-.19)/(5+state.last.power*.055)){
          hit=true;
          fx.hit(state.last);
          if(mine&&state.last.label!=='Gutter'&&state.last.label!=='No pins')pulse('score');
        }
        if(settled&&!announced){
          announced=true;
          strikeRun=0;
          for(const n of state.cards[who].flat().reverse()){
            if(n!==10)break;
            strikeRun++;
          }
          if(state.last.label==='Strike!'||state.last.label==='Spare!'){
            const strike=state.last.label==='Strike!';
            const line=!strike?'spare':strikeRun===3?'turkey':strikeRun===2?'double':'strike';
            bus?.()?.feedback?.('strike',{step:strike?strikeRun+1:1,finish:strike,call:'bowling-'+line});
            if(mine&&strike)pulse('home');
          }
        }
        call.textContent=settled?(strikeRun===3?'Turkey!':strikeRun===2?'Double!':state.last.label):'';
        help.textContent=busy?'':mine?(padGlyph?'Left stick aim / hook · Hold '+padGlyph(7)+' and release':touch?'Slide to aim · Flick up or hold Roll':'← → aim · ↑ ↓ hook · Hold Roll for power · Space to bowl'):names[who]+' is lining up';
        keys.hidden=!!busy||!mine;roll.disabled=keys.hidden||now<awaiting;
      }
      ground.play({state,seat,age,aim,elapsed,ids,names,angle,command,now});
      return true;
    },
    dispose(){abort.abort();fx.stop();ground.clear();delete dialog.dataset.sport;dialog.replaceChildren();},
  };
}
