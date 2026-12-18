import {impactNotes} from './impact-score.js';
export const resultSoundSets = {
  courtyard: {label:'Courtyard',description:'Dry wooden notes and a low drum.',wave:'triangle',outcomes:{
    win:[[0,58,.20,.11],[.11,65,.21,.095],[.22,70,.26,.09],[.34,74,.46,.07],[.34,46,.28,.09,'sine']],
    draw:[[0,62,.22,.075],[.15,65,.22,.065],[.34,62,.31,.08],[.34,57,.25,.04]],
    loss:[[0,62,.25,.079],[.2,58,.26,.065],[.39,53,.44,.055],[.4,41,.23,.055,'sine']],
  }},
  arcade: {label:'Arcade',description:'Bright tones with a short, clean finish.',wave:'triangle',outcomes:{
    win:[[0,72,.14,.065],[.085,76,.14,.064],[.17,79,.22,.066],[.29,84,.45,.06],[.29,72,.41,.047]],
    draw:[[0,72,.17,.06],[.16,67,.18,.067],[.32,72,.32,.059],[.32,76,.31,.03]],
    loss:[[0,70,.19,.055],[.13,66,.2,.052],[.31,60,.4,.057],[.31,48,.28,.035,'sine']],
  }},
  brass: {label:'Warm Brass',description:'Soft swells and a fuller final chord.',wave:'sine',outcomes:{
    win:[[0,55,.38,.08],[.15,59,.36,.066],[.24,62,.42,.065],[.43,67,.57,.077],[.43,71,.53,.043],[.43,50,.5,.048]],
    draw:[[0,55,.32,.062],[.14,62,.31,.057],[.31,59,.46,.061],[.31,67,.4,.037]],
    loss:[[0,62,.34,.066],[.18,58,.34,.057],[.36,55,.55,.048],[.36,46,.5,.04]],
  }},
};

