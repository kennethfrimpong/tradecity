import {audioJobs} from './audio-jobs.js';
import {audioRotation} from './audio-rotation.js';
import {gameAnnouncer} from './game-calls.js';
import {createHuntScore} from './hunt-score.js';
import { commentaryMode,localCommentator } from './commentary.js';
import { commentaryVolume, onSoundLevels, soundLevels } from './sound-levels.js';
import manifest from './sound-manifest.json';
import { LINES } from './voice-lines.js';
import { nearbyVoiceGain } from './voice-distance.js';
import { playEntrySound } from './entry-sound.js';
import { playFeedbackSound,playPiloloSound,playResultSound,selectedResultSound } from './game-sound-cues.js';
import { createMusicRotation, fieldPlaylist, radioPlaylists, recordings } from './recorded-music.js';

// TradeCity's mix: looping ambience beds that crossfade with where you are and the time of
// day, footsteps that change with the floor, and one-shots for game events. The clips are
// made by tools/make-sounds.mjs; until they exist the old filtered-noise bed stands in.
const urls = import.meta.glob('./assets/sound/*.mp3', { query: '?url', import: 'default', eager: true });
const footstepUrls=import.meta.glob('./assets/footsteps/*.mp3',{query:'?url',import:'default',eager:true});
const footstepClips=Object.fromEntries(['stone','tile','trail','grass'].map(surface=>[
  'footstep-'+surface,{files:Array.from({length:6},(_,i)=>`${surface}-${i+1}.mp3`)},
]));
const urlOf = file => urls['./assets/sound/' + file] ?? footstepUrls['./assets/footsteps/' + file];
const clip = name => { const c = footstepClips[name] ?? manifest.clips?.[name]; return c && c.files.every(urlOf) ? c : null; };
const PREF = 'tradecity.sound', MUSIC_PREF = 'tradecity.music';
const STREET_CLIP_CACHE = 72;
const FOOTSTEP_GAIN = .5;
// Clips are normalised when made (beds by loudness, one-shots by peak); these set the balance.
// Positional sounds are the level heard right next to the source; distance takes them down.
const LEVELS = {
  bed: .8, 'step-pavement': .42, 'step-tile': .36,
  'footstep-stone': .52, 'footstep-tile': .47, 'footstep-trail': .50, 'footstep-grass': .49, pay: .6, cash: .7, stamp: .9, errand: .55, tick: .9, serve: .8, scoop: .7,
  'shop-door': .5, voice: .75, 'frozy-bell': .5, 'lift-ding': .32, 'lift-doors': .55, 'lift-hum': .9, map: .7,
  'car-engine': 1.6, 'trotro-engine': 1.8, 'car-horn': .75, 'van-door': .7, 'car-door': .6,
  goat: .55, sheep: .5, rooster: .3, 'far-horn': .2, 'far-moto': .3, 'far-dog': .22,
  'pet-bark': .6, 'pet-meow': .55, 'pet-rabbit': .5, 'pet-squirrel': .5, 'emote-clap': .5,
  'paw-pavement': .4, 'paw-tile': .36, 'door-slide': .3, 'bike-roll': 1.5, 'moto-engine': .8, 'bike-brake': .45, 'moto-brake': .5, 'bike-stand': .55,
};
// How busy the distant town sounds from each area.
const TOWN = { street: 1, market: .8, garden: .5, arcade: .5, kitchen: .6 };
const FROZY_CART = [7.75, 6.65], HAWKER = [20.35,35.93];
const spread = (min, max) => min + Math.random() * (max - min);

// Which beds play, and how loud, in each area. Street splits into day and night by the clock.
const BEDS = {
  street: { 'amb-street-day': 1 },
  kitchen: { 'amb-kitchen': 1, 'amb-street-day': .18 },
  arcade: { 'amb-arcade': 1 },
  market: { 'amb-market': 1, 'amb-street-day': .25 },
  garden: { 'amb-garden': 1, 'amb-street-day': .12 },
};

// How each kind of music source sounds: [low cut, high cut] in Hz. A shop radio is small and
// thin, the busker's speaker has bass, the mall plays through ceiling speakers.
const PILOLO_RECORDINGS={lift:'pilolo-camera-lift',reveal:'pilolo-area-reveal',collect:'pilolo-wood-pickup','all-sticks':'pilolo-wood-pickup'};
const TONES = { radio: [280, 3000], speaker: [90, 8000], pa: [110, 5200], shop: [140, 4600], performance: [55, 12000] };

