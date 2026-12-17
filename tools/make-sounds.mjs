// TradeCity's sounds, made once with ElevenLabs sound effects (model SFX v3) and kept in the repo.
//   node tools/make-sounds.mjs --dry     what would be made and roughly what it costs
//   node tools/make-sounds.mjs           make missing clips, write src/sound-manifest.json and tools/out/sound-review.html
//                                        (a clip whose new take is not made yet keeps playing its previous recording)
//   --only=abena-hello,pay               make only these (others stay missing until a later run);
//                                        a trailing * matches a prefix: --only=talk-*  or  --only=talk-staff*
//   --no-voices                          skip the spoken lines (src/voice-lines.js, spoken with Eleven v4)
//   --inventory                          print clip status and recording directions as JSON, no requests
//   --voice-list                         print the full spoken-line queue as CSV without making requests
// Needs ELEVENLABS_API_KEY in the environment or in .env.local (git-ignored).
// Each clip is named by a hash of its prompt and settings, so editing a prompt makes a new clip
// and re-running only pays for what is missing.
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, unlinkSync, renameSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {audienceTakes} from './audience-takes.mjs';
import {gameImpacts} from './game-impacts.mjs';
import { gameEffects } from '../src/recreation-sound.js';
import { LINES } from '../src/voice-lines.js';