const huntSounds = {
  lift:[[0,34,.61,.16,'sine',44],[.06,47,.49,.08,'triangle',56],[.27,54,.37,.065,'sine',66]],
  reveal:[[0,37,.72,.155,'sine',34],[0,61,.60,.095,'triangle',66],[.20,73,.78,.071,'sine'],[.42,78,.83,.057,'sine']],
  return:[[0,71,.28,.054,'triangle',60],[.09,60,.25,.06,'sine',50]],
  whistle:[[0,82,.23,.1,'sine',87],[.12,89,.32,.085,'sine',86],[.13,101,.24,.025,'sine',98]],
  collect:[[0,55,.11,.19,'triangle',45],[.025,80,.18,.15,'triangle'],[.10,87,.28,.10,'sine']],
  'all-sticks':[[0,67,.15,.16,'triangle'],[.08,74,.17,.14,'triangle'],[.15,79,.21,.13],[.22,86,.35,.11],[.22,74,.32,.08]],
};
const feedbackSounds = {
  'victory-ludo-stack':[[0,79,.08,.16,'triangle',51],[.032,89,.068,.08,'triangle',65],[.008,46,.24,.16,'sine',30]],
  'escort-grip':[[0,48,.068,.046,'triangle',42],[.093,44,.09,.05,'triangle',35]],
  'escort-tug':[[0,46,.15,.038,'triangle',39],[.19,55,.1,.029,'triangle',42]],
  'escort-chair':[[0,55,.185,.024,'triangle',61],[.09,55,.22,.018,'triangle',44]],
  'escort-scuff':[[0,45,.12,.035,'triangle',37]],
  'escort-heave':[[0,36,.26,.065,'sine',44]],
  'escort-throw':[[0,45,.26,.09,'triangle',77],[.11,68,.36,.055,'sine',88],[.46,86,.38,.045,'sine',43]],
  'escort-land':[[0,52,.27,.17,'sine',25],[.012,56,.094,.087,'triangle',39],[.105,36,.34,.081,'sine',27]],
  'terrace-toss':[[0,45,.26,.09,'triangle',77],[.11,68,.36,.055,'sine',88],[.5,86,.42,.045,'sine',43],[1.04,47,.19,.093,'sine',29]],
  'terrace-cheer':[[0,60,.17,.09],[.105,67,.18,.074],[.22,72,.19,.061],[.33,76,.24,.06],[.44,79,.45,.05]],
  step:[[0,77,.066,.086,'triangle',63],[.009,89,.043,.032]],
  setback:[[0,63,.18,.10,'triangle',54],[.11,55,.25,.08,'triangle',44]],
  turn:[[0,72,.14,.065,'triangle'],[.09,79,.24,.045]],
  foul:[[0,59,.18,.068,'triangle',54],[.1,52,.20,.052,'triangle']],
  countdown:[[0,76,.12,.045,'triangle']],
  joined:[[0,67,.2,.068],[.11,74,.24,.063],[.23,79,.3,.04]],
  invite:[[0,76,.18,.063,'triangle'],[.12,81,.23,.042]],
  capture:[[0,63,.14,.13,'triangle',57],[.076,76,.24,.08,'triangle']],
  promotion:[[0,69,.15,.09,'triangle'],[.09,76,.19,.08],[.18,84,.27,.07]],
  waymark:[[0,71,.16,.12,'triangle'],[.082,78,.25,.085,'sine']],
  'hunter-call':[[0,53,.26,.085,'triangle',66],[.22,64,.39,.065,'triangle',52]],
  'hunter-climb':[[0,49,.14,.08,'triangle',36],[.1,43,.1,.07],[.17,47,.09,.06],[.24,51,.1,.05]],
  'seek-shift':[[0,57,.23,.062,'triangle',36],[.045,66,.18,.029,'sine',47]],
  'seek-grow':[[0,31,.32,.089,'triangle',49],[.11,40,.32,.061,'sine',29]],
  'seek-start':[[0,50,.84,.094,'triangle',38],[.04,57,.82,.058,'triangle',45],[.23,40,.49,.074,'sine',30]],
  'seek-web':[[0,85,.23,.055,'triangle',49],[.09,79,.18,.056,'sine',37]],
  'seek-snap':[[0,43,.12,.092,'triangle',32],[.09,55,.09,.092,'triangle',35]],
  'seek-victory':[[0,44,.38,.12,'sine',24],[.14,54,.54,.07,'triangle',76],[.54,55,.65,.09,'sine'],[.62,62,.62,.06,'triangle'],[.72,71,.74,.06,'sine']],
  'seek-caught':[[0,49,.4,.14,'sine',27],[.23,60,.63,.07,'triangle',42],[.5,38,.8,.11,'sine',26]],
  'seek-grab':[[0,43,.28,.089,'sine',72],[.19,58,.22,.08,'triangle',37]],
  'hunter-pulse':[[0,92,.17,.12,'sine',46],[.21,76,.18,.09,'sine',44]],
  tagged:[[0,77,.20,.10,'triangle',65],[.13,54,.32,.085]],
  'tag-hit':[[0,71,.12,.12,'triangle'],[.078,83,.24,.095,'triangle']],
  fare:[[0,83,.13,.10,'triangle'],[.055,90,.24,.085,'sine']],
  stop:[[0,61,.28,.11,'sine'],[.16,69,.28,.08,'sine']],
  'connection-error':[[0,64,.19,.065,'triangle',56],[.15,50,.28,.045]],
  'order-paid':[[0,72,.20,.064],[.10,76,.25,.066,'triangle'],[.22,84,.38,.05]],
  'order-failed':[[0,60,.22,.055,'triangle'],[.17,55,.30,.046]],
  'order-ready':[[0,67,.2,.06,'triangle'],[.16,72,.27,.055],[.30,76,.31,.042]],
};

const preference = 'tradecity.result-sound';
const frequency = note => 440 * 2 ** ((note - 69) / 12);

export function selectedResultSound() {
  try {
    const key = localStorage.getItem(preference);
    return key&&Object.hasOwn(resultSoundSets,key) ? key : 'arcade';
  } catch { return 'arcade'; }
}

export function saveResultSound(key) {
  try {
    if (Object.hasOwn(resultSoundSets,key)) localStorage.setItem(preference,key);
    else localStorage.removeItem(preference);
    return true;
  } catch { return false; }
}