export function createVisitSound() {
  const pickCall=gameAnnouncer(),takeFor=audioRotation();
  const quiet=()=>document.hidden||document.querySelector('[data-voice-state="speaking"]');
  let announcement,utterance;
  function stopCall(){
    if(announcement){announcement.stop();announcement=null;}
    // Avoid cancelling another feature's queued speech.
    if(utterance&&!globalThis.speechSynthesis?.pending)globalThis.speechSynthesis?.cancel();
    utterance=null;
  }
  window.addEventListener('tradecity-commentary',stopCall);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCall();});
  function callGame(event,caption){
    if(!event||document.hidden)return;
    const mode=commentaryMode(), t=performance.now();
    const audible=()=>enabled&&context?.state==='running'&&!adMuted&&!quiet()&&commentaryVolume()>0&&mode===commentaryMode();
    const synth=globalThis.speechSynthesis;
    const busy=()=>synth?.speaking||synth?.pending||announcement||utterance;
    const speak=audible()&&!busy();
    if(!speak&&!caption)return;
    const voice=speak&&globalThis.SpeechSynthesisUtterance&&
      synth&&localCommentator(synth.getVoices(),mode);
    const key=pickCall(event,speak?clip:()=>false,t,Math.random,!!voice,mode,!!caption);
    if(!key)return;
    const text=LINES[key.replace(/^(?:local|text)-/,'')]?.text;
    if(text)caption?.(text);
    if(!speak||key.startsWith('text-'))return;
    if(key.startsWith('local-')){
      const phrase=new SpeechSynthesisUtterance(text);
      phrase.voice=voice;phrase.lang=voice.lang;phrase.rate=mode==='normal'?1:1.08;
      phrase.pitch=mode==='normal'?1:0.94;
      phrase.volume=commentaryVolume()/100;
      utterance=phrase;
      phrase.onend=phrase.onerror=()=>{if(utterance===phrase)utterance=null;};
      try{synth.speak(phrase);}catch{utterance=null;}
      return;
    }
    const panel=document.querySelector('dialog[open]:has(.rec-match,.sport-scene)');
    void load(key).then(list=>{
      if(!list?.length||performance.now()-t>540||!audible()||busy()||panel&&!panel.open)return;
      play(key,{gain:commentaryVolume()/100,call:true});
    });
  }
  let huntScore, context, output, beds, sfx, world, muffle, noise, fallback, musicBus;
  let environment = soundLevels().environment / 100;
  onSoundLevels(levels => { environment = levels.environment / 100; if(!levels.commentary)stopCall(); mix(); });
  let enabled = false, indoor = false, zone = 'street', night = 0, started = false, adMuted = false;
  const buffers = new Map(), ready = new Map();
  const streetCache = new Set(), recentFootstep=new Map();
  const activeBeds = new Map(), decoding=audioJobs();
  const loops = new Map(), vehicles = new Map(), timers = {}, recent = [];
  // The listener: the player's position and the camera's facing, flattened onto the ground.
  const ear = { x: 0, y: 0, z: 0, fx: 0, fz: -1 };
  const speech = new Set();

  function rememberStreetClip(name) {
    if (!LINES[name]&&!/^(talk|call|scene)-/.test(name)) return;
    streetCache.delete(name);
    streetCache.add(name);
    if (streetCache.size > STREET_CLIP_CACHE) {
      const oldest = streetCache.values().next().value;
      streetCache.delete(oldest);
      ready.delete(oldest);
      buffers.delete(oldest);
    }
  }

  async function load(name) {
    if (buffers.has(name)) {
      if (ready.has(name)) rememberStreetClip(name);
      return buffers.get(name);
    }
    const c = clip(name);
    if (!c) return null;
    const pending = Promise.all(c.files.map(file => decoding(async()=>{
      const result = await fetch(urlOf(file),{signal:AbortSignal.timeout(10000)});
      if (!result.ok) throw new Error('Sound could not load');
      return context.decodeAudioData(await result.arrayBuffer());
    }))).then(list => {
      ready.set(name, list);
      rememberStreetClip(name);
      return list;
    }).catch(() => {
      buffers.delete(name);
      return null;
    });
    buffers.set(name, pending);
    return pending;
  }

  function targetLevels() {
    const levels = {};
    for (const [name, weight] of Object.entries(BEDS[zone] ?? BEDS.street)) {
      // Night swaps the street bed for its night version and quietens the busy interiors.
      if (name === 'amb-street-day') {
        levels['amb-street-day'] = (levels['amb-street-day'] ?? 0) + weight * (1 - night);
        levels['amb-street-night'] = (levels['amb-street-night'] ?? 0) + weight * night;
      } else levels[name] = (levels[name] ?? 0) + weight * (name === 'amb-market' || name === 'amb-garden' ? 1 - night * .6 : 1);
    }
    return levels;
  }

  function mix() {
    if (!context) return;
    const now = context.currentTime;
    output.gain.setTargetAtTime(enabled && !adMuted ? .9 * environment : 0, now, .05);
    const levels = targetLevels();
    if(started&&enabled&&!fallback){
      for(const [name,weight] of Object.entries(levels)){
        if(weight>0&&!activeBeds.has(name)&&clip(name))void startBed(name);
      }
    }
    for(const [name,bed] of activeBeds){
      const weight=enabled?levels[name]??0:0;
      bed.gain?.gain.setTargetAtTime(weight*LEVELS.bed,now,.8);
      if(weight>0){clearTimeout(bed.retire);bed.retire=null;}
      else if(!bed.retire)bed.retire=setTimeout(()=>{
        bed.source?.stop();bed.source?.disconnect();bed.gain?.disconnect();
        activeBeds.delete(name);
        ready.delete(name);buffers.delete(name);
      },5000);
    }
    // Walls take the top off traffic and the town outside.
    muffle.frequency.setTargetAtTime(indoor ? 650 : 16000, now, .3);
    world.gain.setTargetAtTime(indoor ? .55 : 1, now, .3);
    if (fallback) {
      fallback.outdoor.setTargetAtTime(indoor ? .028 : .10, now, .28);
      fallback.indoor.setTargetAtTime(indoor ? .115 : .005, now, .23);
    }
  }

  async function startBed(name){
    const bed={};
    activeBeds.set(name,bed);
    const [buffer]=(await load(name))??[];
    if(activeBeds.get(name)!==bed)return;
    if(!buffer){clearTimeout(bed.retire);activeBeds.delete(name);return;}
    const source=context.createBufferSource(),gain=context.createGain();
    Object.assign(bed,{source,gain});
    source.buffer=buffer;
    source.loop=true;
    gain.gain.value=0;
    source.connect(gain).connect(beds);
    source.start(0,Math.random()*buffer.duration);
    gain.gain.setTargetAtTime(enabled?(targetLevels()[name]??0)*LEVELS.bed:0,context.currentTime,.8);
  }

  function startBeds(){
    if(started)return;
    started=true;
    if(!Object.keys(manifest.clips??{}).some(n=>n.startsWith('amb-')&&clip(n)))startFallback();
    else mix();
    // Start with cues that need immediate feedback. Tables warm their own
    // sounds on approach, and other zones stream in at the crossfade.
    for(const name of ['tick','map','footstep-stone','step-pavement','step-tile','bike-stand','bike-brake','moto-brake','scoop','shop-door'])void load(name);
  }

  // The original synthesized bed, used only when no clips have been generated.
  function startFallback() {
    noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const samples = noise.getChannelData(0);
    let filtered = 0;
    for (let i = 0; i < samples.length; i++) { filtered = filtered * .917 + (Math.random() * 2 - 1) * .083; samples[i] = filtered; }
    const bed = (frequency, type) => {
      const source = context.createBufferSource(), gain = context.createGain(), filter = context.createBiquadFilter();
      filter.type = type; filter.frequency.value = frequency; filter.Q.value = .3;
      source.buffer = noise; source.loop = true; gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(beds); source.start();
      return gain.gain;
    };
    fallback = { outdoor: bed(480, 'lowpass'), indoor: bed(138, 'bandpass') };
    mix();
  }

  function prepare() {
    if (context) return true;
    if (!window.AudioContext) return false;
    context = new window.AudioContext();
    output = context.createGain();
    output.gain.value = 0;
    output.connect(context.destination);
    beds = context.createGain();
    sfx = context.createGain();
    world = context.createGain();
    muffle = context.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 16000;
    musicBus = context.createGain();
    // Music swells in when you arrive: quiet for a couple of seconds, then slowly up to its level.
    musicBus.gain.setValueAtTime(0, context.currentTime);
    if (musicOn) {
      musicBus.gain.linearRampToValueAtTime(MUSIC_LEVEL * .25, context.currentTime + 2.5);
      musicBus.gain.linearRampToValueAtTime(MUSIC_LEVEL, context.currentTime + 14);
    }
    beds.connect(output);
    sfx.connect(output);
    musicBus.connect(output);
    huntScore=createHuntScore(context,musicBus);
    world.connect(muffle).connect(output);
    return true;
  }

  function setEnabled(value) {
    if (!prepare()) return false;
    enabled = value;
    if(!enabled){spoken++;stopCall();}
    try { localStorage.setItem(PREF, enabled ? 'on' : 'off'); } catch {}
    if (enabled) {
      globalThis.speechSynthesis?.getVoices?.(); // Let browsers populate the local voice list before the first roll.
      context.resume().catch(() => {}); startBeds();

    }
    mix();
    return enabled;
  }

  let talking = null,spoken=0;
  function play(name, { gain = 1, rate = 1, pan = 0, bus = sfx, solo = false, take, limit, call = false } = {}) {
    if (!enabled || context?.state !== 'running') return false;
    if(!buffers.has(name)&&!clip(name))return false;
    const stamp=performance.now();
    const cold=!ready.has(name);
    // Never layer a late sample over a synthesised fallback.
    if(cold&&/^(footstep-|paw-|step-|game-pool-|bike-brake|moto-brake|pilolo-)/.test(name)){
      void load(name);return false;
    }
    const speechTurn=solo?++spoken:spoken;
    load(name).then(list => {
      if(!list?.length||!enabled||adMuted||document.hidden||context.state!=='running'||
        (solo&&speechTurn!==spoken)||(cold&&performance.now()-stamp>(solo?1600:450)))return;
      const source = context.createBufferSource(), level = context.createGain(), panner = context.createStereoPanner();
      source.buffer = list[take!=null&&list[take]?take:takeFor(name,list.length)];
      source.playbackRate.value = rate;
      level.gain.value = gain * (LEVELS[name] ?? (LINES[name] ? LEVELS.voice : .7));
      panner.pan.value = pan;
      source.connect(level).connect(panner).connect(bus);
      if(call){
        announcement=source;
        source.onended=()=>{if(announcement===source)announcement=null;};
      }
      if(limit)source.start(0,0,limit);
      else source.start();
      recent.push(name); if (recent.length > 24) recent.shift();
      // A new line of dialogue cuts off the one before it.
      if (solo) { try { talking?.stop(); } catch {} talking = source; }
    });
    return true;
  }

  // Loudness and left-right position of a sound at (x, z) for the listener; silent beyond `reach` metres.
  function placement(x, z, reach) {
    const dx = x - ear.x, dz = z - ear.z, distance = Math.hypot(dx, dz);
    const near = Math.max(0, 1 - distance / reach);
    const pan = distance < .5 ? 0 : Math.max(-1, Math.min(1, (dz * ear.fx - dx * ear.fz) / distance)) * .85;
    return { gain: near * near, pan };
  }
  function playAt(name, x, z, { reach = 30, ...options } = {}) {
    const where = placement(x, z, reach);
    return where.gain > .003 && play(name, { ...options, gain: (options.gain ?? 1) * where.gain, pan: where.pan, bus: world });
  }

  // Someone talking nearby whose words you read in a bubble: a muffled stretch of a recorded
  // voice, low-passed until only the rise and fall of speech is left. Stands in until every
  // line is recorded.
  const MURMUR = {
    f: ['abena-hello', 'abena-advance', 'abena-lunch', 'akosua-hello', 'ama-hello', 'adwoa-order', 'esi-order', 'naa-thanks', 'maame-thanks', 'shopF-1', 'shopF-2', 'shopF-food'],
    m: ['yaw-hello', 'yaw-call', 'kwame-order', 'kofi-thanks', 'shopM-1', 'shopM-2', 'shopM-food'],
  };
  const lastMurmur=new Map();
  const voiceDistance = p => Math.hypot(p.x - ear.x, p.y - ear.y, p.z - ear.z);
  function sleepAt(position, blocked) {
    if(!enabled || context?.state!=='running' || voiceDistance(position)>=8 || blocked(ear,position))return;
    const where=placement(position.x,position.z,8), now=context.currentTime;
    const breath=context.createBufferSource(), filter=context.createBiquadFilter(), tone=context.createOscillator();
    const level=context.createGain(), panner=context.createStereoPanner();
    breath.buffer=whiteNoise();
    filter.type='bandpass';filter.frequency.value=290;filter.Q.value=.8;
    // A nasal inhale with a soft palate flutter, then a quiet breath out.
    const pitch=112+Math.random()*26;
    tone.type='triangle';tone.frequency.setValueAtTime(pitch,now);tone.frequency.linearRampToValueAtTime(pitch*1.35,now+.46);
    tone.frequency.linearRampToValueAtTime(pitch*.82,now+.92);
    const flutter=context.createOscillator(),depth=context.createGain();
    flutter.frequency.value=19+Math.random()*6;depth.gain.value=24;
    flutter.connect(depth).connect(tone.frequency);flutter.start(now);flutter.stop(now+.96);
    filter.frequency.setValueAtTime(390,now);filter.frequency.linearRampToValueAtTime(720,now+.6);
    filter.frequency.linearRampToValueAtTime(245,now+1.6);
    const gain=where.gain*.105;
    level.gain.setValueAtTime(0,now);
    level.gain.linearRampToValueAtTime(gain,now+.21);
    level.gain.linearRampToValueAtTime(gain*.27,now+.48);
    level.gain.linearRampToValueAtTime(gain*.5,now+.58);
    level.gain.linearRampToValueAtTime(0,now+.90);
    level.gain.linearRampToValueAtTime(gain*.37,now+1.21);
    level.gain.linearRampToValueAtTime(0,now+1.75);
    panner.pan.value=where.pan;
    tone.connect(level);breath.connect(filter).connect(level);level.connect(panner).connect(world);
    breath.start(now,Math.random());breath.stop(now+1.78);tone.start(now);tone.stop(now+.90);
    let live=true;
    breath.onended=()=>{live=false;flutter.disconnect();depth.disconnect();breath.disconnect();filter.disconnect();tone.disconnect();level.disconnect();panner.disconnect();};
    return ()=>{
      if(!live)return;
      const time=context.currentTime;
      if(level.gain.cancelAndHoldAtTime)level.gain.cancelAndHoldAtTime(time);
      else {const current=level.gain.value;level.gain.cancelScheduledValues(time);level.gain.setValueAtTime(current,time);}
      level.gain.linearRampToValueAtTime(0,time+.045);
      breath.stop(time+.055);tone.stop(time+.055);
    };
  }
  function mixSpeech(voice, now, first = false) {
    const p = voice.position;
    const distance = voiceDistance(p);
    if (now >= voice.checkAt && distance < 16) {
      voice.muffled = voice.blocked(ear, p);
      voice.checkAt = now + .14;
    }
    voice.target = nearbyVoiceGain(distance) * LEVELS.voice * (voice.muffled ? .25 : 1) * voice.strength;
    const pan = placement(p.x, p.z, 16).pan;
    const cutoff = Math.min(voice.ceiling, voice.muffled ? 780 : Math.max(3500, 13500 - distance * 685));
    if (first) {
      voice.gain.value = voice.target;
      voice.pan.value = pan;
      voice.cutoff.value = cutoff;
    } else {
      voice.gain.setTargetAtTime(voice.target, now, .085);
      voice.pan.setTargetAtTime(pan, now, .085);
      voice.cutoff.setTargetAtTime(cutoff, now, .1);
    }
  }
  function speechSource(name, buffer, rate, position, blocked, strength = 1, ceiling = Infinity) {
    const source = context.createBufferSource(), level = context.createGain();
    const panner = context.createStereoPanner(), filter = context.createBiquadFilter();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    filter.type = 'lowpass';
    filter.Q.value = .55;
    if(name.startsWith('game-commentator-'))strength*=commentaryVolume()/100;
    const voice = {name, source, position, blocked, strength, ceiling, checkAt:0, muffled:false, gain:level.gain, pan:panner.pan, cutoff:filter.frequency};
    mixSpeech(voice, context.currentTime, true);
    filter.connect(level).connect(panner).connect(output);
    speech.add(voice);
    source.addEventListener('ended', () => {
      speech.delete(voice);
      source.disconnect(); filter.disconnect(); level.disconnect(); panner.disconnect();
    }, {once:true});
    return {source, filter};
  }
  function interruptSpeech(position) {
    for (const voice of speech) {
      if (voice.position !== position) continue;
      speech.delete(voice);
      const now = context.currentTime;
      voice.gain.cancelScheduledValues(now);
      voice.gain.setTargetAtTime(0, now, .018);
      voice.source.stop(now + .085);
    }
  }
  const unblocked = () => false;
  function talk(name, x, z, rate, { stillSpeaking, onPlay, onMissing, position = {x, y:ear.y, z}, blocked = unblocked }) {
    if (!enabled || context?.state !== 'running' || voiceDistance(position) >= 16) return;
    if (!clip(name)) { onMissing(); return; }
    const start = list => {
      if (!stillSpeaking() || !enabled || context.state !== 'running') return;
      if (voiceDistance(position) >= 16) return;
      if (!list?.length) { onMissing(); return; }
      rememberStreetClip(name);
      const {source,filter} = speechSource(name, list[takeFor(name,list.length)], rate, position, blocked);
      source.connect(filter);
      source.start();
      recent.push(name); if (recent.length > 24) recent.shift();
      const duration=source.buffer.duration/rate;
      if(voiceDistance(position)<7&&!blocked(ear,position))duckAmbience(Math.min(duration,4));
      onPlay(duration);
    };
    const cached = ready.get(name);
    if (cached) start(cached);
    else void load(name).then(start);
  }

  function murmur(x, z, voice = 'f', seconds = 2, position = {x, y:ear.y, z}, blocked = unblocked) {
    if (!enabled || context?.state !== 'running') return false;
    const names = MURMUR[voice] ?? MURMUR.f;
    for (const name of names) if (!buffers.has(name)) load(name);
    const loaded = names.filter(name => ready.get(name)?.length);
    if (!loaded.length || voiceDistance(position) >= 16 || seconds < .22) return false;
    const oldest=Math.min(...loaded.map(clip=>lastMurmur.get(clip)??0));
    const choices=loaded.filter(clip=>(lastMurmur.get(clip)??0)===oldest);
    const clip=choices[Math.floor(Math.random()*choices.length)];
    lastMurmur.set(clip,performance.now());
    const buffer = ready.get(clip)[0];
    const rate = spread(.93, 1.07), length = Math.min(seconds, buffer.duration / rate - .1);
    const offset = Math.random() * Math.max(0, buffer.duration - length * rate);
    const {source,filter} = speechSource('murmur', buffer, rate, position, blocked, .46, 700);
    const envelope = context.createGain(), now = context.currentTime;
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(1, now + .08);
    envelope.gain.setValueAtTime(1, now + Math.max(.09, length - .15));
    envelope.gain.linearRampToValueAtTime(0, now + length);
    source.connect(envelope).connect(filter);
    source.addEventListener('ended', () => envelope.disconnect(), {once:true});
    source.start(now, offset, length * rate);
    return true;
  }

  // Music (src/music.js): loops made in a worker, then placed in the world like any sound.
  // { key, style, variant, x, z, reach, level, tone, room }: room true means the listener is in
  // the same room as the music; false means a wall is between them; absent means open air.
  let maker, asked = 0, musicOn = (() => { try { return localStorage.getItem(MUSIC_PREF) !== 'off'; } catch { return true; } })();
  const MUSIC_LEVEL = .55;
  const tunes = new Map(), players = new Map();
  const unavailable = new Set();
  const savedHistory = (() => { try { return JSON.parse(localStorage.getItem('tradecity.recentTracks')) ?? []; } catch { return []; } })();
  const rotate = createMusicRotation({ history: Array.isArray(savedHistory) ? savedHistory : [], remember(ids) {
    try { localStorage.setItem('tradecity.recentTracks', JSON.stringify(ids)); } catch {}
  } });
  const rotateBed = createMusicRotation();
  let sceneryBed = null;
  let eventMusic = null;
  function tune(style, variant) {
    const name = style + ':' + variant;
    if (!tunes.has(name)) {
      tunes.set(name, null);
      maker ??= new Worker(new URL('./music-worker.js', import.meta.url), { type: 'module' });
      const id = ++asked;
      const done = ({ data }) => {
        if (data.id !== id) return;
        maker.removeEventListener('message', done);
        const buffer = context.createBuffer(1, data.samples.length, data.sampleRate);
        buffer.copyToChannel(data.samples, 0);
        tunes.set(name, { buffer, bpm: data.bpm });
      };
      maker.addEventListener('message', done);
      maker.postMessage({ id, style, variant });
    }
    return tunes.get(name);
  }
  function retire(player) {
    const now = context.currentTime;
    player.gain.gain.setTargetAtTime(0, now, .25);
    if (player.element) {
      setTimeout(() => {
        player.element.pause(); player.element.removeAttribute('src'); player.element.load();
        player.source.disconnect(); player.low.disconnect(); player.high.disconnect(); player.gain.disconnect(); player.pan.disconnect();
      }, 1300);
    } else {
      try { player.source.stop(now + 1.6); } catch {}
    }
  }
  // Each source is a station: it plays a song for about a minute and a quarter (two or three
  // times round), then moves on to the next of its eight. Stations keep time while you're away,
  // like a real radio, so coming back you hear a later song.
  const SONGS = 8, SLOT = 75;
  const phaseOf = key => { let h = 7; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 1000) / 1000 * SLOT * SONGS; };
  function onAir(m, now) {
    const clock = now + phaseOf(m.key), slot = Math.floor(clock / SLOT);
    return { id: (m.variant ?? 0) * SONGS + slot % SONGS, next: (m.variant ?? 0) * SONGS + (slot + 1) % SONGS, into: clock % SLOT, left: SLOT - clock % SLOT };
  }
  function begin(made, name, offset) {
    const now = context.currentTime;
    const source = context.createBufferSource(), low = context.createBiquadFilter(), high = context.createBiquadFilter();
    const gain = context.createGain(), pan = context.createStereoPanner();
    source.buffer = made.buffer; source.loop = true;
    low.type = 'highpass'; high.type = 'lowpass'; gain.gain.value = 0;
    source.connect(low).connect(high).connect(gain).connect(pan).connect(musicBus);
    source.start(now, offset % made.buffer.duration);
    return { name, source, low, high, gain, pan, bpm: made.bpm, start: now - offset, born: now };
  }
  function beginRecording(track, destination, onEnd) {
    const element = new Audio();
    element.preload = 'auto';
    const source = context.createMediaElementSource(element);
    const low = context.createBiquadFilter(), high = context.createBiquadFilter();
    const gain = context.createGain(), pan = context.createStereoPanner();
    low.type = 'highpass'; low.frequency.value = 35;
    high.type = 'lowpass'; high.frequency.value = 20000;
    gain.gain.value = 0;
    source.connect(low).connect(high).connect(gain).connect(pan).connect(destination);
    const playback = { name: track.id, element, source, low, high, gain, pan, bpm: track.bpm ?? 110, born: context.currentTime };
    const fail = () => { if (!playback.retired) { playback.failed = true; unavailable.add(track.id); } };
    element.addEventListener('error', fail, { once: true });
    element.addEventListener('ended', () => { if (!playback.retired) onEnd?.(); }, { once: true });
    element.src = track.url;
    element.play().catch(fail);
    return playback;
  }

  function chooseRecording(m, player) {
    if (m.track) return unavailable.has(m.track) ? null : recordings[m.track];
    if (m.recorded === false) return null;
    if (player?.element && player.style === m.style && !player.element.ended && !player.failed) return recordings[player.name];
    const used = new Set([...players.values()].filter(p => p.element && !p.element.ended && !p.failed).map(p => p.name));
    return rotate((radioPlaylists[m.style] ?? []).filter(track => !unavailable.has(track.id)), used);
  }

  function recordedBed() {
    const playlist = fieldPlaylist(zone, night).filter(track => !unavailable.has(track.id));
    if (sceneryBed && (!playlist.some(track => track.id === sceneryBed.name) || sceneryBed.element.ended || sceneryBed.failed)) {
      sceneryBed.retired = true; retire(sceneryBed); sceneryBed = null;
    }
    if (!sceneryBed && playlist.length) {
      sceneryBed = beginRecording(rotateBed(playlist), beds);
      sceneryBed.gain.gain.setTargetAtTime(.20, context.currentTime, .55);
    }
  }

  function stinger() {
    if (!musicOn || !enabled || !context) return;
    if (eventMusic) { eventMusic.retired = true; retire(eventMusic); }
    const track = rotate((radioPlaylists.events ?? []).filter(track => !unavailable.has(track.id)));
    if (!track) { eventMusic = null; return; }
    const player = eventMusic = beginRecording(track, musicBus);
    player.gain.gain.setTargetAtTime(.28, context.currentTime, .15);
    setTimeout(() => {
      if (eventMusic !== player) return;
      eventMusic = null; player.retired = true; retire(player);
    }, 6500);
  }
  // Synthesised game sounds use white noise of their own: the shared `noise` buffer is only made
  // when the recorded beds are missing, and it is too dark for clicks and taps.
  let whiteBuffer=null;
  function whiteNoise() {
    if (whiteBuffer) return whiteBuffer;
    whiteBuffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const samples = whiteBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    return whiteBuffer;
  }
  const gameTimbres={
    dots:[1850,.095,.12],
    'eight-ball':[1840,.055,.28],'mini-golf':[1280,.058,.22],golf:[2200,.085,.28],
  };
  // Table-game taps (dots, mini-golf) have no recorded takes: they are always
  // synthesised, from white noise that exists whether or not the recorded beds loaded.
  function gameCue(game,last) {
    if (!enabled || context?.state !== 'running' || !gameTimbres[game]) return;
    const white=whiteNoise();
    const [frequency,decay,level]=gameTimbres[game];
    const impact=(delay,frequency,decay,level)=>{
      const start=context.currentTime+delay;
      const source=context.createBufferSource(), filter=context.createBiquadFilter(), gain=context.createGain();
      source.buffer=white;filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=1.1;
      // These levels were set against the old smoothed noise; match its loudness at this pitch.
      const dark=.083/Math.sqrt(1.841-1.834*Math.cos(2*Math.PI*frequency/context.sampleRate));
      gain.gain.setValueAtTime(level*dark,start);gain.gain.exponentialRampToValueAtTime(.001,start+decay);
      source.connect(filter).connect(gain).connect(sfx);
      source.start(start,Math.random()*2,decay+.01);
      source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
    };
    impact(0,frequency,decay,level);
    if(game==='eight-ball'&&last.first>0)impact(last.break ? .18 : .25,frequency*1.28,.068,level*.75);
    if(game==='mini-golf'&&last.holed)impact(.83,frequency*.50,.14,level*.58);
  }

  function golfSound(kind,strength=.6,pan=0) {
    if (!enabled || context?.state !== 'running') return;
    const level=Math.max(.05,Math.min(1,strength));
    const recorded='impact-golf-'+kind;
    if(clip(recorded)){
      if(ready.has(recorded)&&play(recorded,{gain:level,pan,rate:spread(.97,1.03)}))return;
      void load(recorded);
    }
    const white=whiteNoise();
    const now=context.currentTime;
    const panner=context.createStereoPanner();panner.pan.value=Math.max(-1,Math.min(1,pan));panner.connect(sfx);
    const burst=(delay,type,frequency,q,decay,gain)=>{
      const source=context.createBufferSource(),filter=context.createBiquadFilter(),amp=context.createGain();
      source.buffer=white;filter.type=type;filter.frequency.value=frequency;filter.Q.value=q;
      amp.gain.setValueAtTime(Math.max(.0005,gain),now+delay);amp.gain.exponentialRampToValueAtTime(.0004,now+delay+decay);
      source.connect(filter).connect(amp).connect(panner);
      source.start(now+delay,Math.random()*2,decay+.02);
      source.onended=()=>{source.disconnect();filter.disconnect();amp.disconnect();};
    };
    const tone=(delay,freqStart,freqEnd,decay,gain,type='sine')=>{
      const osc=context.createOscillator(),amp=context.createGain();
      osc.type=type;osc.frequency.setValueAtTime(freqStart,now+delay);
      if(freqEnd!==freqStart)osc.frequency.exponentialRampToValueAtTime(Math.max(20,freqEnd),now+delay+decay);
      amp.gain.setValueAtTime(Math.max(.0005,gain),now+delay);amp.gain.exponentialRampToValueAtTime(.0004,now+delay+decay);
      osc.connect(amp).connect(panner);osc.start(now+delay);osc.stop(now+delay+decay+.02);
      osc.onended=()=>{osc.disconnect();amp.disconnect();};
    };
    if(kind==='whoosh'){
      burst(0,'bandpass',spread(520,700),.7,.16,.14*level);
    }else if(kind==='driver'||kind==='wood'){
      burst(0,'bandpass',spread(1650,2050),1.5,.065,.42*level);
      tone(0,spread(255,295),92,.085,.28*level,'triangle');
      tone(0,1180,520,.045,.11*level,'sine');
    }else if(kind==='iron'||kind==='wedge'){
      burst(0,'bandpass',spread(2300,2800),1.8,.055,.36*level);
      burst(.015,'highpass',1400,.7,.085,.16*level);
      tone(0,kind==='wedge'?640:spread(420,510),140,.06,.18*level,'triangle');
    }else if(kind==='reverse'){
      tone(0,720,720,.14,.12*level);
    }else if(kind==='putter'){
      burst(0,'bandpass',spread(820,1040),1.6,.035,.18*level);
      tone(0,spread(240,290),155,.045,.12*level,'sine');
    }else if(kind==='bounce'){
      burst(0,'lowpass',spread(320,440),.8,.07,.24*level);
      tone(0,110,65,.065,.12*level,'sine');
    }else if(kind==='sand'){
      burst(0,'bandpass',spread(1700,2300),.6,.22,.32*level);
      burst(.02,'lowpass',480,.7,.14,.18*level);
    }else if(kind==='water'){
      tone(0,460,180,.11,.22*level,'sine');
      tone(.06,280,520,.14,.12*level,'sine');
      burst(.02,'bandpass',spread(900,1300),.7,.34,.36*level);
    }else if(kind==='pin'){
      tone(0,2560,2420,.11,.13*level,'triangle');
      tone(.04,1890,1750,.14,.11*level,'sine');
      burst(0,'bandpass',3200,2.5,.05,.15*level);
    }else if(kind==='cup'){
      tone(0,1180,960,.065,.18,'triangle');
      tone(.055,890,710,.085,.16,'triangle');
      tone(.09,155,105,.15,.14,'sine');
      burst(.05,'bandpass',1350,1.9,.07,.16);
    }else if(kind==='lip'){
      tone(0,940,680,.05,.13,'triangle');
      burst(0,'bandpass',1900,2.4,.04,.12);
    }else if(kind==='trunk'){
      tone(0,spread(185,225),98,.09,.24*level,'triangle');
      burst(0,'lowpass',520,.9,.07,.24*level);
    }else if(kind==='cart'||kind==='shuttle'||kind==='rail'){
      tone(0,spread(135,165),78,.1,.2*level,'sine');
      burst(0,'bandpass',920,1.2,.06,.22*level);
    }else if(kind==='cheer'){
      for(let i=0;i<14;i++){
        burst(.04+Math.random()*.85,'bandpass',spread(1100,2500),1.3,.05,.075*level);
      }
    }
    setTimeout(()=>panner.disconnect(),1200);
  }

  let golfCartVoice=null;
  function golfCart(speed=0) {
    if (!enabled || context?.state !== 'running') {
      if (golfCartVoice) { golfCartVoice.gain.gain.setTargetAtTime(0, context?.currentTime??0, .06); }
      return;
    }
    const mag=Math.min(1,Math.abs(speed)/9);
    if (!golfCartVoice) {
      if (mag<.02) return;
      const osc=context.createOscillator(),filter=context.createBiquadFilter(),gain=context.createGain();
      osc.type='triangle';osc.frequency.value=84;
      filter.type='lowpass';filter.frequency.value=260;filter.Q.value=1.2;gain.gain.value=0;
      osc.connect(filter).connect(gain).connect(sfx);osc.start();
      golfCartVoice={osc,filter,gain};
    }
    const now=context.currentTime,v=golfCartVoice;
    v.osc.frequency.setTargetAtTime(72+mag*130,now,.08);
    v.filter.frequency.setTargetAtTime(200+mag*340,now,.1);
    v.gain.gain.setTargetAtTime(mag>.02?.04+.06*mag:0,now,.09);
  }

  // Pool: hard ball clicks and soft kisses, the break, a cushion's dull thud, a rattle in the
  // jaws, the drop into a pocket, the tip on the cue ball and the rack being set. Recorded
  // takes (game-pool-*) are used once they exist; until then each one is synthesised.
  const poolClips={ball:'game-pool-ball',kiss:'game-pool-kiss',break:'game-pool-break',rail:'game-pool-cushion',
    rattle:'game-pool-rattle',pocket:'game-pool-pocket',cue:'game-pool-cue',rack:'game-pool-rack'};
  function oware(kind,strength,chain){
    if(!enabled||context?.state!=='running')return;
    if(chain){
      playFeedbackSound(context,sfx,'seeds',chain);
      if(chain.finish)callGame('oware-chain');
    }
    const now=context.currentTime,wood=kind==='wood'||kind==='bank',pickup=kind==='pickup';
    const count=pickup?4:kind==='bank'?3:1;
    for(let i=0;i<count;i++){
      const at=now+i*.042,osc=context.createOscillator(),amp=context.createGain();
      const hz=wood?spread(370,510):spread(1300,1860),decay=wood?.072:.032;
      osc.type=wood?'sine':'triangle';osc.frequency.setValueAtTime(hz,at);osc.frequency.exponentialRampToValueAtTime(hz*.69,at+decay);
      amp.gain.setValueAtTime(.001,at);amp.gain.linearRampToValueAtTime((wood?.17:.096)*strength/(1+i*.22),at+.002);
      amp.gain.exponentialRampToValueAtTime(.0001,at+decay);
      osc.connect(amp).connect(sfx);osc.start(at);osc.stop(at+decay+.001);
      osc.onended=()=>{osc.disconnect();amp.disconnect();};
    }
  }
  function poolSound(kind,strength=.5,pan=0) {
    if (!enabled || context?.state !== 'running') return;
    const level=Math.max(.04,Math.min(1,strength));
    const recorded=poolClips[kind];
    const fixed=kind==='break'||kind==='rack'||kind==='rattle';
    if (recorded && clip(recorded) && play(recorded,{gain:fixed?.9:.25+.75*level,pan,rate:spread(.96,1.04)})) return;
    const white=whiteNoise();
    const now=context.currentTime;
    const panner=context.createStereoPanner();panner.pan.value=pan;panner.connect(sfx);
    const burst=(delay,type,frequency,q,decay,gain)=>{
      const source=context.createBufferSource(),filter=context.createBiquadFilter(),amp=context.createGain();
      source.buffer=white;filter.type=type;filter.frequency.value=frequency;filter.Q.value=q;
      amp.gain.setValueAtTime(gain,now+delay);amp.gain.exponentialRampToValueAtTime(.0005,now+delay+decay);
      source.connect(filter).connect(amp).connect(panner);
      source.start(now+delay,Math.random()*2,decay+.02);
      source.onended=()=>{source.disconnect();filter.disconnect();amp.disconnect();};
    };
    const tone=(delay,frequency,decay,gain,type='sine')=>{
      const osc=context.createOscillator(),amp=context.createGain();
      osc.type=type;osc.frequency.value=frequency;
      amp.gain.setValueAtTime(gain,now+delay);amp.gain.exponentialRampToValueAtTime(.0005,now+delay+decay);
      osc.connect(amp).connect(panner);osc.start(now+delay);osc.stop(now+delay+decay+.02);
      osc.onended=()=>{osc.disconnect();amp.disconnect();};
    };
    if(kind==='ball'||kind==='kiss'){
      const soft=kind==='kiss'?.35:1;
      burst(0,'bandpass',spread(3300,3900),2.2,.035,.55*level*soft);
      tone(0,spread(2550,2850),.045,.16*level*soft,'triangle');
    }else if(kind==='break'){
      // One big crack, then the rack scattering into a spray of smaller clicks.
      burst(0,'bandpass',2600,1.2,.06,.8);tone(0,2300,.06,.22,'triangle');
      for(let i=0;i<14;i++)burst(.04+Math.random()*.7,'bandpass',spread(2900,4100),2.4,.03,(.32-.016*i)*Math.random()+.05);
      for(let i=0;i<4;i++)burst(.25+Math.random()*.8,'lowpass',480,.8,.08,.18);
    }else if(kind==='rattle'){
      for(const at of [0,.09])burst(at,'lowpass',620,.9,.07,.4*level+.1);
      tone(0,140,.1,.2);tone(.09,150,.1,.16);
    }else if(kind==='rack'){
      for(let i=0;i<9;i++)burst(i*.07+Math.random()*.03,'bandpass',spread(2800,3700),2.2,.03,.16+.04*Math.random());
      burst(.75,'lowpass',700,.8,.08,.22);
    }else if(kind==='rail'){
      burst(0,'lowpass',520,.8,.09,.42*level);
      tone(0,spread(120,150),.11,.22*level);
    }else if(kind==='pocket'){
      burst(0,'lowpass',380,.7,.12,.38*level+.1);
      tone(.01,92,.18,.24);
      for(let i=1;i<4;i++)burst(.06+i*.055,'bandpass',900-i*120,3,.04,.08/i);
    }else if(kind==='cue'){
      burst(0,'bandpass',1900,1.6,.03,.45*level+.08);
      tone(0,spread(980,1080),.03,.1*level,'triangle');
    }
    setTimeout(()=>panner.disconnect(),900);
  }

  // Balls rolling on the cloth: a low rumble that follows how fast everything is moving.
  let poolRollVoice=null;
  function poolRoll(level=0,pan=0) {
    if (!enabled || context?.state !== 'running') return;
    level=Math.max(0,Math.min(1,level));
    if (clip('game-pool-roll')) { steer('pool-roll','game-pool-roll',level,{bus:sfx,pan,rate:.9+.25*level}); return; }
    if (!poolRollVoice) {
      if (level<.01) return;
      const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain(),panner=context.createStereoPanner();
      source.buffer=whiteNoise();source.loop=true;filter.type='lowpass';filter.frequency.value=220;filter.Q.value=.7;gain.gain.value=0;
      source.connect(filter).connect(gain).connect(panner).connect(sfx);source.start();
      poolRollVoice={source,filter,gain,panner};
    }
    const now=context.currentTime,v=poolRollVoice;
    v.gain.gain.setTargetAtTime(level*.3,now,.08);
    v.filter.frequency.setTargetAtTime(160+260*level,now,.1);
    v.panner.pan.setTargetAtTime(pan,now,.1);
  }

  let duckUntil=0;
  function duckAmbience(seconds) {
    const now=context.currentTime;
    duckUntil=Math.max(duckUntil,now+seconds);
    beds.gain.cancelScheduledValues(now);
    beds.gain.setTargetAtTime(.68,now,.065);
    beds.gain.setTargetAtTime(1,duckUntil,.16);
  }
  function rememberCue(cue) {
    recent.push(cue);
    if(recent.length>24)recent.shift();
  }
  function resultMusic(tone) {
    if (!enabled || context?.state !== 'running') return;
    duckAmbience(.75);
    playResultSound(context,sfx,selectedResultSound(),tone);
    rememberCue('result-'+tone);
  }
  function feedback(cue,options) {
    if(options?.call)callGame(options.call,options.caption);
    if (!enabled || context?.state !== 'running') return;
    if(cue==='game-call')return;
    if(cue.startsWith('escort-')){
      const sample=clip(cue)?cue:cue==='escort-crowd'?'game-crowd-laugh':null;
      if(cue==='escort-boots'){
        for(const key of ['grip','chair','scuff','heave','tug','throw','land','crowd'])void load('escort-'+key);
        void load('game-crowd-laugh');
        if(!sample)play('footstep-stone',{gain:.36});
      }
      if(sample){
        const at=performance.now();
        void load(sample).then(clips=>{
          if(!clips||performance.now()-at>340||document.hidden||adMuted||quiet())return;
          play(sample,{gain:cue==='escort-crowd'?.45:.65,rate:spread(.96,1.04)});
        });
        return;
      }
    }
    if(cue==='terrace-line'){
      const key=options?.key;
      if(!clip(key)||!commentaryVolume()||commentaryMode()!=='banter')return;
      const start=performance.now();
      void load(key).then(()=>{
        if(performance.now()-start<500&&!document.hidden&&enabled&&!quiet()&&!adMuted&&
           commentaryMode()==='banter'&&document.querySelector('dialog[open] .win-screen:not([hidden]),.venue-caption'))
          play(key,{gain:commentaryVolume()/100,call:true});
      });
      return;
    }
    if(cue==='victory-ludo-ready'){
      for(const key of ['victory-ludo-stack','victory-ludo-crowd'])if(clip(key))void load(key);
      return;
    }
    if(cue==='victory-ludo-stack'&&clip(cue)){
      if(ready.get(cue)?.length){play(cue,{gain:.68});return;}
      void load(cue);
    }
    if(cue==='terrace-cheer'||cue==='terrace-toss'){
      const key=cue==='terrace-toss'?'game-crowd-laugh':
        options?.ludo&&clip('victory-ludo-crowd')?'victory-ludo-crowd':'game-crowd-cheer';
      const start=performance.now();
      void load(key).then(()=>{
        if(enabled&&!document.hidden&&performance.now()-start<650&&document.querySelector('dialog[open] .win-screen:not([hidden]),.venue-caption'))
          play(key,{gain:.45,rate:.96+Math.random()*.08});
      });
    }
    if(!['counter','countdown','jump-chain'].includes(cue))duckAmbience(.36);
    playFeedbackSound(context,sfx,cue,options);
    rememberCue('feedback-'+cue);
  }
  // Made songs are kept for a while; the ones nobody has played for longest go first.
  function tidy() {
    if (tunes.size <= 14) return;
    const playing = new Set([...players.values()].map(p => p.name));
    for (const [name, made] of tunes) {
      if (tunes.size <= 14) break;
      if (made && !playing.has(name)) tunes.delete(name);
    }
  }
  function music(list) {
    // Music switched off: nothing is made or played until it's back on.
    if (!musicOn) list = [];
    const now = context.currentTime, live = new Set();
    const audible = list.map(m => {
      // Open-air music (the busker, the barber, car radios) is muffled once you're indoors.
      const inside = m.room === true, behind = m.room === false || (m.room === undefined && indoor);
      const where = placement(m.x, m.z, m.reach ?? 20);
      const level = (inside ? 1 : behind ? where.gain * .45 : where.gain) * (m.level ?? .5);
      const priority = (m.track ? .05 : 0) + (players.has(m.key) ? .04 : 0);
      return { m, inside, behind, where, level, priority };
    }).filter(source => source.level >= .012).sort((a,b) => b.level + b.priority - a.level - a.priority).slice(0, 2);
    for (const { m, inside, behind, where, level } of audible) {
      let player = players.get(m.key);
      const recording = chooseRecording(m, player);
      if (recording) {
        if (!player || player.name !== recording.id || player.element?.ended) {
          if (player) { player.retired = true; retire(player); }
          player = beginRecording(recording, musicBus, m.onEnd);
          player.style = m.style;
          players.set(m.key, player);
        }
      } else if (!(m.track && player?.element && !player.failed)) {
        const air = onAir(m, now), name = m.style + ':' + air.id;
        // Finish the procedural loop before changing songs unless the style has changed.
        const due = !player || player.element || !player.name.startsWith(m.style + ':') || (now - player.start) % player.source.buffer.duration < .3;
        if (!player || (player.name !== name && due)) {
          const made = tune(m.style, air.id);
          if (made) {
            if (player) { player.retired = true; retire(player); }
            player = begin(made, name, player ? 0 : air.into);
            players.set(m.key, player);
            tidy();
          }
        }
        if (air.left < 15) tune(m.style, air.next);
      }
      if (!player) continue;
      live.add(m.key);
      const [cut, top] = TONES[m.tone] ?? TONES.shop;
      player.low.frequency.setTargetAtTime(cut, now, .2);
      player.high.frequency.setTargetAtTime(behind ? 620 : top, now, .25);
      player.gain.gain.setTargetAtTime(level, now, now - player.born < 1.5 ? .5 : .12);
      player.pan.pan.setTargetAtTime(inside ? where.pan * .3 : where.pan, now, .15);
    }
    for (const [key, player] of players) if (!live.has(key)) { player.retired = true; retire(player); players.delete(key); }
  }

  // A looping sound that keeps running and is steered every frame (engines, the lift motor).
  function steer(key, name, level, { pan = 0, rate = 1, bus = world } = {}) {
    let loop = loops.get(key);
    if (!loop) {
      const list = ready.get(name);
      if(level<.002)return;
      if(!list?.length){if(!buffers.has(name)&&clip(name))void load(name);return;}
      const source = context.createBufferSource(), gain = context.createGain(), panner = context.createStereoPanner();
      source.buffer = list[0];
      source.loop = true;
      gain.gain.value = 0;
      source.connect(gain).connect(panner).connect(bus);
      source.start(0, Math.random() * list[0].duration);
      loops.set(key, loop = { source, gain, panner });
    }
    const now = context.currentTime;
    loop.gain.gain.setTargetAtTime(level * (LEVELS[name] ?? .7), now, .12);
    loop.panner.pan.setTargetAtTime(pan, now, .12);
    loop.source.playbackRate.setTargetAtTime(rate, now, .25);
  }

  // Runs `fire` at random intervals between min and max seconds while called each frame.
  function every(key, dt, min, max, fire) {
    let left = timers[key] ?? spread(0, max);
    left -= dt;
    if (left <= 0) { fire(); left = spread(min, max); }
    timers[key] = left;
  }

  function update(dt, s) {
    if (!started || !enabled || context.state !== 'running') return;
    const facing = Math.hypot(s.fx, s.fz) || 1;
    Object.assign(ear, { x: s.x, y: s.y ?? 0, z: s.z, fx: s.fx / facing, fz: s.fz / facing });
    for (const voice of speech) mixSpeech(voice, context.currentTime);

    // Keep the base bed continuous. Layer occasional moving details from
    // this area only, and never queue a citywide library on first entry.
    if(!s.hunting&&!document.hidden&&!adMuted)every('detail',dt,17,36,()=>{
      const key='scene-'+(zone==='street'?(night>.5?'street-night':'street-day'):zone);
      if(!clip(key)||quiet()||speech.size||announcement||utterance)return;
      const at=context.currentTime,area=zone;
      void load(key).then(list=>{
        if(!list||area!==zone||context.currentTime-at>1.5||quiet()||speech.size||announcement||utterance)return;
        play(key,{gain:spread(.14,.25),rate:spread(.97,1.03),pan:spread(-.7,.7),bus:beds});
      });
    });
    const streetLevel = s.hunting ? .34 : 1;
    for (const t of s.traffic ?? []) {
      const where = placement(t.x, t.z, 38), effort = Math.min(1, t.speed / (t.pace || 4.5));
      steer('vehicle' + t.id, t.trotro ? 'trotro-engine' : 'car-engine', where.gain * streetLevel * (.32 + .68 * effort),
        { pan: where.pan, rate: .8 + .32 * effort });
      const v = vehicles.get(t.id) ?? { held: 0, honked: 0, door: 0 };
      vehicles.set(t.id, v);
      // Stood in front of a car for a moment: the driver toots, then waits a while before tooting again.
      v.held = t.blocked && t.speed < .6 ? v.held + dt : 0;
      v.honked = Math.max(0, v.honked - dt);
      if (!s.hunting && v.held > 1.1 && !v.honked) { playAt('car-horn', t.x, t.z, { reach: 50 }); v.honked = spread(6, 10); }
      // The trotro's sliding door rolls open and shut; a taxi door thunks closed.
      if (t.trotro && (t.door > .06 && v.door <= .06 || t.door < .94 && v.door >= .94)) playAt('van-door', t.x, t.z, { reach: 26 });
      if (!t.trotro && t.door < .12 && v.door >= .12) playAt('car-door', t.x, t.z, { reach: 22 });
      v.door = t.door;
    }

    for (const a of s.animals ?? [])
      every(a.kind + a.id, dt, night > .5 ? 25 : 9, night > .5 ? 60 : 22, () => playAt(a.kind, a.x, a.z, { reach: 24, rate: spread(.94, 1.06) }));
    const hour = s.hour ?? 12;
    const pick = (...names) => names[takeFor(names[0],names.length)];
    if (hour > 9 && hour < 18.5) {
      every('frozy', dt, 22, 45, () => {
        playAt('frozy-bell', FROZY_CART[0], FROZY_CART[1], { reach: 28 });
        if (Math.random() < .5) setTimeout(() => playAt('yaw-call', FROZY_CART[0], FROZY_CART[1], { reach: 30 }), 1300);
      });
      every('hawker', dt, 12, 26, () => playAt(pick('hawker-call-1', 'hawker-call-2'), HAWKER[0], HAWKER[1], { reach: 26 }));
    }
    // The trotro's mate calls the route while the door is open at the stop.
    for (const t of s.traffic ?? []) if (!s.hunting && t.trotro && t.door > .5)
      every('mate', dt, 3.5, 7, () => playAt(pick('mate-call-1', 'mate-call-2'), t.x, t.z, { reach: 32 }));

    // The rest of town, out of sight: far horns and motorbikes by day, dogs at night, roosters at dawn.
    const town = (TOWN[zone] ?? 1) * streetLevel, far = name => play(name, { gain: town, pan: spread(-.8, .8), bus: world, rate: spread(.95, 1.05) });
    if (night < .7) {
      every('far-horn', dt, 5 / town, 13 / town, () => far('far-horn'));
      every('far-moto', dt, 14 / town, 32 / town, () => far('far-moto'));
    } else every('far-dog', dt, 14, 38, () => far('far-dog'));
    if (hour > 5 && hour < 8.5) every('rooster', dt, 18, 40, () => far('rooster'));

    steer('lift', 'lift-hum', s.lift ? 1 : 0, { bus: sfx });
    // Shop doors sliding open and shut, heard from where they are.
    for (const door of s.doors ?? [])
      if (!playAt('door-slide', door.x, door.z, { reach: 14, rate: door.opening ? spread(1, 1.06) : spread(.9, .96) }))
        playAt('lift-doors', door.x, door.z, { reach: 14, gain: .55, rate: door.opening ? 1.2 : 1.1 });

    // Every trotro has its radio on; so does every other taxi.
    const radios = (s.traffic ?? []).filter(t => t.trotro || t.id % 2 === 0).map(t => ({
      key: 'radio' + t.id, x: t.x, z: t.z, tone: 'radio', reach: t.trotro ? 24 : 18, level: t.trotro ? .5 : .4,
      style: t.trotro ? 'highlife' : 'afrobeats', variant: t.id % 3,
    }));
    huntScore(Boolean(s.hunting&&musicOn),s.huntTension);
    music(s.hunting ? [] : [...(s.music ?? []), ...radios]);
    recordedBed();
  }

  // Riding sounds. Recorded clips take over once tools/make-sounds.mjs has made them; until then
  // a filtered-noise tyre roll, a two-oscillator engine and short synthesized squeals stand in.
  let rideNoise, rideVoice = null, rideType = null, rideSpeed = 0, brakeRest = 0;
  function softNoise() {
    if (rideNoise) return rideNoise;
    rideNoise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const samples = rideNoise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    return rideNoise;
  }
  function synthRide(type) {
    const gain = context.createGain(); gain.gain.value = 0; gain.connect(sfx);
    const roll = context.createBufferSource(), rollTone = context.createBiquadFilter(), rollGain = context.createGain();
    roll.buffer = softNoise(); roll.loop = true;
    rollTone.type = 'bandpass'; rollTone.Q.value = .7;
    roll.connect(rollTone).connect(rollGain).connect(gain); roll.start();
    const parts = { gain, roll, rollTone, rollGain, oscillators: [] };
    if (type === 'motorbike') {
      const engine = context.createGain(), tone = context.createBiquadFilter();
      tone.type = 'lowpass'; tone.frequency.value = 520; tone.Q.value = 2.2;
      engine.gain.value = .22; engine.connect(tone).connect(gain);
      for (const [wave, ratio, level] of [['sawtooth', 1, .7], ['square', 2.02, .25]]) {
        const osc = context.createOscillator(), amount = context.createGain();
        osc.type = wave; amount.gain.value = level; osc.connect(amount).connect(engine); osc.start();
        parts.oscillators.push([osc, ratio]);
      }
      parts.tone = tone;
    }
    return parts;
  }
  function stopRide(parts) {
    const now = context.currentTime;
    parts.gain.gain.setTargetAtTime(0, now, .12);
    setTimeout(() => { parts.roll.stop(); for (const [osc] of parts.oscillators) osc.stop(); parts.gain.disconnect(); }, 900);
  }
  function synthSqueal(type) {
    const now = context.currentTime, gain = context.createGain();
    gain.connect(sfx);
    if (type === 'motorbike') {
      // A short tyre scuff on the road.
      const source = context.createBufferSource(), tone = context.createBiquadFilter();
      source.buffer = softNoise(); tone.type = 'bandpass'; tone.frequency.value = 900; tone.Q.value = 1.4;
      source.connect(tone).connect(gain);
      gain.gain.setValueAtTime(.001, now); gain.gain.exponentialRampToValueAtTime(.16, now + .03); gain.gain.exponentialRampToValueAtTime(.001, now + .42);
      source.start(now, Math.random(), .45);
      return;
    }
    // Rim brake pads: a thin squeal that wavers and dies away.
    const osc = context.createOscillator(), wobble = context.createOscillator(), depth = context.createGain();
    osc.type = 'triangle'; osc.frequency.value = spread(2350, 2900);
    wobble.frequency.value = 17; depth.gain.value = 38; wobble.connect(depth).connect(osc.frequency);
    osc.connect(gain);
    gain.gain.setValueAtTime(.001, now); gain.gain.exponentialRampToValueAtTime(.045, now + .05); gain.gain.exponentialRampToValueAtTime(.001, now + .55);
    osc.start(now); wobble.start(now); osc.stop(now + .6); wobble.stop(now + .6);
  }
  // The local rider: { type, speed } each frame, or null when on foot.
  function ride(state, dt) {
    if (!enabled || context?.state !== 'running') return;
    const type = state?.type ?? null;
    if (type !== rideType) {
      // The stand kicks up as you set off and drops as you leave the ride.
      if (!play('bike-stand', { rate: spread(.95, 1.05) })) play('tick', { gain: .9, rate: .55 });
      if (rideVoice) { stopRide(rideVoice); rideVoice = null; }
      if(rideType)loops.get('ride-'+rideType)?.gain.gain.setTargetAtTime(0,context.currentTime,.12);
      rideType = type; rideSpeed = 0;
    }
    if (!type) return;
    const speed = Math.abs(state.speed), effort = Math.min(1, speed / (type === 'motorbike' ? 5 : 4.2));
    // Hard braking from speed squeals once, then rests a moment.
    brakeRest = Math.max(0, brakeRest - dt);
    if (dt > 0 && rideSpeed > 1.1 && (rideSpeed - speed) / dt > 3.4 && !brakeRest) {
      if (!play(type === 'motorbike' ? 'moto-brake' : 'bike-brake', { rate: spread(.95, 1.05) })) synthSqueal(type);
      brakeRest = 1.2;
    }
    rideSpeed = speed;
    const recorded = type === 'motorbike' ? 'moto-engine' : 'bike-roll';
    if (type!=='hoverboard' && clip(recorded)) {
      steer('ride-' + type, recorded, type === 'motorbike' ? .45 + .55 * effort : Math.min(1, speed / 1.2) * (.4 + .6 * effort),
        { bus: sfx, rate: .82 + .4 * effort });
      return;
    }
    rideVoice ??= synthRide(type);
    const now = context.currentTime, v = rideVoice;
    v.gain.gain.setTargetAtTime(1, now, .1);
    v.rollTone.frequency.setTargetAtTime(220 + 260 * effort, now, .1);
    v.rollGain.gain.setTargetAtTime(Math.min(1, speed / 1.5) * (.05 + .07 * effort), now, .1);
    for (const [osc, ratio] of v.oscillators) osc.frequency.setTargetAtTime((34 + 62 * effort) * ratio, now, .15);
    v.tone?.frequency.setTargetAtTime(420 + 900 * effort, now, .15);
  }

  function synthStep() {
    if (!noise || !enabled || context.state !== 'running') return;
    const now = context.currentTime, source = context.createBufferSource(), gain = context.createGain(), tone = context.createBiquadFilter();
    tone.type = 'bandpass'; tone.frequency.value = indoor ? 960 : 470; tone.Q.value = .84;
    source.buffer = noise;
    source.connect(tone).connect(gain).connect(sfx);
    gain.gain.setValueAtTime(.001, now);
    gain.gain.exponentialRampToValueAtTime((indoor ? .32 : .25) * FOOTSTEP_GAIN, now + .014);
    gain.gain.exponentialRampToValueAtTime(.001, now + .13);
    source.start(now, Math.random() * 2, .14);
  }

  return {
    // Sound is on by default; browsers only allow it after the player's first tap or key.
    wantsSound: () => { try { return localStorage.getItem(PREF) !== 'off'; } catch { return true; } },
    enable: () => setEnabled(true),
    toggle: () => setEnabled(!enabled),
    sportBus:()=>enabled&&context?.state==='running'?{context,bus:sfx,clip,ready,load,play,playAt,callGame,feedback}:null,
    get enabled() { return enabled; },
    interruptSpeech,
    setAdMuted(muted) { adMuted=muted;if(muted)stopCall();mix(); },
    resultMusic,feedback,
    gameCue,
    oware,
    pool: poolSound,
    poolRoll,
    golf: golfSound,
    golfCart,
    get music() { return musicOn; },
    setMusic(on) {
      musicOn = on;
      try { localStorage.setItem(MUSIC_PREF, on ? 'on' : 'off'); } catch {}
      if (musicBus) { musicBus.gain.cancelScheduledValues(context.currentTime); musicBus.gain.setTargetAtTime(on ? MUSIC_LEVEL : 0, context.currentTime, .15); }
      return on;
    },
    setRoom(value) { if (indoor !== value) { indoor = value; mix(); } },
    setScene(nextZone, nightAmount) {
      const n = Math.round(nightAmount * 20) / 20;
      if (zone === nextZone && night === n) return;
      zone = nextZone; night = n; mix();
    },
    step({foot,running,quiet=false,surface=indoor?'tile':'stone',paws=false}) {
      // Grown-up pets pad along on soft paws, with a faint click of claws on hard floors.
      if(paws){
        const pad=surface==='tile'?'paw-tile':'paw-pavement';
        const rate=spread(1.32,1.5)*(running?1.08:1),gain=(quiet?.4:running?.85:.62)*spread(.85,1.05)*FOOTSTEP_GAIN;
        if(!play(pad,{pan:foot==='left'?-.08:.08,gain:gain*1.4,rate:spread(.95,1.06)})&&
          !play('footstep-'+surface,{take:Math.floor(Math.random()*6),pan:foot==='left'?-.08:.08,gain:gain*.55,rate}))synthStep();
        return;
      }
      const name='footstep-'+surface;
      const side=foot==='left' ? 0 : 3, key=name+side;
      const previous=recentFootstep.get(key);
      let take=side+Math.floor(Math.random()*(previous===undefined?3:2));
      if(previous!==undefined&&take>=previous)take++;
      recentFootstep.set(key,take);
      const options={take,pan:foot==='left'?-.095:.095,gain:(quiet?.33:running?spread(.96,1.13):spread(.65,.84))*FOOTSTEP_GAIN,rate:running?spread(.91,1.0):spread(.96,1.05)};
      if(!play(name,options)&&!play(indoor?'step-tile':'step-pavement',{gain:.72*FOOTSTEP_GAIN,rate:options.rate}))synthStep();
    },
    huntNoise({type,x,z,quiet}) {
      const reach=type==='shutter'?16:type==='run'?13:8;
      const name=type==='shutter'?'van-door':'footstep-stone';
      if(!playAt(name,x,z,{reach,gain:quiet?.26:.9,take:type==='shutter'?undefined:Math.floor(Math.random()*6)}))
        playAt('step-pavement',x,z,{reach,gain:quiet?.19:.68});
    },
    preload(names) {
      if(!enabled)return;
      // Keep direct cue playback immediate. Limit background decoding to
      // two clips so opening a table doesn't queue the entire park at once.
      const queue=names.filter(clip);
      async function drain(){
        while(enabled&&queue.length){
          await load(queue.shift()).catch(()=>{});
          await new Promise(done=>setTimeout(done,18));
        }
      }
      void drain();void drain();
    },
    hasCue:name=>Boolean(clip(name)),
    cueAt(name,x,z,options){
      if(!enabled||context?.state!=='running'||!clip(name))return;
      const then=context.currentTime;
      void load(name).then(()=>{
        if(context.currentTime-then<1.3)playAt(name,x,z,options);
      });
    },
    cue(name, options) { if (name === 'errand') stinger(); return play(name, options); },
    entry(id) {
      if (enabled && context?.state === 'running') playEntrySound(context,sfx,id);
    },
    pilolo(cue,count) {
      if (!enabled || context?.state !== 'running') return;
      duckAmbience(cue==='lift'||cue==='reveal'?.95:.42);
      if(cue==='lift')for(const name of Object.values(PILOLO_RECORDINGS))void load(name);
      const recording=PILOLO_RECORDINGS[cue];
      const recorded=recording&&play(recording,{gain:cue==='collect'||cue==='all-sticks'?.60:.62});
      if(!recorded||cue==='collect'||cue==='all-sticks')playPiloloSound(context,sfx,cue,count);
      rememberCue('pilolo-'+cue);
    },
    sleepAt,
    ride,
    // A line of dialogue (src/voice-lines.js), close by and centred.
    say: name => play(name, { solo: true }),
    murmur,
    talk,
    speechMix: () => [...speech].map(({name, target, muffled, pan}) => ({name, gain:target, muffled, pan:pan.value})),
    update,
    // For checking the mix from the dev console.
    // Where a playing song is: { seconds, bpm }, for people who move in time with it.
    beat(key) {
      const player = players.get(key);
      if (!player || !enabled || context.state !== 'running') return null;
      return { seconds: player.element ? player.element.currentTime : (context.currentTime - player.start) % player.source.buffer.duration, bpm: player.bpm };
    },
    info: () => ({ ready: ready.size, music: [...players].map(([key, p]) => [key, p.name, +p.gain.gain.value.toFixed(3), p.element?.currentTime ?? null]), recent: [...recent], loops: [...loops].map(([key, l]) => [key, +l.gain.gain.value.toFixed(3), +l.panner.pan.value.toFixed(2), +l.source.playbackRate.value.toFixed(2)]) }),
    // Kitchen steps: a scoop of food onto the plate, with the plate clink as a stand-in.
    serve() { if (!play('scoop', { rate: spread(.95, 1.05) })) play('serve'); },
  };
}
