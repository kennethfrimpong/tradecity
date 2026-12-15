// One beat scheduled at a time. No network or timer running outside a hunt.
// The high harmonics carry the pulse on phone speakers that lose the bass.
export function createHuntScore(context,output){
  const bus=context.createGain(),filter=context.createBiquadFilter();
  filter.type='lowpass';filter.frequency.value=380;
  bus.gain.value=0;bus.connect(filter).connect(output);
  let next=0,beat=0,active=false;
  function note(time,hz,to,level,attack,length,type='sine'){
    const source=context.createOscillator(),amp=context.createGain();
    source.type=type;source.frequency.setValueAtTime(hz,time);
    source.frequency.exponentialRampToValueAtTime(to,time+length);
    amp.gain.setValueAtTime(.0001,time);
    amp.gain.linearRampToValueAtTime(level,time+attack);
    amp.gain.exponentialRampToValueAtTime(.0001,time+length);
    source.connect(amp).connect(bus);source.start(time);source.stop(time+length+.02);
  }
  const bass=[73.42,73.42,69.30,77.78],strings=[220,233.08,207.65,293.66];
  return (play,tension=0)=>{
    const now=context.currentTime;
    if(play!==active){
      active=play;next=now;beat=0;
      bus.gain.setTargetAtTime(play?1:0,now,play?.24:.075);
    }
    if(!play||now+.05<next)return;
    const t=Math.max(now,next),period=.96-.53*tension;
    const bar=(beat>>2)%4,root=bass[bar];
    filter.frequency.setTargetAtTime(340+880*tension,t,.28);
    if(beat%4===0){
      note(t,root,root*.992,.13,.37,period*5,'triangle');
      note(t,root*2.012,root*2,.055,.7,period*5,'triangle');
    }
    if(beat%4===2||tension>.6&&beat%2){
      const high=strings[bar];
      note(t,high,high*1.01,.026,.29,period*2.3,'triangle');
      note(t,high+2,high,.019,.32,period*2);
    }
    note(t,root*1.85,root*.75,.072+tension*.09,.015,.28);
    if(tension>.15)note(t+.15,root*2,root,.052*tension,.008,.16,'triangle');
    if(tension>.55)note(t+period*.54,root*4,root*3,.032,.012,.12,'triangle');
    next=t+period;beat=(beat+1)%16;
  };
}
