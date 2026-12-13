import {teach} from './first-play.js';
import * as THREE from 'three';
import { gameLobby,resultAction, resultPresenter } from './match-presentation.js';
import { h } from './business/kit.js';
import { activityInvite,recreationHeader } from './terrace-ui.js';
import {contactEffect} from './hunter-contact.js';
import { captures,wallRun,wallFrame,monsters,hideGate,hideRoles,hideTime,huntBounds,huntProps,nearHideGate,seekCapacity,seekTime } from './hide-seek-layout.js';
import './hide-seek-ui.css';
import crab from './assets/hunters/ironclaw.webp';
import spider from './assets/hunters/nightweaver.webp';
import octopus from './assets/hunters/undertow.webp';
const portraits={crab,spider,octopus};

const action=(text,onclick,primary=false,disabled=false)=>h('button',{type:'button',className:primary?'rec-primary':'rec-control',onclick,disabled},text);
const label={seeker:'Seeker',hider:'Hider',watching:'Spectating'};

function marketProps(scene,world,physics){
  const group=new THREE.Group(), layout=[...huntProps.map(({box})=>box),...huntBounds];
  scene.add(group);
  const enable=physics.switchableObstacles(layout);
  const walls=layout.map(([x,z,w,d,y,top])=>new THREE.Box3(new THREE.Vector3(x-w/2,y,z-d/2),new THREE.Vector3(x+w/2,top,z+d/2)));
  const palette={crate:'#815332',stall:'#64544b',screen:'#4d6461',leg:'#3f4d48'};
  const materials=new Map();
  const get=color=>{
    if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.85}));
    return materials.get(color);
  };
  function box(x,y,z,w,h,d,color,pieces=group){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),get(color));
    mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;pieces.add(mesh);
  }
  for(const {kind,box:[x,z,w,d,y,top]} of huntProps){
    box(x,(y+top)/2,z,w,top-y,d,palette[kind]);
    if(kind==='crate'||kind==='screen'){
      for(let height=y+.15;height<top-.08;height+=.18)
        for(const side of [-1,1])box(x,height,z+side*(d/2+.006),w*.99,.015,.013,kind==='crate'?'#573a29':'#364c49');
      for(const side of [-1,1]){
        box(x+side*(w/2-.039),(y+top)/2,z,.076,top-y,d+.027,kind==='crate'?'#9b7149':'#6c7364');
        box(x,.087,z+side*(d/2+.02),w,.065,.066,'#423f38');
      }
    }
  }
  for(const [x,z] of [[19.4,28.2],[28.1,34.8],[25.9,44.3],[24.1,52.5]]){
    const lamp=new THREE.PointLight(0xffc589,19,7,1.8);
    lamp.position.set(x,2.32,z);group.add(lamp);
  }
  group.visible=false;
  return active=>{
    if(group.visible===active)return;
    group.visible=active;enable(active);
    if(active)world.walls.push(...walls);
    else for(const wall of walls){const index=world.walls.indexOf(wall);if(index>=0)world.walls.splice(index,1);}
  };
}

