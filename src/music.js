// TradeCity's music, made in code: short seamless loops in three styles, played through the
// shop radios, the mall's ceiling speakers, the trotro's radio and the busker's speaker.
//   highlife  – palm-wine guitar over bell, shaker and congas (chop bars, trotros, the busker)
//   afrobeats – 3-3-2 rims, claps, warm bass, marimba stabs and a guitar hook (phone shops, barbers)
//   lounge    – electric piano, walking bass and brushes (the mall, the bank, the Garden Exchange)
// Each style makes as many different songs as you like: a song's number seeds its key, tempo,
// chords, grooves and tunes. Everything is original.

const SR = 22050;
const TAU = Math.PI * 2;
const midi = m => 440 * 2 ** ((m - 69) / 12);

function random(seed) {
  let a = seed | 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ---- Instruments: each returns a mono note, mixed into the loop by `place`. -----------------

// Plucked string (Karplus–Strong with a fractional delay, so high notes stay in tune).
function pluck(rand, freq, seconds, bright = .6, soft = .5) {
  const length = Math.round(seconds * SR), y = new Float32Array(length);
  const period = SR / freq - soft, whole = Math.floor(period), frac = period - whole;
  const burst = Math.min(length, whole + 2);
  let lp = 0, peak = 1e-6, mean = 0;
  for (let i = 0; i < burst; i++) { lp += (rand() * 2 - 1 - lp) * bright; y[i] = lp; mean += lp; }
  mean /= burst;
  for (let i = 0; i < burst; i++) { y[i] -= mean; peak = Math.max(peak, Math.abs(y[i])); }
  for (let i = 0; i < burst; i++) y[i] /= peak;
  const loss = Math.pow(.001, 1 / (seconds * freq));
  for (let i = burst; i < length; i++) {
    const a = y[i - whole] * (1 - frac) + y[i - whole - 1] * frac;
    const b = y[i - whole - 1] * (1 - frac) + y[i - whole - 2] * frac;
    y[i] = loss * ((1 - soft) * a + soft * b);
  }
  fadeEnd(y, .02);
  return y;
}

// Additive tone: [ratio, level, decay multiplier] partials with an exponential fall.
// Sines run as recursive oscillators (two multiplies a sample) to keep rendering quick.
function tone(freq, seconds, partials, { attack = .004, decay = 1 } = {}) {
  const length = Math.round(seconds * SR), y = new Float32Array(length);
  for (const [ratio, level, decayBy = 1] of partials) {
    const f = freq * ratio;
    if (f > SR * .45) continue;
    const w = TAU * f / SR, c = 2 * Math.cos(w), fall = Math.exp(-1 / (decay * decayBy * SR));
    let s1 = 0, s2 = -Math.sin(w), e = level;
    for (let i = 0; i < length; i++) { const s = c * s1 - s2; s2 = s1; s1 = s; y[i] += s * e; e *= fall; }
  }
  const rise = Math.max(1, Math.round(attack * SR));
  for (let i = 0; i < Math.min(rise, length); i++) y[i] *= i / rise;
  fadeEnd(y, .03);
  return y;
}

function kick(gain = 1) {
  const length = Math.round(.42 * SR), y = new Float32Array(length);
  let phase = 0;
  for (let i = 0; i < length; i++) {
    const t = i / SR;
    phase += TAU * (48 + 95 * Math.exp(-t / .028)) / SR;
    y[i] = Math.sin(phase) * Math.exp(-t / .16) * gain;
  }
  return y;
}

// Hand drum: a pitched membrane that drops in pitch, with a slap of noise on top.
function drum(rand, freq, slap = .25, ring = .13) {
  const length = Math.round((ring * 4 + .05) * SR), y = new Float32Array(length);
  let phase = 0, hp = 0, last = 0;
  for (let i = 0; i < length; i++) {
    const t = i / SR;
    phase += TAU * freq * (1 + .35 * Math.exp(-t / .012)) / SR;
    const n = rand() * 2 - 1; hp = .7 * (hp + n - last); last = n;
    y[i] = Math.sin(phase) * Math.exp(-t / ring) + hp * slap * Math.exp(-t / .007);
  }
  return y;
}

// Filtered noise hit: shakers, hats, claps, brushes. `band` is a state-variable filter's centre.
function noise(rand, seconds, { band = 6000, q = .7, attack = .002, decay = .04, bursts = 1 } = {}) {
  const length = Math.round(seconds * SR), y = new Float32Array(length);
  const f = 2 * Math.sin(Math.PI * Math.min(band, SR * .22) / SR);
  let low = 0, mid = 0;
  for (let i = 0; i < length; i++) {
    const t = i / SR;
    let env = Math.min(1, t / attack) * Math.exp(-t / decay);
    // A clap is a few hands a few milliseconds apart.
    if (bursts > 1) env = Math.max(env, ...Array.from({ length: bursts - 1 }, (_, k) => {
      const at = t - (k + 1) * .011; return at > 0 ? Math.exp(-at / .006) * .8 : 0;
    }));
    const high = (rand() * 2 - 1) - low - q * mid;
    mid += f * high; low += f * mid;
    y[i] = mid * env;
  }
  return y;
}

function fadeEnd(y, seconds) {
  const n = Math.min(y.length, Math.round(seconds * SR));
  for (let i = 0; i < n; i++) y[y.length - 1 - i] *= i / n;
}

// ---- Arranging --------------------------------------------------------------------------

function loop(bpm, bars) {
  const step = 60 / bpm / 4, seconds = step * 16 * bars, n = Math.round(seconds * SR);
  const out = new Float32Array(n);
  // Notes that ring past the end wrap round to the start, so the loop has no seam.
  const place = (at, note, gain) => {
    const start = Math.round(at * SR);
    for (let i = 0; i < note.length; i++) out[(start + i) % n] += note[i] * gain;
  };
  return { out, step, seconds, bpm, bars, place, at: (bar, s, swing = 0) => (bar * 16 + s + (s % 2 ? swing : 0)) * step };
}

const MAJOR = [0, 4, 7], MINOR = [0, 3, 7];
const PENTA = [0, 2, 4, 7, 9], MINOR_PENTA = [0, 3, 5, 7, 10];

// A short tune on a scale: notes lean toward the chord under them.
function phrase(rand, steps, scale, chordAt, base) {
  let index = 2 + Math.floor(rand() * 3);
  return steps.map(step => {
    index = Math.max(0, Math.min(scale.length * 2 - 1, index + Math.round((rand() - .5) * 3)));
    const octave = Math.floor(index / scale.length), degree = scale[index % scale.length];
    let note = base + octave * 12 + degree;
    const chord = chordAt(step);
    if (step % 4 === 0 && !chord.some(c => (note - c) % 12 === 0)) note += chord.some(c => (note + 2 - c) % 12 === 0) ? 2 : -1;
    return [step, note];
  });
}

// ---- Songs -------------------------------------------------------------------------------
// Every song is 16 bars: verse, verse again, a bridge on other chords, then the verse. Its
// number seeds everything else (key, tempo, chords, grooves, picking, tunes), so no two
// numbers sound alike.
const pickOne = (rand, list) => list[Math.floor(rand() * list.length)];
const SECTION = bar => Math.floor(bar / 4);                 // 0 verse, 1 verse, 2 bridge, 3 verse
function twoOf(rand, list) {
  const a = pickOne(rand, list);
  let b = pickOne(rand, list);
  for (let i = 0; i < 4 && b === a; i++) b = pickOne(rand, list);
  return [a, b];
}
const song = (verse, bridge) => [...verse, ...verse, ...bridge, ...verse];

function highlife(n) {
  const rand = random(1100 + n * 7919);
  const key = pickOne(rand, [55, 50, 57, 52, 53, 48]);      // G D A E F C
  const t = loop(116 + Math.floor(rand() * 16), 16);
  // [root, minor?] per bar.
  const verses = [[[0], [5], [0], [7]], [[0], [0], [5], [7]], [[0], [5], [7], [0]], [[0], [7], [0], [5]], [[0], [9, 1], [5], [7]]];
  const bridges = [[[5], [7], [0], [0]], [[9, 1], [5], [7], [7]], [[2, 1], [7], [0], [7]], [[5], [5], [0], [7]], [[4, 1], [9, 1], [2, 1], [7]]];
  const chords = song(pickOne(rand, verses), pickOne(rand, bridges));
  const shapes = [[2, 1, 3, 2, 4, 1, 3, 2], [3, 2, 1, 4, 2, 3, 1, 2], [1, 3, 2, 4, 1, 3, 4, 2], [4, 2, 3, 1, 4, 2, 3, 2], [2, 3, 4, 3, 1, 3, 2, 3]];
  const [verseShape, bridgeShape] = twoOf(rand, shapes);
  const bell = pickOne(rand, [[0, 3, 6, 10, 12], [0, 2, 4, 7, 9, 11, 14], [0, 3, 6, 8, 11, 14], [0, 4, 6, 10, 12, 14]]);
  const conga = pickOne(rand, [
    [[6, 220, .1], [7, 220, .1], [12, 330, .5], [14, 180, .1], [15, 180, .1]],
    [[2, 330, .5], [6, 220, .1], [10, 330, .5], [11, 220, .1], [14, 180, .1]],
    [[3, 220, .1], [4, 330, .5], [7, 180, .1], [11, 220, .1], [12, 330, .5], [15, 180, .1]],
  ]);
  const skin = .92 + rand() * .16, bright = .5 + rand() * .25, kicks = rand() < .5 ? [0, 8] : [0, 6, 8];
  const thumbs = rand() < .6 ? [0, 4, 8, 12] : [0, 6, 8, 12];
  chords.forEach(([root, minor], bar) => {
    const r = key + root, third = minor ? 3 : 4;
    const voicing = [r + 12, r + 12 + third, r + 19, r + 24, r + 24 + third];
    const bridge = SECTION(bar) === 2;
    // Thumb keeps the bass going, root and fifth; the fingers pick a pattern between.
    thumbs.forEach((s, i) => t.place(t.at(bar, s), pluck(rand, midi(r + (i % 2 ? 7 : 0)), .9, .35), .34));
    const shape = bridge ? bridgeShape : verseShape;
    [2, 3, 6, 7, 10, 11, 14, 15].forEach((s, i) => t.place(t.at(bar, s), pluck(rand, midi(voicing[shape[i]]), 1.1, bright), s % 2 ? .19 : .24));
    const next = key + chords[(bar + 1) % chords.length][0] - 12, low = r - 12;
    [[0, low], [6, low + 7], [8, low + 12], [14, next + (next > low ? -1 : 2)]]
      .forEach(([s, m]) => t.place(t.at(bar, s), pluck(rand, midi(m), .7, .22, .5), .62));
    bell.forEach(s => t.place(t.at(bar, s), tone(midi(84 + (s === 6 ? 2 : 0)), .25, [[1, 1, 1], [2.76, .5, .5], [5.4, .2, .3]], { decay: .07 }), .07));
    for (let s = 0; s < 16; s++) t.place(t.at(bar, s), noise(rand, .08, { band: 7000, decay: .022 }), [.45, .2, .8, .25][s % 4] * .35);
    kicks.forEach(s => t.place(t.at(bar, s), kick(), .5));
    // A conga roll leads out of the bridge and round to the top of the song.
    const fill = bar === 11 || bar === 15;
    (fill ? [[8, 330, .5], [10, 220, .1], [12, 220, .1], [13, 220, .1], [14, 180, .1], [15, 180, .3]] : conga)
      .forEach(([s, f, slap]) => t.place(t.at(bar, s), drum(rand, f * skin, slap), .24));
  });
  // The lead guitar answers every other bar; the bridge gets its own answer.
  const steps = pickOne(rand, [[0, 3, 6, 8, 10, 12, 14], [0, 2, 4, 6, 10, 12], [2, 4, 7, 8, 11, 14]]);
  const answer = () => phrase(rand, steps, PENTA, () => [key], key + 24);
  const [a, b, c] = [answer(), answer(), answer()];
  [[1, a], [3, a], [5, a], [7, c], [9, b], [11, b], [13, a], [15, c]].forEach(([bar, notes]) =>
    notes.forEach(([s, m]) => t.place(t.at(bar, s), pluck(rand, midi(m), .8, .78), .2)));
  return t;
}

function afrobeats(n) {
  const rand = random(2200 + n * 7919);
  const key = pickOne(rand, [57, 54, 52, 55, 50, 53]);      // A F# E G D F minor
  const t = loop(98 + Math.floor(rand() * 13), 16);
  const m = s => [s, MINOR], M = s => [s, MAJOR];
  const progressions = [[m(0), M(8), M(3), M(10)], [m(0), m(5), M(10), M(3)], [m(0), M(10), M(8), M(10)], [M(8), M(10), m(0), m(0)], [m(0), M(3), M(10), m(5)], [m(5), M(10), M(3), M(8)]];
  const [verse, bridge] = twoOf(rand, progressions);
  const chords = song(verse, bridge);
  const swing = .06 + rand() * .1;
  const perc = pickOne(rand, [[0, 3, 6, 8, 11, 14], [0, 3, 6, 10, 12], [2, 5, 8, 11, 14], [0, 3, 7, 10, 14]]);
  const kicks = pickOne(rand, [[0, 8, 11], [0, 7, 8], [0, 8, 10, 14], [0, 6, 8]]);
  const claps = pickOne(rand, [[4, 12], [4, 12, 15], [4, 11, 12]]);
  const stabs = pickOne(rand, [[2, 5, 10, 13], [3, 6, 11, 14], [2, 6, 10, 14], [3, 7, 11]]);
  const bass = pickOne(rand, [[[0, 0], [3, 0], [6, 0], [10, 7], [14, 12]], [[0, 0], [6, 0], [8, 12], [11, 7]], [[0, 0], [3, 0], [8, 0], [11, 0], [14, 7]], [[0, 0], [7, 0], [10, 12], [13, 7]]]);
  const marimba = .1 + rand() * .3;
  chords.forEach(([root, shape], bar) => {
    const r = key + root - (root > 6 ? 12 : 0), bridge = SECTION(bar) === 2;
    shape.forEach(iv => t.place(t.at(bar, 0), tone(midi(r + 12 + iv), 2.4, [[1, 1], [2, .25, .6], [3, .12, .4]], { attack: .22, decay: 1.6 }), bridge ? .1 : .07));
    stabs.forEach(s => shape.slice(1).forEach(iv =>
      t.place(t.at(bar, s, swing), tone(midi(r + 12 + iv), .5, [[1, 1, 1], [4, marimba, .3], [9.2, .08, .15]], { decay: .14 }), .13)));
    bass.forEach(([s, iv]) => t.place(t.at(bar, s), tone(midi(r - 12 + iv), .45, [[1, 1], [2, .55, .7], [3, .18, .5]], { attack: .008, decay: .22 }), .5));
    // The bridge opens with the kick dropped out, then it comes back in.
    if (bar !== 8) kicks.forEach(s => t.place(t.at(bar, s), kick(s === kicks[kicks.length - 1] && s > 8 ? .6 : 1), .55));
    perc.forEach(s => t.place(t.at(bar, s), drum(rand, 1500, .9, .018), .1));
    claps.forEach(s => t.place(t.at(bar, s), noise(rand, .3, { band: 1300, q: .9, decay: .09, bursts: 3 }), .9));
    for (let s = 0; s < 16; s++) t.place(t.at(bar, s, swing), noise(rand, .07, { band: 8000, decay: s % 2 ? .02 : .03 }), (s % 4 === 2 ? .55 : .25) * .4);
  });
  // A two-bar guitar hook in the verses, a different line over the bridge.
  const hookSteps = pickOne(rand, [[0, 3, 6, 8, 11, 14, 16, 19, 22, 26], [0, 2, 6, 10, 12, 16, 18, 22, 24], [3, 6, 8, 11, 16, 19, 22, 24, 27]]);
  const hook = phrase(rand, hookSteps, MINOR_PENTA, () => [key], key + 12);
  const ending = phrase(rand, hookSteps.filter(s => s >= 16), MINOR_PENTA, () => [key], key + 12);
  const over = phrase(rand, hookSteps, MINOR_PENTA, () => [key], key + 12);
  for (let k = 0; k < 8; k++) {
    const line = k === 4 || k === 5 ? over : k === 7 || k === 3 ? [...hook.filter(([s]) => s < 16), ...ending] : hook;
    if (k === 4) continue;                                   // a breath at the top of the bridge
    line.forEach(([s, note]) => t.place(t.at(k * 2 + (s >> 4), s % 16, swing), pluck(rand, midi(note), .6, .75, .45), .22));
  }
  return t;
}

function lounge(n) {
  const rand = random(3300 + n * 7919);
  const key = pickOne(rand, [50, 46, 53, 48, 51, 55]);      // D Bb F C Eb G
  const t = loop(82 + Math.floor(rand() * 16), 16);
  const maj7 = [4, 7, 11, 14], m7 = [3, 7, 10, 14], dom7 = [4, 7, 10, 14];
  const progressions = [[[0, maj7], [9, m7], [2, m7], [7, dom7]], [[2, m7], [7, dom7], [0, maj7], [0, maj7]], [[0, maj7], [5, maj7], [4, m7], [9, m7]],
    [[5, maj7], [4, m7], [2, m7], [7, dom7]], [[0, maj7], [2, m7], [4, m7], [5, maj7]], [[9, m7], [2, m7], [7, dom7], [0, maj7]]];
  const [verse, bridge] = twoOf(rand, progressions);
  const chords = song(verse, bridge);
  // Two feels: a swung jazz ride with brushes, or a straight bossa with a rim clave.
  const bossa = rand() < .45, swing = bossa ? 0 : .33;
  const ep = [[1, 1, 1], [2, .3 + rand() * .2, .6], [3, .1, .4], [7.1, .05, .06]];
  const comps = bossa ? [[[0, 1], [6, .6], [10, .6]], [[2, .8], [8, .7], [14, .5]]] : [[[0, 1], [10, .6]], [[0, 1], [6, .6], [11, .55]], [[3, .9], [10, .6]]];
  const [compA, compB] = twoOf(rand, comps);
  chords.forEach(([root, colours], bar) => {
    const r = key + root;
    const notes = colours.map(iv => { let m = r + iv; while (m < 57) m += 12; while (m > 74) m -= 12; return m; });
    (bar % 2 ? compB : compA).forEach(([s, g]) => notes.forEach(m => t.place(t.at(bar, s, swing), tone(midi(m), 2.2, ep, { decay: 1.1 }), .1 * g)));
    const next = key + chords[(bar + 1) % chords.length][0] - 12, low = r - 12;
    const line = bossa ? [[0, low], [6, low + 7], [8, low + 7], [14, low]] :
      [low, low + 7, low + (bar % 2 ? 12 : colours[0]), next + (rand() < .5 ? 1 : -1)].map((m, beat) => [beat * 4, m]);
    line.forEach(([s, m]) => t.place(t.at(bar, s), tone(midi(m), .7, [[1, 1], [2, .5, .7], [3, .2, .5]], { attack: .01, decay: .32 }), .5));
    if (bossa) {
      [0, 6, 8, 14].forEach(s => t.place(t.at(bar, s), kick(.6), .28));
      (bar % 2 ? [4, 10] : [0, 6, 12]).forEach(s => t.place(t.at(bar, s), drum(rand, 1700, .9, .015), .12));
      for (let s = 0; s < 16; s += 2) t.place(t.at(bar, s), noise(rand, .08, { band: 7500, decay: .025 }), s % 4 ? .12 : .07);
    } else {
      [0, 8].forEach(s => t.place(t.at(bar, s), kick(.7), .3));
      [4, 12].forEach(s => t.place(t.at(bar, s), noise(rand, .35, { band: 2600, q: 1.2, attack: .03, decay: .1 }), .5));
      [0, 4, 6, 8, 12, 14].forEach(s => t.place(t.at(bar, s, swing), noise(rand, .12, { band: 9000, q: .4, decay: .035 }), .18));
    }
  });
  // Vibraphone over the verses; the bridge leaves room for the piano.
  const steps = pickOne(rand, [[0, 6, 8, 14, 20, 24], [2, 6, 10, 16, 22], [0, 4, 8, 12, 18, 22, 28]]);
  const [tuneA, tuneB] = [phrase(rand, steps, PENTA, () => [key], key + 24), phrase(rand, steps, PENTA, () => [key], key + 24)];
  [[0, tuneA], [2, tuneB], [4, tuneA], [6, tuneB], [12, tuneA], [14, tuneB]].forEach(([bar, tune]) =>
    tune.forEach(([s, m]) => t.place(t.at(bar + (s >> 4), s % 16, swing), tone(midi(m), 1.6, [[1, 1, 1], [4, .2, .3]], { decay: .7 }), .16)));
  return t;
}

const STYLES = { highlife, afrobeats, lounge };
export const styles = Object.keys(STYLES);

// Renders a loop to samples: { samples, sampleRate, bpm, seconds }. Runs in a worker
// (src/music-worker.js) so making a tune never stalls the game.
export function renderMusic(style, variant = 0) {
  const t = (STYLES[style] ?? highlife)(variant);
  let power = 0;
  for (const v of t.out) power += v * v;
  // Every style comes out equally loud; gentle saturation glues the parts like a small speaker.
  const scale = .2 / Math.sqrt(power / t.out.length || 1e-9), drive = Math.tanh(1.3);
  for (let i = 0; i < t.out.length; i++) t.out[i] = Math.tanh(t.out[i] * scale * 1.3) / drive * .8;
  return { samples: t.out, sampleRate: SR, bpm: t.bpm, seconds: t.seconds };
}
