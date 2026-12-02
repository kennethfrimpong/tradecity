import { createMusicRotation, recordings } from './recorded-music.js';
import { radioShows, stations } from './radio-programming.js';
import manifest from './sound-manifest.json';

const audioFiles=import.meta.glob('./assets/sound/*.mp3',{query:'?url',import:'default',eager:true});
const preference='tradecity.radio.settings';
const fade=2.7;
function settings(){
  try{return JSON.parse(localStorage.getItem(preference))??{};}catch{return {};}
}

export function createStationRadio(change){
  const saved=settings();
  let station=stations.find(item=>item.id===saved.station)??stations[0];
  let volume=Number.isFinite(saved.volume)?Math.max(0,Math.min(100,saved.volume)):66;
  let playing=false,track=null,show=null,line=null,error='',generation=0,showIndex=0,songs=0;
  let context,output,deck,pending,bed,voice,announcement,speechTimer,handOffTimer,lineFinished;
  let recent=Array.isArray(saved.recent)?saved.recent:[];
  const bufferCache=new Map();
  const rotate=createMusicRotation({history:recent,remember:history=>{recent=history;persist();}});
  function persist(){
    try{localStorage.setItem(preference,JSON.stringify({station:station.id,volume,recent}));}catch{}
  }
  function snapshot(){
    const elapsed=deck&&context ? context.currentTime-deck.started : 0;
    return {station,playing,track,show,line,volume,error,progress:deck?Math.min(1,elapsed/deck.duration):0};
  }
  function report(){change(snapshot());}
  function graph(){
    context??=new AudioContext();
    if(!output){output=context.createGain();output.gain.value=volume/100;output.connect(context.destination);}
    return context.resume();
  }
  function load(url){
    if(bufferCache.has(url))return bufferCache.get(url);
    const pending=fetch(url).then(response=>{
      if(!response.ok)throw new Error('Could not load audio');
      return response.arrayBuffer();
    }).then(bytes=>context.decodeAudioData(bytes)).catch(error=>{bufferCache.delete(url);throw error;});
    bufferCache.set(url,pending);
    if(bufferCache.size>4)bufferCache.delete(bufferCache.keys().next().value);
    return pending;
  }
  function start(buffer,level,seconds=.3,loop=false){
    const source=context.createBufferSource(), gain=context.createGain(),started=context.currentTime;
    source.buffer=buffer;source.loop=loop;
    gain.gain.setValueAtTime(0,started);
    gain.gain.linearRampToValueAtTime(level,started+seconds);
    source.connect(gain);gain.connect(output);
    source.onended=()=>{source.disconnect();gain.disconnect();};
    source.start();
    return {source,gain,started,duration:buffer.duration};
  }
  function end(channel,seconds=.16){
    if(!channel)return;
    const now=context.currentTime,gain=channel.gain.gain;
    try{
      gain.cancelAndHoldAtTime?.(now);
      gain.linearRampToValueAtTime(0,now+seconds);
      channel.source.stop(now+seconds+.015);
    }catch{}
  }
  function clear(){
    generation++;
    clearTimeout(handOffTimer);clearTimeout(speechTimer);
    if(announcement)window.speechSynthesis?.cancel();
    announcement=null;
    lineFinished?.();lineFinished=null;
    end(deck);end(bed);end(voice);
    deck=bed=voice=null;track=show=line=null;
    pending=null;
  }
  function stop(){
    playing=false;
    clear();
    report();
  }
  function choose(except){
    return rotate(station.tracks.map(id=>recordings[id]).filter(Boolean),new Set(except?[except]:[]));
  }
  async function playTrack(run){
    if(run!==generation||!playing)return;
    const current=pending??choose(track?.id);
    pending=null;
    if(!current){error='This station is unavailable.';stop();return;}
    const next=choose(current.id);
    try{
      const buffer=await load(current.url);
      if(run!==generation)return;
      const previous=deck;
      track=current;show=line=null;
      deck=start(buffer,.88,previous?fade:1.35);
      end(previous,fade);
      songs++;
      report();
      if(next)load(next.url).catch(()=>{});
      pending=next;
      handOffTimer=setTimeout(()=>{
        if(songs%2===0){
          end(deck,fade);deck=null;track=null;
          const programming=radioShows(station).shows;
          void playShow(programming[showIndex++%programming.length],run);
        }else void playTrack(run);
      },Math.max(500,1000*(buffer.duration-fade)));
    }catch{
      if(run!==generation)return;
      error='A recording couldn’t load. Try tuning again.';
      stop();
    }
  }
  async function speak(item,run){
    const filename=manifest.clips[item.id]?.files[0];
    const recording=audioFiles['./assets/sound/'+filename];
    if(recording){
      try{
        const buffer=await load(recording);
        if(run!==generation)return;
        const clip=voice=start(buffer,1,.055);
        await new Promise(resolve=>{
          lineFinished=resolve;
          speechTimer=setTimeout(resolve,clip.duration*1000+130);
        });
        lineFinished=null;
        return;
      }catch{}
    }
    if(run!==generation)return;
    await new Promise(resolve=>{
      const speech=window.speechSynthesis;
      const duration=Math.min(11000,Math.max(1700,item.text.split(/\s+/).length*390));
      lineFinished=resolve;
      if(speech){
        const utterance=new SpeechSynthesisUtterance(item.text);
        const voices=speech.getVoices().filter(v=>/^en[-_]/i.test(v.lang));
        const chosen=voices.filter(v=>/en[-_](GH|NG|ZA)/i.test(v.lang));
        utterance.voice=(chosen.length>=2?chosen:voices)[item.role]??null;
        utterance.lang=utterance.voice?.lang??'en-GH';
        utterance.rate=item.role?.94:.99;
        utterance.pitch=item.role?.94:1.03;
        utterance.volume=volume/100;
        announcement=utterance;
        utterance.onend=()=>{
          if(run===generation){clearTimeout(speechTimer);speechTimer=setTimeout(resolve,180);}
        };
        speech.speak(utterance);
      }
      speechTimer=setTimeout(resolve,duration+1800);
    });
    if(run===generation){lineFinished=null;if(announcement)window.speechSynthesis?.cancel();announcement=null;}
  }
  async function playShow(segment,run){
    if(run!==generation||!playing)return;
    show=segment;
    const backing=recordings[station.id==='rhythm'?'bassa-island-game-loop':station.id==='city'?'urban-theme':'chill-wave'];
    if(backing)load(backing.url).then(buffer=>{
      if(run===generation&&show===segment)bed=start(buffer,.14,.65,true);
    }).catch(()=>{});
    for(const item of segment.lines){
      if(run!==generation)return;
      line=item;report();
      await speak(item,run);
    }
    if(run!==generation)return;
    end(bed,1.4);bed=null;
    void playTrack(run);
  }
  async function tune(id,segment=null){
    const chosen=stations.find(item=>item.id===id);
    if(!chosen)return;
    if(playing&&station===chosen&&segment===null)return;
    clear();
    station=chosen;error='';playing=true;songs=showIndex=0;persist();report();
    const run=generation;
    try{await graph();}
    catch{if(run===generation){error='Tap the station to enable audio.';stop();}return;}
    if(run!==generation)return;
    pending=choose();
    if(pending)load(pending.url).catch(()=>{});
    const programming=radioShows(station);
    void playShow(programming.shows[segment ?? -1]??programming.ident,run);
  }
  window.addEventListener('pagehide',stop);
  return {snapshot,tune,stop,isPlaying:()=>playing,setVolume(value){
    volume=Number(value);
    if(output)output.gain.setTargetAtTime(volume/100,context.currentTime,.085);
    if(announcement)announcement.volume=volume/100;
    persist();report();
  }};
}
