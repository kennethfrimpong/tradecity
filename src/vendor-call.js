import { api, clear, h } from './business/kit.js';
import './vendor-voice.css';

const route=id=>'/voice/calls/'+id;
const reasons=['Harassment','Hate speech','Threats','Disruptive audio','Other'];
const send=(id,body)=>api(route(id),{method:'POST',body});
export async function callMicrophone() {
  if(!navigator.mediaDevices?.getUserMedia)throw new Error('Microphone access needs a secure browser connection.');
  const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
  const mic=stream.getAudioTracks()[0];
  if(!mic)throw new Error('No microphone input is available.');
  mic.enabled=false;
  return mic;
}

export function vendorCall(root,id,{mode,ice,mic,onChange,onBasket}) {
  const isHost=mode==='host';
  const status=h('p',{role:'status'});
  const resume=h('button.voice-service-button',{hidden:true,type:'button',onclick:()=>play()},'Resume audio');
  const push=h('button.voice-service-button.vendor-ptt',{type:'button',hidden:true,'aria-pressed':'false'},'Hold to talk');
  const join=h('button.voice-service-button.voice-service-primary',{type:'button',hidden:true,onclick:joinCall},'Join private call');
  const stop=h('button.voice-service-button',{type:'button',onclick:()=>finish('leave')},isHost?'End call':'Leave queue');
  const form=h('div.voice-service-report');
  const report=h('button.voice-service-button',{type:'button',hidden:true,onclick:()=>showReport()},'Report');
  const block=isHost?h('button.voice-service-button',{type:'button',hidden:true,onclick:()=>confirmBlock()},'Block at this shop'):null;
  const mute=h('button.voice-service-button',{type:'button',hidden:true,onclick:()=>{
    muted=!muted;if(output)output.muted=muted;
    mute.textContent=muted?'Unmute':'Mute';
  }},'Mute');
  root.append(status,h('div.voice-service-actions',join,push,resume,mute,stop,report,block),form);

  let channel,output,cursor=0,candidates=[],newCandidates=[],descriptionSent=false;
  let timer,disposed=false,state=isHost?'offered':'waiting',busy=false,muted=false,touchId;
  let activeLabel,hadCall=isHost,pollFailed=false,revision=0;
  let basketVersion=-1;
  function readBasket(result) {
    if(disposed || result.basketVersion===undefined || result.basketVersion<basketVersion)return;
    basketVersion=result.basketVersion;
    onBasket?.({items:result.basket,version:basketVersion,ready:result.basketReady});
  }
  const start=new AbortController();
  function update(next,description='') {
    if(state!==next || activeLabel!==description){
      activeLabel=description;
      status.textContent=description;
      onChange(next,description);
    }
    state=next;
    join.hidden=state!=='offered'||isHost;
    push.hidden=state!=='active'||!mic;
    mute.hidden=state!=='active';
    stop.hidden=!['waiting','offered','active'].includes(state);
    stop.textContent=state==='waiting'?'Leave queue':'End call';
    report.hidden=!hadCall;
    if(block)block.hidden=!hadCall;
    document.documentElement.toggleAttribute('data-vendor-call',state==='active');
  }
  function talk(active) {
    if(active && (!mic || channel?.connectionState!=='connected' || document.hidden))return;
    if(mic)mic.enabled=active;
    push.setAttribute('aria-pressed',String(active));
    push.textContent=active?'Talking':'Hold to talk';
  }
  function play() {
    output?.play().then(()=>{resume.hidden=true;},()=>{resume.hidden=false;});
  }
  function disconnect() {
    talk(false);mic?.stop();mic=null;channel?.close();channel=null;
    if(output){output.pause();output.srcObject=null;output=null;}
    resume.hidden=push.hidden=mute.hidden=true;
    document.documentElement.removeAttribute('data-vendor-call');
  }
  function signal(payload) {
    return send(id,{action:'signal',signal:payload});
  }
  async function description(peer,value) {
    await peer.setLocalDescription(value);
    if(channel!==peer)return;
    await signal({type:value.type,sdp:value.sdp});
    if(channel!==peer)return;
    descriptionSent=true;
    for(const candidate of newCandidates.splice(0)){
      if(channel!==peer)return;
      await signal(candidate);
    }
  }
  function activeStatus() {
    const connection=channel?.connectionState;
    if(connection==='connected')return 'Connected. Hold to talk.';
    if(connection==='failed')return 'Voice could not connect. End the call and try again.';
    return 'Connecting private voice…';
  }
  function peer() {
    const connection=new RTCPeerConnection({iceServers:[ice],iceTransportPolicy:'relay'});
    channel=connection;
    connection.ontrack=({track})=>{
      if(channel!==connection)return;
      output=new Audio();
      output.srcObject=new MediaStream([track]);
      output.muted=muted;
      play();
    };
    connection.onconnectionstatechange=()=>{
      if(disposed || channel!==connection || state!=='active')return;
      if(connection.connectionState!=='connected')talk(false);
      update(state,activeStatus());
    };
    connection.onicecandidate=({candidate})=>{
      if(channel!==connection || !candidate || !/(?:^| )typ relay(?: |$)/.test(candidate.candidate))return;
      const payload={type:'ice',candidate:candidate.candidate};
      if(descriptionSent)signal(payload).catch(showError);
      else newCandidates.push(payload);
    };
    return connection;
  }
  async function receive(peer,data) {
    if(data.type==='ice'){
      const candidate={candidate:data.candidate,sdpMLineIndex:0};
      if(peer.remoteDescription)await peer.addIceCandidate(candidate);
      else candidates.push(candidate);
      return;
    }
    await peer.setRemoteDescription(data);
    if(channel!==peer)return;
    for(const candidate of candidates.splice(0))await peer.addIceCandidate(candidate);
    if(data.type==='offer'){
      const audio=peer.getTransceivers().find(track=>track.mid!==null && track.receiver.track.kind==='audio');
      if(!audio)throw new Error('The call did not contain an audio track.');
      audio.direction='sendrecv';
      if(mic)await audio.sender.replaceTrack(mic);
      if(channel===peer)await description(peer,await peer.createAnswer());
    }
  }
  function showError(error) { if(!disposed)status.textContent=error.message; }
  async function poll() {
    if(disposed || busy)return;
    const current=revision;
    const stale=()=>disposed || current!==revision;
    try {
      const result=await send(id,{action:'poll',after:cursor});
      if(stale())return;
      readBasket(result);
      if(result.state==='waiting')update('waiting','Queue position '+result.position+'. Keep browsing while you wait.');
      else if(result.state==='offered'){
        hadCall=true;
        update('offered',isHost?'Waiting for the shopper to join.':'The vendor is ready. Join within 45 seconds.');
      }else if(result.state==='active'){
        hadCall=true;
        update('active',activeStatus());
        if(!channel&&ice){
          const connection=peer();
          if(isHost){
            const track=connection.addTransceiver('audio',{direction:'sendrecv'});
            if(mic)await track.sender.replaceTrack(mic);
            if(stale())return;
            await description(connection,await connection.createOffer());
          }
        }
        if(channel)for(const {id:sequence,payload} of result.signals){
          if(stale())return;
          await receive(channel,payload);
          cursor=Number(sequence);
        }
      }else {
        disconnect();
        update(result.state,result.state==='missed'?'The call timed out or the vendor went offline.':'Call ended.');
        return;
      }
      pollFailed=false;
    }catch(error){
      if(stale())return;
      if(pollFailed){
        disconnect();update('missed','The voice service disconnected. Start a new call to retry.');return;
      }
      pollFailed=true;
      showError(error);
    }
    if(!stale())timer=setTimeout(poll,state==='active'?650:1500);
  }
  function continuePoll() {
    clearTimeout(timer);
    if(!disposed)timer=setTimeout(poll,100);
  }
  async function joinCall() {
    if(busy || disposed)return;
    ++revision;clearTimeout(timer);busy=true;join.disabled=true;
    try {
      const track=await callMicrophone();
      if(disposed){track.stop();return;}
      mic=track;
      const result=await send(id,{action:'join',after:cursor});
      if(disposed)return;
      if(result.state!=='active' || !result.ice)throw new Error('This call is no longer available.');
      ice=result.ice;
      update('active','Connecting private voice…');
    }catch(error){
      disconnect();showError(error);
    }finally {
      busy=false;join.disabled=false;continuePoll();
    }
  }
  async function finish(action) {
    if(busy || disposed)return;
    ++revision;
    disconnect();
    clearTimeout(timer);
    busy=true;stop.disabled=true;
    try {
      await send(id,{action});
      if(!disposed)update('ended',action==='block'?'Shopper blocked from this shop’s queue.':'Call ended.');
    }catch(error){showError(error);continuePoll();}
    finally{busy=false;stop.disabled=false;}
  }
  function confirmBlock() {
    clear(form,h('p','This account will be unable to contact the shop or start new orders here.'),
      h('div.voice-service-actions',h('button.voice-service-button',{type:'button',onclick:()=>{clear(form);void finish('block');}},'Confirm block'),
        h('button.voice-service-button',{type:'button',onclick:()=>clear(form)},'Cancel')));
  }
  function showReport() {
    const category=h('select',{'aria-label':'Report category'},reasons.map(name=>h('option',name)));
    const details=h('textarea',{rows:3,maxLength:1200,'aria-label':'What happened',placeholder:'What happened? (optional)'});
    const submit=h('button.voice-service-button',{type:'submit'},'Send report');
    const feedback=h('p',{role:'status'});
    clear(form,h('form.voice-service-stack',{onsubmit:async event=>{
      event.preventDefault();submit.disabled=true;
      try{await send(id,{action:'report',reason:category.value,details:details.value});clear(form,h('p',{role:'status'},'Report sent to Studio.'));}
      catch(error){feedback.textContent=error.message;submit.disabled=false;}
    }},h('strong','Report this call'),category,details,h('div.voice-service-actions',submit,
      h('button.voice-service-button',{type:'button',onclick:()=>clear(form)},'Cancel')),feedback));
    category.focus();
  }
  const options={signal:start.signal};
  push.addEventListener('contextmenu',event=>event.preventDefault(),options);
  push.addEventListener('pointerdown',event=>{
    if(event.button!==0||touchId!==undefined)return;
    event.preventDefault();
    touchId=event.pointerId;push.setPointerCapture(touchId);talk(true);
  },options);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])
    push.addEventListener(type,event=>{if(touchId===event.pointerId){touchId=undefined;talk(false);}},options);
  push.addEventListener('keydown',event=>{if(['Space','Enter'].includes(event.code)){event.preventDefault();talk(true);}},options);
  push.addEventListener('keyup',event=>{if(['Space','Enter'].includes(event.code)){event.preventDefault();talk(false);}},options);
  window.addEventListener('blur',()=>talk(false),options);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)talk(false);},options);
  window.addEventListener('pagehide',()=>{
    disconnect();
    navigator.sendBeacon?.('/api'+route(id),new Blob([JSON.stringify({action:'leave'})],{type:'application/json'}));
  },options);
  continuePoll();
  return {
    id,
    async updateBasket(items,version,ready){
      readBasket(await send(id,{action:'basket',items,version,ready}));
    },
    pause:()=>talk(false),
    dispose(){
      disposed=true;start.abort();clearTimeout(timer);disconnect();
      if(['waiting','offered','active'].includes(state))send(id,{action:'leave'}).catch(()=>{});
    },
  };
}