export function createHideSeekUI({button,dialog,hud,blind,player,send,room,onOpen,onClose,canOpen,place,transition,noise,crouch,pose,resultMusic,cue}){
  const result=resultPresenter(resultMusic);
  const placements=new Map();
  let state=null,lobby=null,connected=false,tagReady=false,offset=0,message='',tab='play',rankRole='seeker',board=null,boardTimer;
  const featured=new URLSearchParams(location.search).get('hunter');
  let applyMarket,choice=Object.hasOwn(monsters,featured)?featured:'animal',trail,trailAt=0,signal='';
  const edge=h('div.hunt-edge',{'aria-hidden':'true',hidden:true});
  document.body.append(edge);
  let fx,nextPulse=0,urgent='',urgentUntil=0;
  function pulse(now,me){
    const visible=state.phase==='seeking'&&!watching()&&now<trailAt&&trail?.band!=null;
    edge.hidden=!visible;
    if(!visible)return '';
    const d=trail.bearing*Math.PI/4-player.yaw;
    const dir=(Math.round(d*4/Math.PI)%8+8)%8;
    const {band}=trail;
    const key=[dir,band,!!me].join('.');
    if(edge.dataset.side!==key){
      edge.dataset.side=key;
      const a=dir*Math.PI/4,s=50/Math.max(Math.abs(Math.sin(a)),Math.abs(Math.cos(a)));
      edge.style.setProperty('--hx',50+s*Math.sin(a)+'%');
      edge.style.setProperty('--hy',50-s*Math.cos(a)+'%');
      edge.style.setProperty('--hz',(.30+band*.12).toFixed(2));
      edge.style.animationDuration=[1300,1050,810,660,520][band]+'ms';
    }
    if(now>=nextPulse&&!dialog.open&&!document.hidden){
      cue?.(me?'seek-signal-'+band:'seek-danger');
      nextPulse=now+[1140,880,650,490,350][band];
    }
    const level=trail.vertical>0?' · Above':trail.vertical<0?' · Below':'';
    return (me?(trail.close?'In sight':trail.near?'Nearby':'Signal'):'Hunter close')+'  '+['↑','↗','→','↘','↓','↙','←','↖'][dir]+level;
  }
  const warning=h('span.seek-warning',{'aria-live':'polite'});
  const power=h('button.seek-tag',{type:'button',onclick:()=>request('power')});
  let run=null,rally=null,callReady=0,climbReady=0;
  const climb=h('button',{type:'button',onclick:()=>request('climb')},'Climb');
  const call=h('button',{type:'button',onclick:()=>request('rally')},'Rally');
  climb.hidden=call.hidden=true;
  const sit=h('button',{type:'button',onclick:()=>pose('sit')},'Sit');
  const lie=h('button',{type:'button',onclick:()=>pose('lie')},'Lie down');
  const hunter=(id=state?.self)=>{
    if(!active())return;
    const item=state.hunters?.find(h=>h.id===id);
    if(!item)return;
    const time=Date.now()+offset;
    return {...item,wall:id===state.self&&run?wallFrame(run,time):null,powered:time>=item.powerAt&&time<item.powerUntil};
  };
  const countdown=h('time'),roleLabel=h('span.seek-role'), remaining=h('span.seek-count');
  const timeline=h('div.seek-time-track',{'aria-hidden':'true'},h('i'));
  const tagButton=h('button.seek-tag.seek-capture',{type:'button',onclick:tag},'Tag');
  const crouchButton=h('button.seek-crouch',{type:'button',onclick:()=>crouch()},'Crouch');
  const options=h('button.seek-options',{type:'button',onclick:open,'aria-label':'City Hunter options'},'⋯');
  crouchButton.setAttribute('aria-pressed','false');
  hud.append(h('div.seek-status',roleLabel,countdown,remaining,options,timeline),warning,h('div.seek-controls',crouchButton,sit,lie,climb,call,power,tagButton));
  const request=(event,fields={})=>send({t:'seek-'+event,...fields});
  const active=()=>state?.phase==='hiding'||state?.phase==='seeking';
  const watching=()=>active()&&state.role==='watching';
  const locked=()=>!!run||watching()||state?.phase==='hiding'&&state.role==='seeker';
  const near=()=>nearHideGate(player.x,player.z,player.y);
  const touch=matchMedia('(pointer:coarse)').matches;
  function tag(){if(state?.phase==='seeking'&&state.role==='seeker'&&tagReady)request('tag');}
  function rank(){
    board=null;clearTimeout(boardTimer);
    if(connected)boardTimer=setTimeout(()=>request('board',{role:rankRole}),160);
    draw();
  }
  function selectTab(next){tab=next;if(next==='rank')rank();else draw();}
  function rankView(){
    return h('div.rec-content',
      h('div.park-filter', hideRoles.map(role=>h('button',{type:'button','aria-pressed':String(rankRole===role),onclick:()=>{rankRole=role;rank();}},label[role]))),
      h('p.rec-muted',!connected?'Join the shared street to see rankings.':board?'Week of '+board.week:'Loading standings…'),
      board?.city.length?h('ol.park-rank-list',board.city.map(row=>
        h('li',h('span','#'+row.rank+' '+row.names[0]),h('b',row.points+' pts')))):
        board?h('p','No completed rounds in this role this week.'):null);
  }
  function chooseHunter(inLobby=false){
    function pick(kind){
      choice=kind;
      if(inLobby)request('creature',{kind});
      const panel=dialog.querySelector('.seek-choose');
      panel.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===kind)));
      panel.querySelector('p').textContent=description();
    }
    function description(){
      const m=monsters[choice];
      return m?m.animal+' · '+m.power+' — '+m.tip:'The city will assign a crab, spider or octopus.';
    }
    const option=kind=>({type:'button',dataset:{kind},'aria-pressed':String(choice===kind),onclick:()=>pick(kind)});
    return h('div.seek-choose',
      h('div.seek-pick-head',h('strong',inLobby?'When you seek':'Pick your hunter'),h('button',option('animal'),'Surprise me')),
      h('div.seek-cast',Object.entries(monsters).map(([kind,m])=>
        h('button',option(kind),h('img',{src:portraits[kind],alt:'',width:170,height:123}),m.name))),
      h('p.rec-muted',{'aria-live':'polite'},description()));
  }
  function overview(){
    return h('div.rec-content.seek-guide',
      h('h3','One team hides. The other becomes giants.'),
      h('p','Meet under the Sunset Arena arch or use the Market Lane sign. Gather 2–8 players in one room. The host starts as the first seeker. Five or more players get two. Roles rotate each round.'),
      h('h3','55 seconds to disappear'),
      h('p','Run for cover while seekers wait. Crouch with C for quieter steps. Sit or lie down to stay low, then move to get up. Watch for power warnings and break sight behind solid cover.'),
      h('h3','Five minutes to find everyone'),
      h('p','Search the whole city. Start with a district clue. Within 48 m, follow the red edge and faster beeps. With a clear path, tap the capture button, E or Cross. The spider casts a web, the octopus reaches out and the crab snaps. Use F or Square for your speed or reach power.'),
      Object.entries(monsters).map(([kind,m])=>h('section',h('img',{src:portraits[kind],alt:'',width:98,height:71}),h('div',h('strong',m.name+' · '+m.animal),h('p',m.power+' — '+m.tip)))),
      h('h3','The walls are a shortcut'),
      h('p','Near a clear outside wall at Sunset Arena, the mall or on the high street, tap Climb (Q or Triangle). You’ll cross to the far end and land automatically. You can’t tag until you land. Indoors you shrink and have less reach.'),
      h('p','Hiders hear a heartbeat within 24 m. If the hunter strikes, dodge sideways or get behind cover. Direct contact is instant. Use Rally (R or R1) to call the other seeker towards you. Only your teammate hears the call.'),
      h('h3','One life each'),
      h('p','Tag every hider to win. One survivor at the buzzer wins for all hiders. Caught players watch four seconds behind with voice muted.'),
      h('p','Solo practice is unranked. Hunt three NPCs after a short countdown or take 18 seconds to hide from a single NPC.'));
  }
  function lobbyView(){
    if(active())return h('div.rec-content',
      h('p',watching()?'Watch the seeker until the round ends.':'The round continues while this panel is open.'),
      action('Back to round',()=>dialog.close(),true), action('Leave round',()=>{request('leave');dialog.close();}));
    if(state?.phase==='finished'){
      const copy=state.result?.winner==='seeker'?'The seeker found everyone.':state.result?.winner==='hiders'?
        'The hiders held out.':state.result?.reason||'Round ended.';
      const won=state.result?.winner===(state.role==='seeker'?'seeker':'hiders');
      const finish=placements.get(state.role);
      return result(state,{game:state.result?.winner?'hide_and_seek':null,tone:state.result?.winner?(won?'win':'loss'):'draw',
        title:state.result?.winner?(won?'Victory':'Defeat'):'Round ended',detail:copy,ranked:!state.practice&&Boolean(state.result?.winner),
        stats:state.result?.winner?[[`${state.result.tagged}/${state.result.hunted}`,'Hiders tagged'],[label[state.role],'Your role']]:[],
        board:finish,rank:finish?.placement,actions:[
          state.host?resultAction('Next round','replay',()=>request('start'),true,state.total<2):null,
          resultAction('Rankings','ranks',()=>{rankRole=state.role;selectTab('rank');}),resultAction('Leave lobby','back',()=>request('leave'))]});
    }
    if(state?.phase==='lobby')return h('div.rec-content',
      h('div.rec-turn',h('strong','Players ready'),h('span',`${state.total}/${seekCapacity}`)),
      h('ol.rec-players',state.names.map(name=>h('li',name))),
      chooseHunter(true),
      activityInvite(room(),hideGate.id,'City Hunter room invite'),
      state.host?action('Start round',()=>request('start'),true,state.total<2):h('p.rec-muted','Wait for the host to start.'),
      action('Leave lobby',()=>request('leave')));
    const running=lobby?.phase==='hiding'||lobby?.phase==='seeking';
    const view=gameLobby({game:'seek',detail:running?'Another hunt is live. Gather a separate party.':'You have 55 seconds. Then the walls start crawling.',
      connected,board,mode:`${label[rankRole]} standings`,
      primary:action(lobby&&!running?'Join lobby':'Gather players',()=>{request('join');request('creature',{kind:choice});},true,!connected||!near()),
      secondary:[action('Hunt 3 NPCs',()=>request('practice',{role:'seeker',kind:choice}),false,!connected||!near()),
        action('Hide from an NPC',()=>request('practice',{role:'hider',kind:choice}),false,!connected||!near())],
      invite:connected?activityInvite(room(),hideGate.id,'City Hunter invite link'):null,
      rankings:action('Full standings',()=>selectTab('rank'))});
    view.querySelector('.game-lobby-choices').before(chooseHunter());
    return view;
  }
  function draw(){
    if(!dialog.open)return;
    dialog.replaceChildren(recreationHeader(dialog,'Sunset Arena · Hide & Seek','City Hunter','seek-title'),
      h('nav.park-filter.park-event-tabs',[['play','Play'],['rank','Rankings'],['rules','How to play']].map(([id,text])=>
        h('button',{type:'button','aria-pressed':String(tab===id),onclick:()=>selectTab(id)},text))),
      tab==='rank'?rankView():tab==='rules'?overview():lobbyView(),
      h('footer.rec-footer',h('span',{role:'status'},message)));
  }
  function open(){
    if(dialog.open||!canOpen())return;
    tab='play';onOpen();dialog.showModal();draw();dialog.querySelector('h1')?.focus();
    if(!active()&&!state)teach('seek');
    if(connected){request('sync');if(!board)request('board',{role:rankRole});}
  }
  function setLive(previous){
    if(active()!==previous){
      document.documentElement.toggleAttribute('data-hide-seek',active());
      applyMarket?.(active());
      transition(active());
    }
    hud.hidden=!active();
    if(state)hud.dataset.phase=state.phase;
    blind.hidden=!(state?.phase==='hiding'&&state.role==='seeker');
    if(state)roleLabel.textContent=label[state.role];
    tagButton.hidden=!(active()&&state.role==='seeker'&&tagReady);
    sit.hidden=lie.hidden=crouchButton.hidden=!active()||locked()||state.role!=='hider';
    power.hidden=!active()||state.phase!=='seeking'||state.role!=='seeker';
    if(!previous||!active()||watching()){fx?.clear();edge.hidden=true;nextPulse=urgentUntil=0;trail=null;trailAt=0;warning.textContent='';}
    if(!active()){
      signal='';run=null;rally=null;callReady=climbReady=0;climb.hidden=call.hidden=true;
    }
  }
  button.onclick=open;
  dialog.addEventListener('close',onClose);
  return {
    active,watching,locked,tag,hunter,options:open,blocksVoice:()=>locked(),
    pace(){const h=hunter();return h?(h.powered?monsters[h.creature].speed:6.1):0;},
    climb(){if(!climb.hidden&&!climb.disabled)request('climb');},
    rally(){if(!call.hidden&&!call.disabled)request('rally');},
    ability(){if(!power.hidden&&!power.disabled)request('power');},
    teammate:id=>active()&&!watching()&&Boolean(hunter(id))===(state.role==='seeker'),
    seeker:()=>state?.hunter,
    interact(){if(active())tag();else if(!button.hidden)open();},
    mount(scene,world,physics){applyMarket=marketProps(scene,world,physics);fx=contactEffect(scene);},
    update(){
      button.hidden=active()||!near();
      if(!active()){
        if(!button.hidden){
          const txt='City Hunter'+(lobby?.phase==='lobby'?' · '+lobby.seats+'/'+seekCapacity:'');
          if(button.lastElementChild.textContent!==txt)button.lastElementChild.textContent=txt;
        }
        return;
      }
      const now=Date.now()+offset,me=hunter();
      fx?.update();
      if(me){
        const name=captures[me.creature].action;
        if(tagButton.dataset.action!==name){tagButton.dataset.action=name;tagButton.textContent=name;}
        const spec=monsters[me.creature],cd=Math.ceil(((me.powerAt||0)-spec.delay+spec.cooldown-now)/1000);
        const title=cd>0?spec.power+' · '+cd+'s':spec.power+(touch?'':'  [F]');
        if(power.textContent!==title)power.textContent=title;
        power.disabled=cd>0||!!run;
        const live=state.phase==='seeking';
        call.hidden=!live||state.hunters.length<2;
        call.disabled=now<callReady;
        const status=call.disabled?'Rally · '+Math.ceil((callReady-now)/1000)+'s':'Rally';
        if(call.dataset.status!==status){call.dataset.status=status;call.textContent=status;}
        climb.hidden=!live||!!run||!wallRun(player.x,player.y,player.z,now);
        climb.disabled=now<climbReady||now<me.powerUntil;
        if(run){
          const {x,y,z,yaw}=me.wall;place(x,z,false,y);player.facing=yaw;
        }
        if(roleLabel.textContent!==spec.name)roleLabel.textContent=spec.name;
      }
      const alert=state.hunters?.find(h=>now<h.powerAt);
      let text=watching()?'Delayed view · 4s':alert?monsters[alert.creature].name+' · '+monsters[alert.creature].power+' incoming':'';
      if(me&&run)text='Wall run · Tag on landing';
      if(me&&!run&&now<rally?.until){
        const d=rally.bearing*Math.PI/4-player.yaw;
        text=rally.sent?'Teammate called':'Rally  '+['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(d*4/Math.PI)+8)%8];
      }
      const direction=pulse(now,me);
      if(now<urgentUntil)text=urgent;
      if(!text)text=direction||(me&&trail?.zone&&now<trailAt?'Last signal · '+trail.zone:'');
      if(text!==warning.textContent)warning.textContent=text;
      const left=state.until-(Date.now()+offset);
      const seconds=Math.max(0,Math.ceil(left/1000));
      const time=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
      if(countdown.textContent!==time)countdown.textContent=time;
      const progress=Math.min(1,Math.max(0,left/(state.phase==='hiding'?(state.practice?(state.role==='seeker'?4100:18000):hideTime):seekTime))).toFixed(3);
      if(timeline.style.getPropertyValue('--seek-time')!==progress)timeline.style.setProperty('--seek-time',progress);
      const cue=state.phase==='hiding'?(state.role==='hider'?'Find cover':'Wait here'):
        state.remaining+` hider${state.remaining===1?'':'s'} left`;
      if(remaining.textContent!==cue)remaining.textContent=cue;
      const pressed=crouchButton.getAttribute('aria-pressed')==='true',low=Boolean(player.crouched);
      if(pressed!==low){crouchButton.setAttribute('aria-pressed',low?'true':'false');crouchButton.textContent=low?'Stand':'Crouch';}
    },
    receive(event){
      if(event.t==='seek-rally'&&hunter()){
        rally={...event,until:Date.now()+offset+(event.sent?1500:5000)};
        if(event.sent)callReady=Date.now()+offset+12000;else cue?.('hunter-call');
        return;
      }
      if(event.t==='seek-climb'&&hunter()){
        run=event.run;offset=event.time-Date.now();climbReady=run.end+4500;
        const f=wallFrame(run,run.start);
        player.yaw=f.yaw;player.pitch=.22;player.vx=player.vz=0;
        cue?.('hunter-climb');return;
      }
      if(event.t==='seek-place'&&(event.landed||event.spawn))run=null;
      if(event.t==='seek-trail'){
        if(active()&&!watching()){trail=event;trailAt=Date.now()+offset+(event.zone?4800:950);}
        return;
      }
      if(event.t==='seek-cast'){
        if(!active()||watching())return;
        fx?.start(event);
        cue?.({spider:'seek-web',crab:'seek-snap',octopus:'seek-grab'}[event.kind]);
        urgent=event.incoming?'Dodge! Break sight':captures[event.kind].action+'…';
        urgentUntil=Date.now()+offset+event.duration;
        return;
      }
      if(event.t==='seek-evaded'){urgent='Missed · Keep moving';urgentUntil=Date.now()+offset+1050;return;}
      if(event.t==='seek-place')return place(event.x,event.z,event.spawn,event.y??0);
      if(event.t==='seek-sound'){if(active())noise(event);return;}
      if(event.t==='seek-tag-ready'){tagReady=event.enabled;tagButton.hidden=!tagReady||!active();return;}
      if(event.t==='seek-lobby')lobby=event.info;
      if(event.t==='seek-note')message=event.reason;
      if(event.t==='seek-board'){
        if(event.mode===rankRole)board=event;
        if(event.saved!==undefined)placements.set(event.mode,event);
        if(event.saved===false)message='The ranking could not be saved.';
      }
      if(event.t==='seek-state'){
        const previous=active();
        if(state?.phase==='seeking'&&event.phase==='seeking'){
          if(state.role==='hider'&&event.role==='watching')cue?.('tagged');
          if(state.role==='seeker'&&event.remaining<state.remaining)cue?.('tag-hit');
        }
        if(event.phase!=='seeking')tagReady=false;
        if(event.phase==='hiding'&&!previous)placements.clear();
        state=event.phase==='idle'?null:event;
        const incoming=event.hunters?.find(h=>h.powerAt>event.time);
        if(incoming&&signal!==incoming.powerAt){signal=incoming.powerAt;cue?.('tagged');}
        if(event.time!==undefined)offset=event.time-Date.now();
        message=event.reason??'';
        setLive(previous);
        if(active()&&!previous&&dialog.open)dialog.close();
        if(event.phase==='finished'&&previous)open();
      }
      draw();
    },
    connection(ready){
      const previous=active();connected=ready;
      state=null;lobby=null;tagReady=false;
      if(previous)message='The room connection ended.';
      setLive(previous);
      if(ready)request('sync');
      draw();
    },
    info:()=>({state,lobby,connected,tagReady,board}),
  };
}