function playNotes(context,bus,notes,defaultWave,attack,pan=0) {
  if (!notes) return () => {};
  const now = context.currentTime;
  const output = context.createGain();
  const stereo=pan&&context.createStereoPanner?.();
  if(stereo){stereo.pan.value=pan;output.connect(stereo).connect(bus);}
  else output.connect(bus);
  const voices = notes.map(([delay,note,duration,level,wave=defaultWave,endNote=note])=>{
    const tone=context.createOscillator(), envelope=context.createGain();
    const start=now+delay, end=start+duration;
    tone.type=wave;
    tone.frequency.setValueAtTime(frequency(note),start);
    tone.frequency.exponentialRampToValueAtTime(frequency(endNote),end);
    envelope.gain.setValueAtTime(.001,start);
    envelope.gain.exponentialRampToValueAtTime(level,start+Math.min(duration/3,attack));
    envelope.gain.exponentialRampToValueAtTime(.001,end);
    tone.connect(envelope).connect(output);
    tone.start(start);tone.stop(end);
    return {tone,envelope};
  });
  let remaining=voices.length;
  for (const {tone,envelope} of voices) tone.onended=()=>{
    tone.disconnect();envelope.disconnect();
    if(--remaining===0){output.disconnect();if(stereo)stereo.disconnect();}
  };
  return ()=>{
    const now=context.currentTime;
    output.gain.setTargetAtTime(0,now,.014);
    for(const {tone} of voices)tone.stop(now+.07);
  };
}

export function playResultSound(context,bus,setId,outcome) {
  const set=resultSoundSets[setId];
  if (!set) return () => {};
  return playNotes(context,bus,set.outcomes[outcome==='complete'?'win':outcome],set.wave,setId==='brass'?.095:.019);
}

export function playPiloloSound(context,bus,cue,count=1) {
  const notes=huntSounds[cue];
  const pickup=cue==='collect';
  return playNotes(context,bus,pickup?notes.map(([at,note,hold,gain,wave,end])=>
    [at,note+(count-1)*2,hold,gain,wave,end==null?undefined:end+(count-1)*2]):notes,
  'sine',pickup?.009:cue==='whistle'?.03:.045);
}

export function playFeedbackSound(context,bus,cue,{pan=0,band=0,step=1,finish=false,delay=0}={}) {
  const melody=impactNotes(cue,step,finish);
  if(melody)return playNotes(context,bus,delay?melody.map(([t,...rest])=>[t+delay,...rest]):melody,'sine',.004,pan);
  if(cue.startsWith('seek-signal-')||cue==='seek-danger'){
    const level=.03+.017*band;
    const midi=hz=>69+12*Math.log2(hz/440);
    const notes=cue==='seek-danger'?[0,1].map(i=>[i*.135,midi(112),.16,level*(i?.6:1),'sine',midi(48)]):
      [[0,midi(375+64*band),.13,level,'sine',midi(555+69*band)]];
    return playNotes(context,bus,notes,'sine',.012,pan);
  }
  return playNotes(context,bus,feedbackSounds[cue],'sine',.025);
}

/** @param {(name:string, options?:object)=>void} [cue] */
export function matchFeedback(cue = () => {}) {
  let roundKey, turn, foul, seconds, revision;
  return {
    update(key,state,seat){
      if(!state)return;
      if(key!==roundKey){roundKey=key;turn=undefined;foul=undefined;seconds=undefined;revision=undefined;}
      if(state.winner!==null)return;
      const fault=state.last?.foul?state.revision:null;
      const step=revision!==undefined&&revision!==state.revision?state.last:null;
      const special=step?.seat===seat&&(step.promotes||step.promotion||step.home?'promotion':
        step.captured||step.captures||step.taken?.length?'capture':null);
      const replay=(step?.index!=null&&state.game==='ludo')||(step?.before&&state.game==='oware');
      if(!replay&&fault!==null&&fault!==foul&&state.turn===seat)cue('foul');
      else if(!replay&&step?.captures>1&&state.game==='dame'){
        for(let n=0;n<step.captures;n++)cue('jump-chain',{step:n+1,finish:n+1===step.captures,delay:n*.42,call:n===0?'dame-chain':null});
      }else if(!replay&&special&&state.game!=='ludo')cue(special);
      else if(!replay&&state.turn===seat&&turn!==seat)cue('turn');
      if(state.turn!==turn)seconds=undefined;
      turn=state.turn;foul=fault;revision=state.revision;
    },
    countdown(remaining){
      if(remaining>=1&&remaining<=3&&remaining!==seconds)cue('countdown');
      seconds=remaining;
    },
  };
}
