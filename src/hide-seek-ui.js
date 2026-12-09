import * as THREE from 'three';
import { gameLobby,resultAction, resultPresenter } from './match-presentation.js';
import { h } from './business/kit.js';
import { activityInvite,recreationHeader } from './terrace-ui.js';
import { hideGate,hideRoles,hideTime,huntBounds,huntProps,nearHideGate,seekCapacity,seekTime } from './hide-seek-layout.js';
import './hide-seek-ui.css';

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
  // Closed gates mark the two ends of the match without changing the public market.
  for(const [x,z,w] of [[24,24.14,19],[25.55,55.12,22.1]]){
    box(x,.96,z,w,.145,.10,'#a35c30');
    for(let dx=-w/2+.6;dx<w/2;dx+=2.2){
      box(x+dx,.62,z,.115,1.24,.13,'#484e43');
      box(x+dx,1.27,z,.13,.069,.14,'#e8be75');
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

export function createHideSeekUI({button,dialog,hud,blind,player,send,room,onOpen,onClose,canOpen,place,transition,noise,crouch,resultMusic,cue}){
  const result=resultPresenter(resultMusic);
  const placements=new Map();
  let state=null,lobby=null,connected=false,tagReady=false,offset=0,message='',tab='play',rankRole='seeker',board=null,boardTimer;
  let applyMarket;
  const countdown=h('time'),roleLabel=h('span.seek-role'), remaining=h('span.seek-count');
  const timeline=h('div.seek-time-track',{'aria-hidden':'true'},h('i'));
  const tagButton=h('button.seek-tag',{type:'button',onclick:tag},'Tag');
  const crouchButton=h('button.seek-crouch',{type:'button',onclick:()=>crouch()},'Crouch');
  const options=h('button.seek-options',{type:'button',onclick:open,'aria-label':'Hide & Seek options'},'⋯');
  crouchButton.setAttribute('aria-pressed','false');
  hud.append(h('div.seek-status',roleLabel,countdown,remaining,options,timeline),h('div.seek-controls',crouchButton,tagButton));
  const request=(event,fields={})=>send({t:'seek-'+event,...fields});
  const active=()=>state?.phase==='hiding'||state?.phase==='seeking';
  const watching=()=>active()&&state.role==='watching';
  const locked=()=>watching()||state?.phase==='hiding'&&state.role==='seeker';
  const near=()=>nearHideGate(player.x,player.z,player.y);
  function tag(){if(state?.phase==='seeking'&&state.role==='seeker'&&tagReady)request('tag');}
  function rank(){
    board=null;clearTimeout(boardTimer);
    if(connected)boardTimer=setTimeout(()=>request('board',{role:rankRole}),160);
    draw();
  }
  function selectTab(next){tab=next;if(next==='rank')rank();else draw();}
  function rankView(){
    return h('div.rec-content',
      h('div.park-filter', hideRoles.map(role=>h('button',{type:'button','aria-pressed':rankRole===role,onclick:()=>{rankRole=role;rank();}},label[role]))),
      h('p.rec-muted',!connected?'Join the shared street to see rankings.':board?'Accra · Week of '+board.week:'Loading standings…'),
      board?.city.length?h('ol.park-rank-list',board.city.map(row=>
        h('li',h('span','#'+row.rank+' '+row.names[0]),h('b',row.points+' pts')))):
        board?h('p','No completed rounds in this role this week.'):null);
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
        title:state.result?.winner?(won?'Victory':'Defeat'):'Round ended',detail:copy,ranked:Boolean(state.result?.winner),
        stats:state.result?.winner?[[`${state.result.tagged}/${state.result.hunted}`,'Hiders tagged'],[label[state.role],'Your role']]:[],
        board:finish,rank:finish?.placement,actions:[
          state.host?resultAction('Next round','replay',()=>request('start'),true,state.total<2):null,
          resultAction('Rankings','ranks',()=>{rankRole=state.role;selectTab('rank');}),resultAction('Leave lobby','back',()=>request('leave'))]});
    }
    if(state?.phase==='lobby')return h('div.rec-content',
      h('div.rec-turn',h('strong','Players ready'),h('span',`${state.total}/${seekCapacity}`)),
      h('ol.rec-players',state.names.map(name=>h('li',name))),
      activityInvite(room(),hideGate.id,'Hide & Seek room invite'),
      state.host?action('Start round',()=>request('start'),true,state.total<2):h('p.rec-muted','Wait for the host to start.'),
      action('Leave lobby',()=>request('leave')));
    const running=lobby?.phase==='hiding'||lobby?.phase==='seeking';
    return gameLobby({game:'seek',detail:running?'A round is in progress.':'Find cover in Market Lane. The seeker has three minutes.',
      connected,board,mode:`${label[rankRole]} standings`,
      primary:action(lobby&&!running?'Join lobby':'Gather players',()=>request('join'),true,!connected||!near()||running),
      invite:connected?activityInvite(room(),hideGate.id,'Hide & Seek invite link'):null,
      rankings:action('Full standings',()=>selectTab('rank'))});
  }
  function draw(){
    if(!dialog.open)return;
    dialog.replaceChildren(recreationHeader(dialog,'Market Lane · After closing','Hide & Seek','seek-title'),
      h('nav.park-filter.park-event-tabs',[['play','Play'],['rank','Rankings'],['rules','Rules']].map(([id,text])=>
        h('button',{type:'button','aria-pressed':tab===id,onclick:()=>selectTab(id)},text))),
      tab==='rank'?rankView():tab==='rules'?h('div.rec-content',
        h('p','Hiders get 35 seconds to find cover. Press C or tap Crouch to fit beneath the folding table.'),
        h('p','The seeker has 3 minutes. When you are close and have a clear view, press E or tap Tag.'),
        h('p','Tagged players follow the seeker. Voice is kept within each role during play.')):lobbyView(),
      h('footer.rec-footer',h('span',{role:'status'},message)));
  }
  function open(){
    if(dialog.open||!canOpen())return;
    tab='play';onOpen();dialog.showModal();draw();dialog.querySelector('h1')?.focus();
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
    crouchButton.hidden=!active()||locked();
  }
  button.onclick=open;
  dialog.addEventListener('close',onClose);
  return {
    active,watching,locked,tag,blocksVoice:()=>state?.phase==='hiding'&&state.role==='seeker',
    seeker:()=>state?.hunter,
    interact(){if(active())tag();else if(!button.hidden)open();},
    mount(scene,world,physics){applyMarket=marketProps(scene,world,physics);},
    update(){
      button.hidden=active()||!near();
      if(!active())return;
      const left=state.until-(Date.now()+offset);
      const seconds=Math.max(0,Math.ceil(left/1000));
      const time=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
      if(countdown.textContent!==time)countdown.textContent=time;
      const progress=Math.min(1,Math.max(0,left/(state.phase==='hiding'?hideTime:seekTime))).toFixed(3);
      if(timeline.style.getPropertyValue('--seek-time')!==progress)timeline.style.setProperty('--seek-time',progress);
      const cue=state.phase==='hiding'?(state.role==='hider'?'Find cover':'Wait here'):
        state.remaining+` hider${state.remaining===1?'':'s'} left`;
      if(remaining.textContent!==cue)remaining.textContent=cue;
      const pressed=crouchButton.getAttribute('aria-pressed')==='true',low=Boolean(player.crouched);
      if(pressed!==low){crouchButton.setAttribute('aria-pressed',low?'true':'false');crouchButton.textContent=low?'Stand':'Crouch';}
    },
    receive(event){
      if(event.t==='seek-place')return place(event.x,event.z,event.spawn);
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
