// Pitched resonance and a short surface transient per venue.
// [fundamental, end, seconds, upper partial ratio, attack noise frequency]
const materials={
  tennis:[780,540,.078,1.92,3400],hockey:[390,288,.066,3.2,5100],
  football:[218,140,.092,3.48,1810],hoops:[164,78,.19,2.45,920],
  darts:[255,108,.12,3.1,2200],beat:[523,523,.098,2,5200]
};
export function stationContact(audio,game,kind,pan=0){
  if(!audio)return;
  const key='impact-'+game+'-'+kind;
  if(audio.clip(key)){
    if(audio.ready.has(key)){audio.play(key,{gain:.54,pan});return;}
    audio.load(key);
  }
  const ctx=audio.context,t=ctx.currentTime;
  const [start,end,d,ratio,hz]=materials[game];
  const p=ctx.createStereoPanner();p.pan.value=pan;p.connect(audio.bus);
  const rate=(kind==='wood'?.68:kind==='rail'?1.48:kind==='launch'?.74:1)*(.97+Math.random()*.06);
  const swish=game==='hoops'&&kind==='point';
  const len=swish?.26:d;
  for(let n=0;n<2&&!swish;n++){
    const osc=ctx.createOscillator(),env=ctx.createGain(),r=rate*(n===0?1:ratio);
    osc.frequency.setValueAtTime(start*r,t);osc.frequency.exponentialRampToValueAtTime(end*r,t+d);
    env.gain.setValueAtTime(.001,t);env.gain.linearRampToValueAtTime(n?.048:.13,t+.002);
    env.gain.exponentialRampToValueAtTime(.0001,t+d);
    osc.connect(env).connect(p);osc.start(t);osc.stop(t+d);
  }
  // Reuse one noise buffer across the whole match.
  let noise=buffers.get(ctx);
  if(!noise){
    noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.32),ctx.sampleRate);
    const channel=noise.getChannelData(0);
    for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1;
    buffers.set(ctx,noise);
  }
  const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),level=ctx.createGain();
  src.buffer=noise;f.type='bandpass';f.frequency.setValueAtTime(swish?5000:hz,t);
  f.frequency.exponentialRampToValueAtTime(swish?1100:hz*.6,t+len);
  level.gain.setValueAtTime(.001,t);level.gain.linearRampToValueAtTime(swish?.19:.12,t+(swish?.055:.001));
  level.gain.exponentialRampToValueAtTime(.0001,t+len);
  src.connect(f).connect(level).connect(p);src.start(t);src.stop(t+len+.01);src.onended=()=>p.disconnect();
}
const buffers=new WeakMap();
