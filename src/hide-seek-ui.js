import {teach} from './first-play.js';
import * as THREE from 'three';
import { gameLobby,resultAction, resultPresenter } from './match-presentation.js';
import { h } from './business/kit.js';
import { activityInvite,recreationHeader } from './terrace-ui.js';
import { monsters,hideGate,hideRoles,hideTime,huntBounds,huntProps,nearHideGate,seekCapacity,seekTime } from './hide-seek-layout.js';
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
  let applyMarket,choice='animal',trail,trailAt=0,signal='';
  const warning=h('span.seek-warning',{'aria-live':'polite'});
  const power=h('button.seek-tag',{type:'button',onclick:()=>request('power')});
  const sit=h('button',{type:'button',onclick:()=>pose('sit')},'Sit');
  const lie=h('button',{type:'button',onclick:()=>pose('lie')},'Lie down');
  const hunter=(id=state?.self)=>{
    if(!active())return;
    const item=state.hunters?.find(h=>h.id===id);
    if(!item)return;
    const time=Date.now()+offset;
    return {...item,powered:time>=item.powerAt&&time<item.powerUntil};
  };
  const countdown=h('time'),roleLabel=h('span.seek-role'), remaining=h('span.seek-count');
  const timeline=h('div.seek-time-track',{'aria-hidden':'true'},h('i'));
  const tagButton=h('button.seek-tag',{type:'button',onclick:tag},'Tag');
  const crouchButton=h('button.seek-crouch',{type:'button',onclick:()=>crouch()},'Crouch');
  const options=h('button.seek-options',{type:'button',onclick:open,'aria-label':'Hide & Seek options'},'⋯');
  crouchButton.setAttribute('aria-pressed','false');
  hud.append(h('div.seek-status',roleLabel,countdown,remaining,options,timeline),warning,h('div.seek-controls',crouchButton,sit,lie,power,tagButton));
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
        title:state.result?.winner?(won?'Victory':'Defeat'):'Round ended',detail:copy,ranked:!state.practice&&Boolean(state.result?.winner),
        stats:state.result?.winner?[[`${state.result.tagged}/${state.result.hunted}`,'Hiders tagged'],[label[state.role],'Your role']]:[],
        board:finish,rank:finish?.placement,actions:[
          state.host?resultAction('Next round','replay',()=>request('start'),true,state.total<2):null,
          resultAction('Rankings','ranks',()=>{rankRole=state.role;selectTab('rank');}),resultAction('Leave lobby','back',()=>request('leave'))]});
    }
    if(state?.phase==='lobby')return h('div.rec-content',
      h('div.rec-turn',h('strong','Players ready'),h('span',`${state.total}/${seekCapacity}`)),
      h('ol.rec-players',state.names.map(name=>h('li',name))),
      h('strong','If you become a seeker'),
      h('div.park-filter',Object.entries({animal:{name:'Assign animal'},...monsters}).map(([kind,m])=>h('button',{type:'button','aria-pressed':choice===kind,
        onclick:()=>{choice=kind;request('creature',{kind});draw();}},m.name))),
      h('p.rec-muted',{animal:'Get Ironclaw or Nightweaver when it’s your turn to hunt. Teams split the two forms when possible.',
        crab:'A giant crab. Pincer extends your reach for a short sprint. You still need clear sight.',
        spider:'A giant spider. Skitter closes ground in a fast burst after a short warning.',
        widow:'The bells fall silent before a three-second sprint.',porter:'Lantern light extends your tag range with a clear view.',echo:'A short lunge closes the gap after a warning.'}[choice]),
      activityInvite(room(),hideGate.id,'After Dark room invite'),
      state.host?action('Start round',()=>request('start'),true,state.total<2):h('p.rec-muted','Wait for the host to start.'),
      action('Leave lobby',()=>request('leave')));
    const running=lobby?.phase==='hiding'||lobby?.phase==='seeking';
    return gameLobby({game:'seek',detail:running?'Another hunt is live. Gather a separate party.':'One life. Play with friends or practise against NPCs without affecting rankings.',
      connected,board,mode:`${label[rankRole]} standings`,
      primary:action(lobby&&!running?'Join lobby':'Gather players',()=>{request('join');request('creature',{kind:choice});},true,!connected||!near()),
      secondary:[action('Hunt 3 NPCs',()=>request('practice',{role:'seeker',kind:choice}),false,!connected||!near()),
        action('Hide from an NPC',()=>request('practice',{role:'hider'}),false,!connected||!near())],
      invite:connected?activityInvite(room(),hideGate.id,'Hide & Seek invite link'):null,
      rankings:action('Full standings',()=>selectTab('rank'))});
  }
  function draw(){
    if(!dialog.open)return;
    dialog.replaceChildren(recreationHeader(dialog,'Sunset Arena · Hide & Seek','After Dark','seek-title'),
      h('nav.park-filter.park-event-tabs',[['play','Play'],['rank','Rankings'],['rules','Rules']].map(([id,text])=>
        h('button',{type:'button','aria-pressed':tab===id,onclick:()=>selectTab(id)},text))),
      tab==='rank'?rankView():tab==='rules'?h('div.rec-content',
        h('p','Hiders have 55 seconds to scatter. Crouch for quiet steps, sit or lie down in cover. Move to stand.'),
        h('p','Seekers have five minutes. Five or more players get two seekers. Follow the trail, use your power and press E to tag with a clear view.'),
        h('p','Caught players watch on a four-second delay with voice off. Survive until time runs out.')):lobbyView(),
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
    power.hidden=!active()||locked()||state.role!=='seeker';
    if(!previous){trail=null;trailAt=0;warning.textContent='';}
    if(!active())signal='';
  }
  button.onclick=open;
  dialog.addEventListener('close',onClose);
  return {
    active,watching,locked,tag,hunter,options:open,blocksVoice:()=>locked(),
    pace(){const h=hunter();return h?(h.powered?monsters[h.creature].speed:6.1):0;},
    ability(){if(!power.hidden&&!power.disabled)request('power');},
    teammate:id=>active()&&!watching()&&Boolean(hunter(id))===(state.role==='seeker'),
    seeker:()=>state?.hunter,
    interact(){if(active())tag();else if(!button.hidden)open();},
    mount(scene,world,physics){applyMarket=marketProps(scene,world,physics);},
    update(){
      button.hidden=active()||!near();
      if(!active()){
        if(!button.hidden){
          const txt='After Dark'+(lobby?.phase==='lobby'?' · '+lobby.seats+'/'+seekCapacity:'');
          if(button.lastElementChild.textContent!==txt)button.lastElementChild.textContent=txt;
        }
        return;
      }
      const now=Date.now()+offset,me=hunter();
      if(me){
        const spec=monsters[me.creature],cd=Math.ceil(((me.powerAt||0)-spec.delay+spec.cooldown-now)/1000);
        const title=cd>0?spec.power+' · '+cd+'s':spec.power+'  [F]';
        if(power.textContent!==title)power.textContent=title;
        power.disabled=cd>0;
        if(roleLabel.textContent!==spec.name)roleLabel.textContent=spec.name;
      }
      const alert=state.hunters?.find(h=>now<h.powerAt);
      let text=watching()?'Delayed view · 4s':alert?monsters[alert.creature].name+' · '+monsters[alert.creature].power+' incoming':'';
      if(me&&!text&&now<trailAt){
        const delta=trail.bearing*Math.PI/4-player.yaw;
        text=(trail.near?'Nearby  ':'Trail  ')+['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(delta*4/Math.PI)+8)%8];
      }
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
      if(event.t==='seek-trail'){trail=event;trailAt=Date.now()+offset+4800;return;}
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
