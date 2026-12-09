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
  lift:[[0,46,.26,.09,'sine',57],[.04,58,.25,.054,'triangle',62]],
  reveal:[[0,53,.27,.077,'sine',64],[.06,69,.45,.055,'triangle',73],[.14,76,.41,.035,'sine']],
  return:[[0,71,.28,.054,'triangle',60],[.09,60,.25,.06,'sine',50]],
  whistle:[[0,82,.23,.1,'sine',87],[.12,89,.32,.085,'sine',86],[.13,101,.24,.025,'sine',98]],
  collect:[[0,72,.18,.08,'triangle'],[.08,79,.27,.07,'sine'],[.16,84,.33,.045,'sine']],
};
const feedbackSounds = {
  turn:[[0,72,.14,.065,'triangle'],[.09,79,.24,.045]],
  foul:[[0,59,.18,.068,'triangle',54],[.1,52,.20,.052,'triangle']],
  countdown:[[0,76,.12,.045,'triangle']],
  joined:[[0,67,.2,.068],[.11,74,.24,.063],[.23,79,.3,.04]],
  invite:[[0,76,.18,.063,'triangle'],[.12,81,.23,.042]],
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
    return Object.hasOwn(resultSoundSets,key) ? key : 'arcade';
  } catch { return 'arcade'; }
}

export function saveResultSound(key) {
  try {
    if (Object.hasOwn(resultSoundSets,key)) localStorage.setItem(preference,key);
    else localStorage.removeItem(preference);
    return true;
  } catch { return false; }
}

function playNotes(context,bus,notes,defaultWave,attack) {
  if (!notes) return () => {};
  const now = context.currentTime;
  const output = context.createGain();
  output.connect(bus);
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
    if(--remaining===0)output.disconnect();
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

export function playPiloloSound(context,bus,cue) {
  return playNotes(context,bus,huntSounds[cue],'sine',cue==='whistle'?.03:.045);
}

export function playFeedbackSound(context,bus,cue) {
  return playNotes(context,bus,feedbackSounds[cue],'sine',.025);
}

export function matchFeedback(cue = () => {}) {
  let roundKey, turn, foul, seconds;
  return {
    update(key,state,seat){
      if(!state)return;
      if(key!==roundKey){roundKey=key;turn=undefined;foul=undefined;seconds=undefined;}
      if(state.winner!==null)return;
      const fault=state.last?.foul?state.revision:null;
      if(fault!==null&&fault!==foul&&state.turn===seat)cue('foul');
      else if(state.turn===seat&&turn!==seat)cue('turn');
      if(state.turn!==turn)seconds=undefined;
      turn=state.turn;foul=fault;
    },
    countdown(remaining){
      if(remaining>=1&&remaining<=3&&remaining!==seconds)cue('countdown');
      seconds=remaining;
    },
  };
}