const root = new URL('../', import.meta.url);
const audioDir = new URL('src/assets/sound/', root);
const outDir = new URL('tools/out/', root);
for (const f of ['.env.local', '.env']) {
  if (!existsSync(new URL(f, root))) continue;
  for (const line of readFileSync(new URL(f, root), 'utf8').split('\n')) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
const KEY = process.env.ELEVENLABS_API_KEY;
const dry = process.argv.includes('--dry');
const MODEL = 'eleven_text_to_sound_v3';
const VOICE_MODEL = 'eleven_v4';
const only = (process.argv.find(a => a.startsWith('--only=')) ?? '').slice(7).split(',').filter(Boolean);
const withVoices = !process.argv.includes('--no-voices');
const NO_MUSIC = ' No music, no speech in a recognisable language.';

// name: [prompt, seconds, { loop, variants, influence }]
// Ambience beds loop seamlessly and crossfade by area; one-shots play on game events.
const SOUNDS = {
  ...gameEffects,
  ...gameImpacts,
  'sport-kart-engine': ['Close onboard field recording of one petrol rental go kart, small 4 stroke single cylinder motor held at constant medium RPM under load, gritty evenly pulsing exhaust and subtle drivetrain whine. Constant pitch throughout, no acceleration, no wind or voices.', 4, {loop:true}],
  'sport-kart-scrub': ['One short rubber tyre chirp then textured scrub sliding over dry karting tarmac. Dry close microphone, no engine, music or voices.', .85],
  'sport-kart-bump': ['One padded go kart bumper hits a stack of rubber tires, dull heavy rubber thump and very brief chassis rattle. Isolated close up, no voices.', .75],
  'sport-lane-roll': ['A heavy bowling ball rolls steadily on a polished wooden bowling lane. Low continuous textured rumble, close floor microphone. Constant speed, no pins or voices.', 2.6, {loop:true}],
  'sport-lane-release': ['Single heavy bowling ball lands on hard maple with a low hollow woody thump at the very beginning. Indoor bowling alley acoustic, isolated impact.', .65],
  'sport-lane-strike': ['Bowling ball hits a full rack of ten real bowling pins immediately. Explosive cascading hollow wooden clatter scattering in a modern bowling alley then short tail. No crowd.', 1.85],
  'sport-lane-spare': ['Bowling ball knocks over just two pins. Distinct hollow hard plastic on wood clacks and one short pin rattle. Immediate isolated impact, no crowd.', 1.1],
  'sport-lane-sweep': ['Mechanical bowling alley pinsetter sweep bar lowers and slides, a soft pneumatic whirr ending with a quick metal click, close and dry.', 1.1],
  'pilolo-camera-lift': ['Cinematic strategy game camera pulls up fast from ground level. One dark soft bass swell with a rising air sweep, clean transient and no melody, speech or percussion.', .78],
  'pilolo-area-reveal': ['A soft low cinematic hit with a brief shimmering airy tail as a park search boundary lights up on an overhead map. Suspenseful but friendly. No music or voices.', 1.12],
  'pilolo-wood-pickup': ['Close single dry wooden stick lifted quickly off dust, a short wood clack and tiny hand cloth brush. Crisp and clean. No footsteps, music or voices.', .50],
  'rest-mat-unroll': ['Close soft woven straw mat unrolling over a flat terrace. Gentle straw rustle, two soft cloth taps as the mat settles. No other sounds.', .95],
  // Ambience beds
  'amb-street-day': ['Busy daytime street in a West African town: steady traffic and minibus engines idling, occasional distant car horns, people chatting as they pass, footsteps on dusty pavement, a hawker calling far away.' + NO_MUSIC, 22, { loop: true }],
  'amb-street-night': ['Warm tropical town street at night: crickets and frogs, a car passing slowly in the distance, faint chatter and pots from a roadside kitchen, a dog barking far away.' + NO_MUSIC, 22, { loop: true }],
  'amb-arcade': ['Inside a small, busy shopping arcade: soft crowd murmur, footsteps echoing on tile floors, a shop door chime now and then, air conditioning hum, a trolley wheel rolling.' + NO_MUSIC, 22, { loop: true }],
  'amb-kitchen': ['Inside a small roadside restaurant at lunchtime: a big pot of rice simmering, a ladle scraping a metal pot, oil sizzling, plates clinking, quiet customers chatting, a ceiling fan turning.' + NO_MUSIC, 22, { loop: true }],
  'amb-market': ['Open-air market lane in the morning: traders talking and bargaining softly, plastic bags rustling, a wooden crate set down, a motorbike passing in the distance, birds overhead.' + NO_MUSIC, 22, { loop: true }],
  'amb-garden': ['A city park with tall palm trees in the afternoon: tropical birds singing, wind moving through palm leaves, distant traffic, children playing far away.' + NO_MUSIC, 22, { loop: true }],

  // Footsteps, a few takes each so walking never sounds like one sample on repeat
  'step-pavement': ['A single footstep in canvas sneakers on dusty concrete pavement, close and dry, no reverb.', .5, { variants: 4 }],
  'step-tile': ['A single footstep in canvas sneakers on a polished tile floor indoors, close, slight room echo.', .5, { variants: 4 }],
  // A grown-up pet walking: soft pads, a faint click of claws on hard floors
  'paw-pavement': ['A single soft padded paw step of a large dog on dusty concrete pavement, a faint click of claws, close and dry, no reverb.', .5, { variants: 4 }],
  'paw-tile': ['A single soft padded paw step of a large dog on a polished tile floor indoors, light claw tap, close, slight room echo.', .5, { variants: 4 }],

  // Riding: the player's own bicycle or motorbike. Loops follow speed.
  'bike-roll': ['Riding a bicycle on smooth asphalt: tyres humming on the road and the steady ticking of the rear hub freewheel, close, no wind noise.' + NO_MUSIC, 6, { loop: true }],
  'moto-engine': ['Engine of a small 110cc moped motorbike ridden at steady speed, buzzing four-stroke putter, heard by the rider, close.' + NO_MUSIC, 6, { loop: true }],
  'bike-brake': ['Bicycle rim brakes squeezed hard: a short thin squeal of brake pads as the bike slows, outdoors.', .8, { variants: 2 }],
  'moto-brake': ['A small motorbike braking hard on asphalt, a brief tyre scuff and the engine dropping to idle.', 1],
  'bike-stand': ['A bicycle kickstand flicked up with a light metal clack, outdoors, close.', .5, { variants: 2 }],
  'door-slide': ['Automatic glass shop doors sliding open with a soft electric whir and rubber seal, outdoors entrance.', 1.4],

  // Traffic, played from each vehicle's position. Engines loop and follow the vehicle's speed.
  'car-engine': ['Engine of a small petrol saloon car cruising slowly past, steady low hum and tyre roll on asphalt, close.' + NO_MUSIC, 8, { loop: true }],
  'trotro-engine': ['Engine of an old diesel minibus driving slowly, loud rattling diesel clatter and loose panels, close.' + NO_MUSIC, 8, { loop: true }],
  'car-horn': ['A short double toot of a small car horn, two quick beeps, outdoors.', .8, { variants: 2 }],
  'van-door': ['The sliding side door of an old minibus rolled along its track and banged into place.', 1.6],
  'car-door': ['A car door closing with a solid thunk, outdoors.', .8],

  // Animals and the town around you, scattered so the looping beds never sound repetitive
  'goat': ['A single goat bleating once, outdoors, mid distance.', 1.4, { variants: 2 }],
  'sheep': ['A single sheep baaing once, outdoors, mid distance.', 1.4, { variants: 2 }],
  'rooster': ['A rooster crowing once in the early morning, a little distant, outdoors.', 2.5],
  'far-horn': ['A car horn honking twice far away down a busy town street, distant and soft.', 1.5, { variants: 3 }],
  'far-moto': ['A small motorbike accelerating past at a distance down a town street, then fading away.', 2.5, { variants: 2 }],
  'far-dog': ['A dog barking a few times far away at night, distant, outdoors.', 2, { variants: 2 }],
  // Pet calls and emotes (src/emotes.js), heard by players nearby.
  'pet-bark': ['One friendly bark from a small happy dog, close, dry, no reverb.', .8, { variants: 3 }],
  'pet-meow': ['One short friendly meow from a house cat, close, dry, no reverb.', 1, { variants: 3 }],
  'pet-rabbit': ['A pet rabbit\'s tiny excited squeak and one quick thump of a hind foot on the ground, close, dry.', .8, { variants: 2 }],
  'pet-squirrel': ['A red squirrel\'s short chattering chirp, close, outdoors, dry.', .8, { variants: 2 }],
  'emote-clap': ['One person clapping their hands five or six times, cheerful, close, dry, no crowd.', 1.6],

  // Game events
  'pay': ['A phone tapped on a contactless card reader: a tiny soft tap, then a clean, bright two-note payment approved chime, the second note higher, short and pleasant.', 1],
  'cash': ['Paper cedi notes and a few coins handed over a shop counter, then a small cash register ding.', 1.5],
  'scoop': ['A metal spoon scooping rice and stew onto a ceramic plate, one scoop, close.', .7, { variants: 3 }],
  'lift-hum': ['Inside a small elevator car while it moves: a steady low electric motor hum and soft cable whir.' + NO_MUSIC, 6, { loop: true }],
  'stamp': ['A rubber stamp thumped firmly onto a paper passport, one single stamp.', .8],
  'errand': ['A short bright cheerful marimba flourish of three rising notes, a reward jingle for a game.', 1.6],
  'tick': ['A soft wooden click, like ticking a box with a pencil.', .5],
  'serve': ['A ceramic plate of rice set down on a wooden counter, a spoon clinking.', .9],
  'shop-door': ['A glass shop door opening with a small brass bell chiming above it.', 1.2],
  'frozy-bell': ['A small brass hand bell rung twice on an ice cream cart outdoors.', 1.2],
  'lift-ding': ['A single soft elevator arrival chime.', 1],
  'lift-doors': ['Small elevator doors sliding open smoothly, a light mechanical rumble.', 1.6],
  'map': ['A folded paper map being opened and smoothed flat.', 1],
};

audienceTakes(SOUNDS);
const hash = (...parts) => createHash('sha256').update(parts.join('\n')).digest('hex').slice(0, 12);
const plan = Object.entries(SOUNDS).flatMap(([name, [prompt, seconds, opts = {}]]) =>
  Array.from({ length: opts.variants ?? 1 }, (_, take) => {
    const script=opts.scripts?.[take]??prompt;
    // Retain the two released, wordless groans after rewording the brief.
    const original=name==='game-crowd-boo'?['be46b53eaaa5','3fbe0c59d6f4'][take]:undefined;
    return {name, take, prompt:script, seconds, loop: Boolean(opts.loop), influence: opts.influence ?? .55,
    id: original??hash('tradecity', MODEL, script.trim(), `seconds=${seconds}`, `loop=${Boolean(opts.loop)}`, `take=${take}`),
  };}));
// Spoken lines: v4 costs about one credit per character of `say`.
const uncast = [];
for (const [name, l] of Object.entries(LINES)) {
  const entry = { name, take: 0, speaker: l.speaker, language:l.language, voice: l.voice, say: l.say, text: l.text };
  if (l.voice) plan.push({ ...entry, id: hash('tradecity', VOICE_MODEL, l.voice, l.say, ...(l.language?[l.language]:[])) });
  else uncast.push(entry);
}
const file = x => new URL(`${x.id}.mp3`, audioDir);
const matches = (name,pattern) => pattern.endsWith('*') ? name.startsWith(pattern.slice(0,-1)) : name===pattern;
const picked = name => only.some(o=>matches(name,o));
const pendingCast = withVoices ? uncast.filter(x => !only.length || picked(x.name)) : [];
// Adding six locales must not silently charge for all of them on a routine run.
// Inventory exports include every locale. Dry runs mirror the actual selection.
const inBatch = x => {
  if (x.language && x.language!=='en')
    return only.some(pattern=>pattern.startsWith('call-'+x.language+'-') && matches(x.name,pattern));
  return !only.length || picked(x.name);
};
const missing = plan.filter(x => inBatch(x) && !existsSync(file(x)) && (!x.voice || withVoices));
const todo = [...new Map(missing.map(x => [x.id, x])).values()];
const cost = x => x.voice ? x.say.length : x.seconds * 40;
if (process.argv.includes('--inventory')) {
  const rows = [...plan, ...uncast].filter(x => !only.length || picked(x.name)).map(x => ({
    clip: x.name, take: x.take + 1, type: x.speaker ? 'Voice' : 'Effect',
    status: !x.id ? 'Needs casting' : existsSync(file(x)) ? 'Recorded' : 'Missing',
    script: x.say ?? x.prompt, subtitle: x.text, language:x.language, speaker: x.speaker,
    seconds: x.seconds, loop: x.loop
  }));
  writeFileSync(1,JSON.stringify(rows)+'\n');
  process.exit(0);
}
if (process.argv.includes('--voice-list')) {
  const csv = row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(',');
  console.log(csv(['Status', 'Voice slot', 'Clip', 'Read', 'Subtitle', 'Characters', 'Language']));
  for (const x of plan.filter(x => x.voice && (!only.length || picked(x.name)))) {
    console.log(csv([existsSync(file(x)) ? 'Recorded' : 'Missing', x.speaker, x.name, x.say, x.text, x.say.length, x.language??'']));
  }
  for (const x of pendingCast) {
    console.log(csv(['Needs casting', x.speaker, x.name, x.say, x.text, x.say.length, x.language??'']));
  }
  process.exit(0);
}
if (pendingCast.length) {
  console.log(`${pendingCast.length} lines await ElevenLabs casting in src/voice-lines.js (${pendingCast.reduce((total,line)=>total+line.say.length,0)} characters)`);
}
const credits = todo.reduce((n, x) => n + cost(x), 0);
console.log(`${plan.length} clip entries, ${todo.length} unique takes to make (roughly ${Math.round(credits)} credits at most)`);
if (dry) {
  // Street talk is hundreds of short clips: summarise it by voice rather than listing each one.
  const groups = {};
  for (const x of missing.filter(x => x.name.startsWith('talk-'))) { const g = x.name.split('-').slice(0, 2).join('-'); groups[g] ??= [0, 0]; groups[g][0]++; groups[g][1] += cost(x); }
  for (const [g, [n, c]] of Object.entries(groups)) console.log(`  ${g}*  ${n} lines  ~${c}`);
}
if (dry) { for (const x of todo.filter(x => !x.name.startsWith('talk-'))) console.log(`  ${x.name}${x.take ? ' #' + (x.take + 1) : ''}  ${x.voice ? x.say.length + ' chars, voice' : x.seconds + 's' + (x.loop ? ' loop' : '')}  ~${Math.round(cost(x))}`); process.exit(0); }
if (todo.length && !KEY) { console.error('Needs ELEVENLABS_API_KEY (environment or .env.local).'); process.exit(1); }
mkdirSync(audioDir, { recursive: true });

async function generate(x, loop) {
  const body = { text: x.prompt, model_id: MODEL, prompt_influence: x.influence, duration_seconds: x.seconds };
  if (loop) body.loop = true;
  return fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
    method: 'POST', headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
}
async function speak(x) {
  return fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(x.voice)}?output_format=mp3_44100_128`, {
    method: 'POST', headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ text: x.say, model_id: VOICE_MODEL, language_code:x.language }),
  });
}
// A refused take stops the run, but what was already made is still normalised and listed below,
// so a re-run neither pays for it twice nor leaves it unnormalised.
let failed = false;
for (const x of todo) {
  let r = x.voice ? await speak(x) : await generate(x, x.loop);
  // If this model refuses the loop flag, fall back to a plain clip; the engine crossfades its ends.
  if (!r.ok && !x.voice && x.loop && r.status === 422) r = await generate(x, false);
  if (!r.ok) { console.error(x.name, r.status, (await r.text()).slice(0, 200)); failed = true; break; }
  writeFileSync(file(x), Buffer.from(await r.arrayBuffer()));
  console.log('made', x.name, x.take ? '#' + (x.take + 1) : '');
}

// Loudness: ElevenLabs clips arrive at very different levels, so each new clip is normalised in
// place once: ambience loops to a common loudness, short one-shots to a common peak. The engine
// then sets the balance between categories. `--normalize-all` redoes every clip.
const ff = args => spawnSync('ffmpeg', ['-v', 'info', '-nostats', '-y', ...args], { encoding: 'utf8' });
const maxDb = path => { const m = /max_volume: (-?[0-9.]+) dB/.exec(ff(['-i', path, '-af', 'volumedetect', '-f', 'null', '-']).stderr || ''); return m ? +m[1] : 0; };
const normalizeAll = process.argv.includes('--normalize-all');
for (const x of plan.filter(x => normalizeAll || todo.includes(x) && existsSync(file(x)))) {
  const path = fileURLToPath(file(x)), tmp = path.replace(/\.mp3$/, '.tmp.mp3');
  if (!existsSync(path)) continue;
  // Speech to a common loudness, ambience loops quieter, one-shots to a common peak.
  const filter = x.voice ? 'loudnorm=I=-18:TP=-2:LRA=7' : x.loop ? 'loudnorm=I=-28:TP=-3:LRA=11' : `volume=${(-3 - maxDb(path)).toFixed(2)}dB`;
  // Street talk is many small clips heard from a few metres away: mono at 40 kbps is plenty.
  const quality = x.name.startsWith('talk-') ? ['-ac', '1', '-b:a', '40k'] : ['-b:a', '128k'];
  const r = ff(['-i', path, '-af', filter, '-ar', '44100', '-c:a', 'libmp3lame', ...quality, tmp]);
  if (r.status !== 0) { console.error('normalise failed', x.name, (r.stderr || '').slice(-300)); process.exit(1); }
  renameSync(tmp, path);
}

// The manifest lists only takes that exist. A clip whose new take is not made yet (an edited prompt
// or line, or one left out by --only or --no-voices) keeps its previous recording until it is,
// so a partial run never points the game at a missing file or silences a line.
const manifestUrl = new URL('src/sound-manifest.json', root);
const previous = (() => { try { return JSON.parse(readFileSync(manifestUrl, 'utf8')).clips ?? {}; } catch { return {}; } })();
const made = name => existsSync(new URL(name, audioDir));
const manifest = { version: 1, model: MODEL, clips: {} };
for (const x of plan) {
  const entry = manifest.clips[x.name] ??= { loop: Boolean(x.loop), files: [] };
  if (made(`${x.id}.mp3`)) entry.files.push(`${x.id}.mp3`);
}
const waiting = [];
for (const [name, entry] of Object.entries(manifest.clips)) {
  if (entry.files.length) continue;
  const old = (previous[name]?.files ?? []).filter(made);
  if (old.length) { entry.files = old; waiting.push(name); } else delete manifest.clips[name];
}
if (only.length) for (const [name, entry] of Object.entries(previous)) {
  if (!picked(name)) manifest.clips[name] = entry;
}
writeFileSync(manifestUrl, JSON.stringify(manifest, null, 2) + '\n');
console.log('wrote src/sound-manifest.json');
if (waiting.length) console.log(`${waiting.length} clips keep their previous take until the new one is made`);

// Remove takes nothing uses any more: not in the plan and not kept above.
const keep = new Set([...plan.map(x => `${x.id}.mp3`), ...Object.values(manifest.clips).flatMap(c => c.files)]);
if (!only.length) for (const f of readdirSync(audioDir)) if (f.endsWith('.mp3') && !keep.has(f) && !f.endsWith('.tmp.mp3')) { unlinkSync(new URL(f, audioDir)); console.log('removed stale', f); }

// A page to listen to every clip.
mkdirSync(outDir, { recursive: true });
const rows = plan.filter(x => existsSync(file(x))).map(x => `<button data-src="../../src/assets/sound/${x.id}.mp3" data-loop="${x.loop ?? false}"${x.say ? ` title="${x.say.replace(/"/g, '&quot;')}"` : ''}>${x.name}${x.take ? ' #' + (x.take + 1) : ''}</button>`).join('');
writeFileSync(new URL('sound-review.html', outDir), `<!doctype html><meta charset="utf-8"><title>TradeCity sounds</title>
<style>body{margin:0;padding:24px;background:#1E1A40;color:#fff;font:600 15px system-ui}h1{margin:0 0 16px;color:#FFD43B}button{margin:5px;padding:10px 14px;border:3px solid #14112B;background:#fff;box-shadow:4px 4px 0 #14112B;font:800 14px system-ui;cursor:pointer}button.on{background:#FF3D8B}</style>
<h1>TradeCity sounds</h1><p>Click to play; loops play until clicked again.</p>${rows}
<script>let a,cur;document.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(a){a.pause();cur.classList.remove('on');if(cur===b){a=cur=null;return}}a=new Audio(b.dataset.src);cur=b;a.loop=b.dataset.loop==='true';a.onended=()=>b.classList.remove('on');a.play();b.classList.add('on')}</script>`);
console.log('wrote tools/out/sound-review.html');
if (failed) process.exit(1);
