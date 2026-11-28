import manifest from './sound-manifest.json';

// TradeCity's mix: looping ambience beds that crossfade with where you are and the time of
// day, footsteps that change with the floor, and one-shots for game events. The clips are
// made by tools/make-sounds.mjs; until they exist the old filtered-noise bed stands in.
const urls = import.meta.glob('./assets/sound/*.mp3', { query: '?url', import: 'default', eager: true });
const urlOf = file => urls['./assets/sound/' + file];
const clip = name => { const c = manifest.clips?.[name]; return c && c.files.every(urlOf) ? c : null; };
const PREF = 'tradecity.sound';
// Clips are normalised when made (beds by loudness, one-shots by peak); these set the balance.
const LEVELS = {
  bed: .8, 'step-pavement': .42, 'step-tile': .36, pay: .7, stamp: .9, errand: .55, tick: .9, serve: .8,
  'shop-door': .5, 'frozy-bell': .5, 'lift-ding': .32, 'lift-doors': .55, map: .7,
};

// Which beds play, and how loud, in each area. Street splits into day and night by the clock.
const BEDS = {
  street: { 'amb-street-day': 1 },
  kitchen: { 'amb-kitchen': 1, 'amb-street-day': .18 },
  arcade: { 'amb-arcade': 1 },
  market: { 'amb-market': 1, 'amb-street-day': .25 },
  garden: { 'amb-garden': 1, 'amb-street-day': .12 },
};

export function createVisitSound() {
  let context, output, beds, sfx, noise, fallback;
  let enabled = false, indoor = false, zone = 'street', night = 0, started = false;
  const buffers = new Map();
  const bedGains = new Map();

  async function load(name) {
    if (buffers.has(name)) return buffers.get(name);
    const c = clip(name);
    const pending = c ? Promise.all(c.files.map(f => fetch(urlOf(f)).then(r => r.arrayBuffer()).then(b => context.decodeAudioData(b))))
      .catch(() => null) : Promise.resolve(null);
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
    output.gain.setTargetAtTime(enabled ? .9 : 0, now, .05);
    const levels = targetLevels();
    for (const [name, gain] of bedGains) gain.gain.setTargetAtTime((levels[name] ?? 0) * LEVELS.bed, now, .8);
    if (fallback) {
      fallback.outdoor.setTargetAtTime(indoor ? .028 : .10, now, .28);
      fallback.indoor.setTargetAtTime(indoor ? .115 : .005, now, .23);
    }
  }

  async function startBeds() {
    if (started) return;
    started = true;
    const names = Object.keys(manifest.clips ?? {}).filter(n => n.startsWith('amb-') && clip(n));
    if (!names.length) return startFallback();
    await Promise.all(names.map(async name => {
      const [buffer] = (await load(name)) ?? [];
      if (!buffer) return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.value = 0;
      source.connect(gain).connect(beds);
      // Start each bed at a random point so two visits never sound identical.
      source.start(0, Math.random() * buffer.duration);
      bedGains.set(name, gain);
    }));
    // One-shots load in the background.
    for (const name of Object.keys(manifest.clips)) if (!name.startsWith('amb-')) load(name);
    mix();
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
    beds.connect(output);
    sfx.connect(output);
    return true;
  }

  function setEnabled(value) {
    if (!prepare()) return false;
    enabled = value;
    try { localStorage.setItem(PREF, enabled ? 'on' : 'off'); } catch {}
    if (enabled) { context.resume().catch(() => {}); startBeds(); }
    mix();
    return enabled;
  }

  function play(name, { gain = 1, rate = 1 } = {}) {
    if (!enabled || context?.state !== 'running') return false;
    const loaded = buffers.get(name);
    if (!loaded) { if (clip(name)) load(name); return false; }
    loaded.then(list => {
      if (!list?.length) return;
      const source = context.createBufferSource(), level = context.createGain();
      source.buffer = list[Math.floor(Math.random() * list.length)];
      source.playbackRate.value = rate;
      level.gain.value = gain * (LEVELS[name] ?? .7);
      source.connect(level).connect(sfx);
      source.start();
    });
    return true;
  }

  function synthStep() {
    if (!noise || !enabled || context.state !== 'running') return;
    const now = context.currentTime, source = context.createBufferSource(), gain = context.createGain(), tone = context.createBiquadFilter();
    tone.type = 'bandpass'; tone.frequency.value = indoor ? 960 : 470; tone.Q.value = .84;
    source.buffer = noise;
    source.connect(tone).connect(gain).connect(sfx);
    gain.gain.setValueAtTime(.001, now);
    gain.gain.exponentialRampToValueAtTime(indoor ? .32 : .25, now + .014);
    gain.gain.exponentialRampToValueAtTime(.001, now + .13);
    source.start(now, Math.random() * 2, .14);
  }

  return {
    // Sound is on by default; browsers only allow it after the player's first tap or key.
    wantsSound: () => { try { return localStorage.getItem(PREF) !== 'off'; } catch { return true; } },
    enable: () => setEnabled(true),
    toggle: () => setEnabled(!enabled),
    get enabled() { return enabled; },
    setRoom(value) { if (indoor !== value) { indoor = value; mix(); } },
    setScene(nextZone, nightAmount) {
      const n = Math.round(nightAmount * 20) / 20;
      if (zone === nextZone && night === n) return;
      zone = nextZone; night = n; mix();
    },
    step() {
      if (!play(indoor ? 'step-tile' : 'step-pavement', { gain: .8 + Math.random() * .25, rate: .92 + Math.random() * .16 })) synthStep();
    },
    cue: (name, options) => play(name, options),
    serve() { play('serve'); },
  };
}
