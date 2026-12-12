// Prefer dedicated ElevenLabs takes. If a take hasn't been recorded yet,
// re-pitch an existing city sample through the same SFX volume control.
const alternative={
  'kart-engine':'car-engine','kart-scrub':'bike-brake','kart-bump':'car-door',
  'lane-roll':'game-pool-roll','lane-release':'game-pool-cushion',
  'lane-strike':'game-pool-break','lane-spare':'game-pool-ball','lane-sweep':'game-pool-rack'
};
export function venueSound(bus,kart){
  let loop,loaded,skidAt=0;
  const name=(a,id)=>a.clip('sport-'+id)?'sport-'+id:alternative[id];
  function prepare(){
    const a=bus?.();if(!a)return;
    if(a.context!==loaded){
      loaded=a.context;
      for(const id of Object.keys(alternative))if(id.startsWith(kart?'kart':'lane'))a.load(name(a,id));
    }
    return a;
  }
  function note(hz,end,duration,level,type='sine'){
    const audio=prepare();if(!audio)return;
    const {context}=audio,t=context.currentTime,osc=context.createOscillator(),amp=context.createGain();
    osc.type=type;osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(end,t+duration);
    amp.gain.setValueAtTime(level,t);amp.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(amp).connect(audio.bus);osc.start(t);osc.stop(t+duration);
  }
  function play(id,gain,rate=1){
    const a=prepare();if(!a)return;
    const key=name(a,id);
    if(!a.play(key,{gain,rate:rate*(key.startsWith('sport-')?1:.72)}))note(122,43,.17,.075);
  }
  function stop(){
    if(!loop)return;
    const {source,level}=loop,t=source.context.currentTime;
    level.gain.setTargetAtTime(0,t,.02);source.stop(t+.12);loop=null;
  }
  function run(id,rate,gain){
    const a=prepare();if(!a){stop();return;}
    const {context}=a,t=context.currentTime,key=name(a,id);
    const buffer=a.ready.get(key)?.[0];
    if(!buffer)return;
    if(!loop){
      const source=context.createBufferSource(),level=context.createGain();
      source.buffer=buffer;source.loop=true;level.gain.value=0;
      source.connect(level).connect(a.bus);source.start();loop={source,level};
    }
    loop.source.playbackRate.setTargetAtTime(rate,t,.068);
    loop.level.gain.setTargetAtTime(gain,t,.058);
  }
  prepare();
  return {
    note,stop,play,
    motor(c){
      const v=c.finish===null?c.v:0;
      run('kart-engine',.67+.052*v+(c.gas?.083:0),.28+v*.009);
      if(Math.abs(c.side)>2.3&&v>8&&performance.now()>skidAt){
        play('kart-scrub',.23,1.18);skidAt=performance.now()+750;
      }
    },
    roll(power){run('lane-roll',.52+power*.005,.73);},
    hit(shot){
      stop();
      if(shot.label==='No pins'||shot.label==='Gutter')return;
      const heavy=shot.label==='Strike!'||parseInt(shot.label,10)>=5;
      play(heavy?'lane-strike':'lane-spare',.84,.94+shot.power*.001);
    }
  };
}
