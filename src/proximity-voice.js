import { iconButton, uiIcon } from './ui-icons.js';
import './proximity-voice.css';
import { onSoundLevels, setSoundLevel } from './sound-levels.js';
import { readVoicePreferences, saveVoicePreferences } from './voice-preferences.js';
import { api, h } from './business/kit.js';
import { voiceAccount, voiceSafety } from './voice-account.js';
import { feature, onFeaturesChanged } from './platform-features.js';
import { nearbyVoiceGain } from './voice-distance.js';

const reasons = ['Harassment', 'Hate speech', 'Threats', 'Disruptive audio', 'Other'];
const playerKey = 'tradecity.voice.player';
const AudioOutput = window.AudioContext ?? window.webkitAudioContext;
const touch = matchMedia('(pointer: coarse)');
function readSaved(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
const blockKey = 'tradecity.voice.blocks';

export function setupProximityVoice({ dialog, button, talkButton, speaker, player, send, positionOf, canTalk, onStatus }) {
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.has('voice')) {
    hash.delete('voice');
    history.replaceState(history.state, '', location.pathname + location.search + (hash.size ? '#' + hash : ''));
  }
  const blocks = new Set(readSaved(blockKey, []));
  const muted = new Set(), peers = new Map();
  const contacts = new Map(readSaved('tradecity.voice.contacts', []));
  let people=[];
  const preferences = readVoicePreferences();
  let { audience, mode } = preferences;
  let volume = preferences.volume / 100;
  let capable = false, myId, ice, context, mic, pendingMic, micRevision=0;
  let speaking=false, wanted=preferences.enabled, joinTimer, nearby=[];
  let restoreMic=wanted, restoreNotice=wanted, welcomeRevision=0, lastMeter=0;
  let audibleTalkers = new Set();
  let openMic=false, padHeld=false, localSource, localMeter, localUntil=0;
  const localSamples=new Float32Array(256);
  const toggleMode=()=>mode==='tap'||mode==='open';
  let openedFromActivation=false, speakerKey='';
  let accountRequired=false, identity, checkingAccount=false, signInBlock;
  let note = '', reportTarget;

  const element = (tag, label, className) => {
    const el = document.createElement(tag);
    if (label) el.textContent = label;
    if (className) el.className = className;
    return el;
  };
  function action(label, run, className = '', icon, compact = false) {
    const el = element('button', label, className);
    el.type = 'button';
    el.onclick = run;
    if (compact) iconButton(el,icon,label);
    else if (icon) el.replaceChildren(uiIcon(icon),element('span',label));
    return el;
  }
  const heading = h('h2',{id:'nearby-voice-title',tabIndex:-1},'Nearby voice');
  const close = action('Close nearby voice', () => dialog.close(), 'voice-close', 'close', true);
  const header = element('header', '', 'voice-header');
  const badge = element('span', 'Off', 'voice-state');
  badge.setAttribute('role', 'status');
  header.append(h('div.voice-heading',h('span.voice-heading-mark',uiIcon('waves')),heading),badge,close);
  const message = element('p', '', 'voice-message');
  message.setAttribute('role', 'status');
  const controls = element('div', '', 'voice-controls');
  const list = element('div', '', 'voice-list');
  const footer=element('footer','','voice-footer');
  const peopleCount=element('span','','voice-people-count');
  const nearbySection=h('details.voice-nearby',h('summary',uiIcon('nearby'),h('span','Nearby players'),peopleCount,uiIcon('chevron')),list);
  const audienceOptions=options('audience','Audience',[
    ['all','Anyone nearby','nearby'],['friends','Friends only','friends'],
  ],audience);
  const modeOptions=options('microphone','Microphone',[
    ['hold','Hold','push-to-talk','Hold to talk'],['open','Open mic','mic'],
    ['tap','Toggle','toggle','Tap to toggle'],['off','Listen','headphones','Listen only'],
  ],mode);
  const volumeInput=element('input');
  Object.assign(volumeInput,{type:'range',min:0,max:100,value:Math.round(volume*100)});
  volumeInput.dataset.padStep='5';
  const modeHelp=element('small','','voice-help');
  const resume=action('Resume audio', ()=>unlockAudio(), '', 'volume');
  const primary=action('Join voice', () => primary.dataset.action==='close'?dialog.close():activate(), 'voice-primary', 'power');
  const primaryLabel=primary.querySelector('span');
  const leave=action('Turn off voice', ()=>{
    wanted=false;restoreNotice=false;restoreMic=false;openedFromActivation=false;
    saveVoicePreferences({ enabled: false });
    send({t:'voice-leave'});
    reset();
    render();
  }, 'voice-leave', 'power', true);
  function options(name,label,values,selected){
    const choices=values.map(([value,text,icon,accessible=text])=>h('label.voice-option',
      h('input',{type:'radio',name,value,checked:value===selected,'aria-label':accessible}),
      h('span',uiIcon(icon),text)));
    return h('fieldset.voice-choices',{dataset:{kind:name}},h('legend',label),h('div.voice-segment',choices));
  }
  const selection=group=>group.querySelector('input:checked').value;
  const volumeField=element('label','','voice-field voice-volume');
  volumeInput.setAttribute('aria-label','Voice volume');
  const level=h('output',{'aria-hidden':'true'},Math.round(volume*100)+'%');
  volumeField.append(h('span.voice-inline',uiIcon('volume')),h('span.voice-range',volumeInput,level));
  controls.append(audienceOptions,modeOptions,modeHelp,volumeField);
  controls.onchange=renderControls;
  volumeInput.oninput=()=>{
    setSoundLevel('voice', volumeInput.value);
  };
  onSoundLevels(levels=>{volume=levels.voice/100;volumeInput.value=levels.voice;level.textContent=levels.voice+'%';});
  footer.append(resume,leave,primary);
  dialog.classList.add('proximity-voice');
  dialog.setAttribute('aria-labelledby',heading.id);
  signInBlock=element('div','','voice-sign-in');
  dialog.replaceChildren(header,message,controls,signInBlock,nearbySection,footer);
  const safety=voiceSafety(dialog);
  safety.hidden=true;
  function unlockAudio() {
    if(!AudioOutput)return;
    if(!context){
      context=new AudioOutput();
      context.addEventListener('statechange',renderControls);
    }
    context.resume().catch(renderControls);
    for(const peer of peers.values())startPlayback(peer);
  }
  async function activate() {
    note='';
    unlockAudio();
    audience=selection(audienceOptions);
    const previousMode=mode;
    talk(false);
    mode=selection(modeOptions);
    openMic=mode==='open'&&(previousMode!=='open'||!ice||openMic);
    saveVoicePreferences({ audience, mode, enabled:true });
    restoreMic=false;restoreNotice=false;
    if(ice) {
      if(audience==='friends'){
        acceptNearby(nearby.filter(([, , user])=>contacts.has(user) && people.some(p=>p[2]===user && p[3])));
      }
      send({t:'voice-audience',audience});
    }
    if(mode==='off')stopMic();
    wanted=true;
    openedFromActivation=true;
    if(mode!=='off'&&!mic)void enableMic();
    if(!ice && accountRequired) {
      checkingAccount=true;
      renderControls();
      try{
        if(!await voiceAccount(signInBlock,()=>{note='Signed in. Choose Join voice.';renderControls();})){
          wanted=false;stopMic();note='Sign in to join voice.';return;
        }
        const account=await api('/voice/account');
        if(account.restriction){
          wanted=false;stopMic();note='Voice restricted. Open Voice safety for the reason and to appeal.';
          safety.open=true;return;
        }
        identity=account.token;
      }catch(error){wanted=false;stopMic();note=error.message;return;}
      finally{checkingAccount=false;renderControls();}
    }
    if(!ice)join();
    else finishActivation();
    renderControls();
  }
  function finishActivation() {
    if(!ice || pendingMic || !openedFromActivation)return;
    openedFromActivation=false;
    if((mode==='off'||mic) && dialog.open)dialog.close();
    if(openMic)talk(true);
  }
  function join() {
    if (!capable || !myId || !wanted || ice || joinTimer || !feature('nearbyVoice').enabled || (accountRequired && !identity)) return;
    note='';
    send({ t:'voice-join', contacts:[...contacts.keys()], pass:localStorage.getItem(playerKey), identity, blocks:[...blocks], audience });
    joinTimer=setTimeout(()=>{
      joinTimer=undefined;
      if(!ice){wanted=false;stopMic();note='No response from the voice service. Try activating again.';render();}
    },5000);
    render();
  }
  function drawMic() {
    if(!touch.matches)talkButton.dataset.key='V';
    else delete talkButton.dataset.key;
    const transmitting=mode==='open'?openMic:speaking;
    const label=toggleMode() ? (transmitting?'Mute microphone':'Unmute microphone') : 'Hold to talk';
    iconButton(talkButton, toggleMode()&&!transmitting?'muted':'mic',label);
    talkButton.setAttribute('aria-pressed',String(transmitting));
    talkButton.hidden=!ice || !mic;
  }
  function showSpeakers(talkers=[]) {
    if(!speaker)return;
    const [other]=talkers;
    const first=other??(speaking&&localUntil>performance.now()?{id:'self', name:'You'}:null);
    const key=first ? first.id+':'+first.name+':'+talkers.length : '';
    if(speakerKey===key)return;
    speakerKey=key;
    speaker.hidden=!first;
    if(!first)return;
    speaker.dataset.player=first.id;
    speaker.querySelector('span').textContent=first.name;
    const count=speaker.querySelector('b');
    const others=Math.max(0,talkers.length-1);
    count.hidden=!others;
    count.textContent='+'+others;
    speaker.setAttribute('aria-label',first.id==='self'?'You are speaking':first.name+(others ? ' and '+others+' others speaking' : ' is speaking'));
  }
  function renderControls() {
    const active=Boolean(ice), enabled=feature('nearbyVoice');
    button.hidden=false;
    const starting=wanted&&(!myId||capable)&&enabled.enabled;
    const state=active?'on':starting?'starting':'off';
    iconButton(button,'waves',active?'Nearby voice settings · On':starting?'Nearby voice settings · Connecting':'Nearby voice settings · Off');
    button.dataset.voiceState=state;
    onStatus?.(state);
    button.setAttribute('aria-pressed',String(active));
    const badgeText=active?'On':joinTimer||checkingAccount?'Connecting':myId&&!capable?'Unavailable':'Off';
    if(badge.textContent!==badgeText)badge.textContent=badgeText;
    badge.classList.toggle('active',active);
    dialog.dataset.voiceState=state;
    drawMic();
    const playbackBlocked=context?.state!=='running'||[...peers.values()].some(peer=>peer.playbackBlocked);
    const connectionFailed=[...peers.values()].some(peer=>peer.failed||peer.pc.connectionState==='failed');
    const status=!enabled.enabled ? enabled.message || 'Nearby voice is paused.' :
      note || (active
        ? playbackBlocked ? 'Resume audio to hear other players.' : connectionFailed ? 'Reconnecting to nearby players…' : ''
        : !capable ? myId ? 'Voice is unavailable in this room or browser.' : 'Waiting for the street connection…' : '');
    if(message.textContent!==status)message.textContent=status;
    const micMode=selection(modeOptions);
    const help=micMode==='off'?'Mic off. You can still hear others.':
      micMode==='open'?'Hands-free. Rejoining starts muted.':
      micMode==='tap'?'Tap to mute or unmute.':'Hold to speak.';
    const hotkey=!touch.matches&&(micMode==='tap'||micMode==='hold')?'V':'';
    const hintKey=hotkey+help;
    if(modeHelp.dataset.hint!==hintKey){
      modeHelp.dataset.hint=hintKey;
      modeHelp.replaceChildren(...(hotkey?[h('kbd',hotkey),h('kbd','LB')]:[]),help);
    }
    if(peopleCount.textContent!==String(people.length))peopleCount.textContent=people.length;
    const needsApply=active&&(audience!==selection(audienceOptions)||mode!==micMode||mode!=='off'&&!mic);
    primary.dataset.action=active&&!needsApply?'close':'activate';
    const nextLabel=active?(needsApply?'Apply changes':'Done'):joinTimer||checkingAccount?'Joining…':'Join voice';
    if(primaryLabel.textContent!==nextLabel){
      primaryLabel.textContent=nextLabel;
      primary.firstElementChild.replaceWith(uiIcon(active?'check':'power'));
    }
    primary.hidden=(!capable||!enabled.enabled)&&!active;
    primary.disabled=Boolean(joinTimer || pendingMic || checkingAccount);
    leave.hidden=!active && !joinTimer && !readVoicePreferences().enabled;
    resume.hidden=!active||!playbackBlocked;
    footer.hidden=primary.hidden&&leave.hidden&&resume.hidden;
    nearbySection.hidden=!active;
    safety.hidden=!accountRequired;
  }
  function render() {
    renderControls();
    const active=Boolean(ice);
    if(!active)nearbySection.open=false;
    list.replaceChildren();
    if (!active) return;
    if (reportTarget) {
      nearbySection.open=true;
      const select = element('select');
      select.setAttribute('aria-label', 'Reason for report');
      for (const reason of reasons) select.append(element('option', reason));
      const report = reportTarget;
      const details=h('textarea',{'aria-label':'What happened',placeholder:'What happened? (optional)',maxLength:1200,rows:3,value:report.details??'',oninput:event=>{report.details=event.target.value;}});
      const row = element('div', '', 'voice-row');
      select.value=report.reason??reasons[0];
      select.onchange=()=>{report.reason=select.value;};
      row.append(element('strong', 'Report ' + report.name), select,details,action('Send report', () => {
        send({ t:'voice-report',user:report.user,reason:select.value,details:details.value });
        reportTarget = null;
        render();
      }), action('Cancel', () => { reportTarget = null; render(); }));
      list.append(row);
      return;
    }
    if (!people.length) list.append(element('p', 'Nobody nearby yet.'));
    for (const [id, name, user, requested] of people) {
      const row = element('div', '', 'voice-row');
      row.dataset.player=id;
      const added=contacts.has(user), connected=nearby.some(peer=>peer[0]===id);
      const label = element('strong', name);
      const contactLabel=added?(requested?'Remove friend':'Cancel request'):(requested?'Accept friend':'Add friend');
      const contact=action(contactLabel+' · '+name,()=>{
        if (!added && contacts.size>=128) {note='Your contacts list is full.';render();return;}
        if(added) contacts.delete(user); else contacts.set(user,name);
        localStorage.setItem('tradecity.voice.contacts',JSON.stringify([...contacts]));
        send({t:'voice-contact',user,add:!added}); render();
      },'voice-person-action',added?'friends':'add',true);
      row.append(label,contact);
      if (!connected) { list.append(row); continue; }
      const indicator=h('small.voice-speaking',{'aria-label':'Speaking',hidden:!audibleTalkers.has(id)||muted.has(user)},uiIcon('waves'));
      indicator.dataset.voiceSpeaking = id;
      label.append(indicator);
      const mutedHere=muted.has(user);
      const mute=action((mutedHere?'Unmute ':'Mute ')+name,()=>{
        if(muted.has(user))muted.delete(user);else muted.add(user);
        render();
      },'voice-person-action',mutedHere?'silent':'volume',true);
      mute.dataset.voiceMute='';
      row.append(mute,action('Report '+name, () => { reportTarget = { name, user }; render(); list.querySelector('select').focus(); },'voice-person-action','flag',true),
      action('Block '+name, () => {
        if (blocks.size >= 32) { note = 'Clear a block before adding another.'; render(); return; }
        blocks.add(user);
        localStorage.setItem(blockKey, JSON.stringify([...blocks]));
        send({ t: 'voice-block', user });
        acceptNearby(nearby.filter(p => p[0] !== id));
      },'voice-person-action','block',true));
      list.append(row);
    }
    if (blocks.size) list.append(action('Clear blocked players', () => {
      blocks.clear();
      localStorage.removeItem(blockKey);
      send({ t: 'voice-leave' });
      reset();
      join();
    }));
  }
  async function enableMic() {
    const revision=++micRevision;
    pendingMic=true;
    renderControls();
    try {
      if(!navigator.mediaDevices?.getUserMedia)throw Error('unavailable');
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
      const track=stream.getAudioTracks()[0];
      if(!track)throw Error('unavailable');
      if(revision!==micRevision || !wanted || mode==='off'){track.stop();return;}
      track.enabled=false;
      mic=track;
      if(context){
        localMeter=context.createAnalyser();localMeter.fftSize=localSamples.length;
        localSource=context.createMediaStreamSource(stream);localSource.connect(localMeter);
      }
      mic.onended=()=>{stopMic();note='The microphone disconnected. Apply settings to try again.';renderControls();};
      for(const peer of peers.values())peer.sender?.replaceTrack(mic).catch(()=>{});
      note='';
    } catch(error) {
      if(revision===micRevision)note=error.name==='NotAllowedError' ?
        'Microphone permission was denied. Allow it in your browser and apply again. You can still listen.' :
        'The microphone is unavailable. You can still listen.';
    } finally {
      if(revision===micRevision){pendingMic=false;finishActivation();renderControls();}
    }
  }
  function talk(active) {
    if(active && (!mic || !ice || !canTalk() || document.hidden))return;
    if(active===speaking)return;
    speaking=active;
    if(mic)mic.enabled=active;
    if(!active)localUntil=0;
    // Open-mic participants use the audio meter for speaking indicators.
    if(!active||mode!=='open')for(const id of peers.keys())send({t:'voice-talk',to:id,active});
    drawMic();
  }
  function muteOpenMic(){openMic=false;talk(false);drawMic();}
  function toggleMic(){
    if(!ice||!mic||!canTalk())return;
    unlockAudio();
    if(mode==='open'){openMic=!openMic;talk(openMic);drawMic();}
    else if(mode==='tap')talk(!speaking);
  }
  function stopMic() {
    muteOpenMic();
    localSource?.disconnect();localMeter?.disconnect();localSource=localMeter=undefined;
    ++micRevision;pendingMic=false;
    if(mic)mic.onended=null;
    mic?.stop();mic=null;
    for(const peer of peers.values())peer.sender?.replaceTrack(null).catch(()=>{});
  }
  function removePeer(id) {
    const peer = peers.get(id);
    if (!peer) return;
    peers.delete(id);
    peer.pc.onconnectionstatechange = null;
    clearTimeout(peer.retry);
    clearTimeout(peer.deadline);
    peer.pc.close();
    peer.source?.disconnect();
    peer.meter?.disconnect();
    peer.gain?.disconnect();
    peer.pan?.disconnect();
    releasePlayback(peer);
  }
  function startPlayback(peer) {
    if(!peer.playback || !peer.playback.paused)return;
    peer.playback.play().then(()=>{
      peer.playbackBlocked=false;
      renderControls();
    },error=>{
      if(error.name==='NotAllowedError'){peer.playbackBlocked=true;renderControls();}
    });
  }
  function releasePlayback(peer) {
    peer.playback?.pause();
    if(peer.playback)peer.playback.srcObject=null;
    peer.playback=undefined;
    peer.playbackBlocked=false;
  }
  function reset(releaseMic=true) {
    if(releaseMic)stopMic();else muteOpenMic();
    clearTimeout(joinTimer);joinTimer=undefined;
    for (const id of peers.keys()) removePeer(id);
    ice = null;
    nearby = []; people=[];
    audibleTalkers.clear();
    showSpeakers();
    note = '';
    reportTarget = null;
  }
  function createPeer(id, user, session) {
    const pc = new RTCPeerConnection({ iceServers: [ice], iceTransportPolicy: 'relay' });
    const peer = { pc, user, session, candidates: [], talking: false, signals:Promise.resolve(), localCandidates:[] };
    peers.set(id, peer);
    pc.ontrack = ({ track }) => {
      if(peers.get(id)!==peer)return;
      releasePlayback(peer);
      peer.source?.disconnect();
      peer.meter?.disconnect();
      peer.gain?.disconnect();
      peer.pan?.disconnect();
      peer.stream = new MediaStream([track]);
      // Chromium may leave a remote track silent in Web Audio until the
      // stream is played by a media element. The spatial mixer owns the sound.
      peer.playback=new Audio();
      peer.playback.muted=true;
      peer.playback.srcObject=peer.stream;
      startPlayback(peer);
      peer.source = context.createMediaStreamSource(peer.stream);
      peer.gain = context.createGain();
      peer.gain.gain.value = 0;
      peer.pan=context.createStereoPanner?.();
      peer.meter=context.createAnalyser();
      peer.meter.fftSize=256;
      peer.samples=new Float32Array(peer.meter.fftSize);
      peer.source.connect(peer.meter).connect(peer.gain);
      if(peer.pan)peer.gain.connect(peer.pan).connect(context.destination);
      else peer.gain.connect(context.destination);
    };
    pc.onicecandidate = ({candidate}) => {
      if(!candidate || (candidate.type!=='relay' && !/(?:^| )typ relay(?: |$)/.test(candidate.candidate)))return;
      // This connection has one audio line. Different browsers name its mid
      // differently, so address it by line index on the wire.
      const signal={type:'ice',candidate:candidate.candidate,sdpMid:null,sdpMLineIndex:0,session};
      if(peer.sentDescription)send({t:'voice-signal',to:id,signal});
      else peer.localCandidates.push(signal);
    };
    pc.onconnectionstatechange = () => {
      const state=pc.connectionState;
      if(state==='connected'){
        clearTimeout(peer.retry);peer.retry=undefined;
        clearTimeout(peer.deadline);peer.failed=false;
        if(speaking&&mode!=='open')send({t:'voice-talk',to:id,active:true});
      }
      if(['failed','disconnected'].includes(state))scheduleRetry(id,peer);
      renderControls();
    };
    peer.deadline=setTimeout(()=>{if(pc.connectionState!=='connected')scheduleRetry(id,peer);},12000);
    return peer;
  }
  function scheduleRetry(id,peer) {
    if(peers.get(id)!==peer)return;
    peer.failed=true;
    renderControls();
    if(myId>=id || peer.retry)return;
    peer.retry=setTimeout(()=>{
      if(peers.get(id)!==peer)return;
      removePeer(id);
      if(nearby.some(([other])=>other===id))void offer(id,peer.user);
    },2500);
  }
  async function sendDescription(id, peer, description) {
    await peer.pc.setLocalDescription(description);
    if(peers.get(id)!==peer)return;
    send({t:'voice-signal',to:id,signal:{type:description.type,sdp:description.sdp,session:peer.session}});
    peer.sentDescription=true;
    for(const signal of peer.localCandidates.splice(0))send({t:'voice-signal',to:id,signal});
  }
  async function offer(id, user) {
    let peer;
    try {
      peer=createPeer(id,user,crypto.randomUUID());
      peer.sender=peer.pc.addTransceiver('audio',{direction:'sendrecv'}).sender;
      if(mic)await peer.sender.replaceTrack(mic);
      await sendDescription(id,peer,await peer.pc.createOffer());
    } catch {
      if(peer)scheduleRetry(id,peer);
      else {note='This browser could not start voice.';renderControls();}
    }
  }
  function signal(id, data) {
    const target=nearby.find(row=>row[0]===id);
    if(!ice || !target || blocks.has(target[2]))return;
    let peer=peers.get(id);
    if(data.type==='offer' && id<myId && peer?.session!==data.session) {
      removePeer(id);
      try { peer=createPeer(id,target[2],data.session); }
      catch { note='This browser could not start voice.';renderControls();return; }
    }
    if(!peer || peer.session!==data.session)return;
    peer.signals=peer.signals.then(async()=>{
      if(peers.get(id)!==peer)return;
      try {
        if(data.type==='ice'){
          if(peer.pc.remoteDescription)await peer.pc.addIceCandidate(data);
          else peer.candidates.push(data);
        } else {
          await peer.pc.setRemoteDescription(data);
          for(const candidate of peer.candidates.splice(0))await peer.pc.addIceCandidate(candidate);
          if(data.type==='offer'){
            // An incoming offer creates the audio transceiver. Attaching the
            // mic to a separate local transceiver can silently answer recvonly.
            const audio=peer.pc.getTransceivers().find(t=>t.mid!==null && t.receiver.track.kind==='audio');
            if(!audio)throw new Error('The voice offer did not contain audio.');
            audio.direction='sendrecv';
            peer.sender=audio.sender;
            if(mic)await peer.sender.replaceTrack(mic);
            await sendDescription(id,peer,await peer.pc.createAnswer());
          }
        }
      } catch { scheduleRetry(id,peer); }
    });
  }
  function acceptNearby(rows) {
    nearby = rows.filter(([, , user]) => !blocks.has(user));
    const current = new Set(nearby.map(([id]) => id));
    for (const id of peers.keys()) if (!current.has(id)) removePeer(id);
    for (const [id, , user] of nearby) if (myId < id && !peers.has(id)) offer(id, user);
    render();
  }

  async function recoverMic(fromGesture = false) {
    if(!wanted || !restoreMic || mic || pendingMic || mode==='off' || !capable) return;
    let permission;
    try { permission=(await navigator.permissions?.query({name:'microphone'}))?.state; } catch {}
    if(!wanted || !restoreMic || pendingMic) return;
    if(permission==='granted' || (!permission && fromGesture)){
      restoreMic=false;
      void enableMic();
    }
  }

  async function restoreSession(revision) {
    if(!wanted || !capable) return;
    unlockAudio();
    if(accountRequired && !identity) {
      checkingAccount=true;
      renderControls();
      try {
        const account=await api('/voice/account');
        if(revision!==welcomeRevision || !wanted) return;
        if(account.restriction) throw new Error('Voice is restricted. Open Voice safety to view the decision.');
        identity=account.token;
      } catch(error) {
        if(revision!==welcomeRevision || !wanted) return;
        wanted=false;restoreNotice=false;stopMic();
        note=error.status===401?'Open Nearby voice to sign in and resume.':error.message;
        return;
      } finally {
        if(revision===welcomeRevision){checkingAccount=false;renderControls();}
      }
    }
    if(revision!==welcomeRevision || !wanted)return;
    void recoverMic();
    join();
  }

  function restoreAudioOnInput() {
    if(!wanted)return;
    if(context?.state!=='running')unlockAudio();
    if(restoreMic)void recoverMic(true);
  }
  window.addEventListener('pointerdown', restoreAudioOnInput, true);
  window.addEventListener('keydown', restoreAudioOnInput, true);
  window.addEventListener('keydown', event => {
    if (event.code !== 'KeyV' || event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
        event.target.closest?.('input, textarea, select, [contenteditable]') || !mic || !canTalk()) return;
    event.preventDefault();
    unlockAudio();
    if(toggleMode())toggleMic();
    else if(mode==='hold')talk(true);
  });
  window.addEventListener('keyup', event => { if (event.code === 'KeyV'&&mode==='hold') talk(false); });
  function bindTalk(control){
    let heldPointer;
    control.addEventListener('contextmenu',event=>event.preventDefault());
    control.addEventListener('pointerdown',event=>{
      if(mode!=='hold'||event.button!==0||heldPointer!==undefined)return;
      event.preventDefault();
      heldPointer=event.pointerId;
      control.setPointerCapture(event.pointerId);
      unlockAudio();
      talk(true);
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])control.addEventListener(type,event=>{
      if(event.pointerId===heldPointer){heldPointer=undefined;talk(false);}
    });
    control.addEventListener('click',()=>{
      if(toggleMode())toggleMic();
    });
    control.addEventListener('keydown',event=>{
      if(mode==='hold'&&['Space','Enter'].includes(event.code)){event.preventDefault();unlockAudio();talk(true);}
    });
    control.addEventListener('keyup',event=>{
      if(mode==='hold'&&['Space','Enter'].includes(event.code))talk(false);
    });
    control.addEventListener('blur',()=>{if(mode==='hold')talk(false);});
  }
  bindTalk(talkButton);
  window.addEventListener('blur',muteOpenMic);
  window.addEventListener('pagehide',()=>reset());
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)muteOpenMic();
    else if(ice&&context?.state!=='running')unlockAudio();
  });
  touch.addEventListener('change',renderControls);
  dialog.addEventListener('close',()=>{openedFromActivation=false;});
  dialog.addEventListener('click',()=>{if(ice&&context?.state!=='running')unlockAudio();});

  onFeaturesChanged(render);
  render();
  return {
    talk:active=>{if(mode==='hold')talk(active);},
    gamepadMic(held){
      if(mode==='hold')talk(held);
      else if(held&&!padHeld&&toggleMode())toggleMic();
      padHeld=held;
    },
    mute:muteOpenMic,
    bindTalk,
    welcome(message) {
      reset(!wanted || !message.voice);
      capable=Boolean(message.voice && window.RTCPeerConnection && AudioOutput);
      myId=message.id;accountRequired=Boolean(message.voiceAccount);
      render();
      const revision=++welcomeRevision;
      if (capable) void restoreSession(revision);
    },
    disconnect() { ++welcomeRevision;checkingAccount=false;reset(!wanted); myId=null;capable=false;render(); },
    receive(message) {
      switch (message.t) {
        case 'voice-ready':
          if(!wanted){send({t:'voice-leave'});break;}
          clearTimeout(joinTimer);joinTimer=undefined;
          ice=message.ice;
          if(restoreNotice && mode!=='off' && !mic)note='Apply changes to enable your mic.';
          restoreNotice=false;
          if(message.pass)localStorage.setItem(playerKey,message.pass);
          finishActivation();render();break;
        case 'voice-people': if(ice){
          people=message.people;
          let migrated=false;
          for(const [,name,user,,legacyId] of people){
            if(legacyId && legacyId!==user && contacts.has(legacyId)){
              contacts.delete(legacyId);contacts.set(user,name);send({t:'voice-contact',user,add:true});migrated=true;
            }
          }
          if(migrated)localStorage.setItem('tradecity.voice.contacts',JSON.stringify([...contacts]));
          render();
        } break;
        case 'voice-near': if (ice) acceptNearby(message.peers); break;
        case 'voice-signal': signal(message.from,message.signal); break;
        case 'voice-talk': {
          const peer = peers.get(message.from);
          if (peer) {
            peer.talking = message.active;
            if(!message.active)peer.spokeUntil=0;
          }
          break;
        }
        case 'voice-policy':
          capable = Boolean(message.enabled && window.RTCPeerConnection && AudioOutput);
          if (!capable) { reset(); restoreMic=wanted; }
          else if(wanted)void restoreSession(++welcomeRevision);
          note = capable ? '' : message.message || 'Nearby voice is paused.';
          render(); break;
        case 'voice-error': wanted = false; reset(); note = message.error; render(); break;
        case 'voice-note': note = message.message; render(); break;
      }
    },
    focusSpeaker(id) {
      const row=list.querySelector(`[data-player="${id}"]`);
      row?.scrollIntoView({block:'nearest'});
      row?.querySelector('[data-voice-mute]')?.focus({preventScroll:true});
    },
    isSpeaking: id => audibleTalkers.has(id),
    tick() {
      if (!ice || !context) return;
      if(mode==='open')talk(openMic&&canTalk());
      else if(speaking&&!canTalk())talk(false);
      const now=performance.now();
      const measure=now-lastMeter>=85;
      if(measure){
        lastMeter=now;
        if(speaking&&localMeter){
          localMeter.getFloatTimeDomainData(localSamples);
          if(localSamples.some(sample=>Math.abs(sample)>.035))localUntil=now+310;
        }
      }
      const talkers=[];
      for (const [id, peer] of peers) {
        if (!peer.gain) continue;
        const p = positionOf(id);
        const dx = (p?.[0] ?? player.x) - player.x, dz = (p?.[2] ?? player.z) - player.z;
        const distance = Math.hypot(dx, dz);
        const quiet = !p || document.documentElement.hasAttribute('data-vendor-call') || muted.has(peer.user) || Math.abs(p[1] - player.y) > 1.6;
        const level=quiet ? 0 : volume*nearbyVoiceGain(distance);
        peer.gain.gain.setTargetAtTime(level,context.currentTime,.045);
        if (measure && !quiet && distance<16 && peer.meter && context.state==='running') {
          peer.meter.getFloatTimeDomainData(peer.samples);
          let squares=0;
          for(const sample of peer.samples)squares+=sample*sample;
          if(Math.sqrt(squares/peer.samples.length)>.016)peer.spokeUntil=now+360;
        }
        if(!quiet && distance<16 && peer.pc.connectionState==='connected' && (peer.talking || peer.spokeUntil>now)){
          const name=nearby.find(row=>row[0]===id)?.[1];
          if(name)talkers.push({id,name,distance});
        }
        peer.pan?.pan.setTargetAtTime(Math.max(-1, Math.min(1, (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / 7)), context.currentTime, .055);
      }
      const active = new Set(talkers.map(item=>item.id));
      if(active.size!==audibleTalkers.size || [...active].some(id=>!audibleTalkers.has(id))){
        audibleTalkers=active;
        for(const indicator of list.querySelectorAll('[data-voice-speaking]')){
          indicator.hidden=!active.has(Number(indicator.dataset.voiceSpeaking));
        }
      }
      showSpeakers(talkers.sort((a,b)=>a.distance-b.distance || a.id-b.id));
    },
    info: () => ({ listening: Boolean(ice), mic:Boolean(mic), mode, speaking, unmuted:mode==='open'?openMic:speaking, volume, talkers: [...audibleTalkers], talkerNames:nearby.filter(row=>audibleTalkers.has(row[0])).map(row=>row[1]), peers: [...peers.values()].map(p => p.pc.connectionState) }),
  };
}
