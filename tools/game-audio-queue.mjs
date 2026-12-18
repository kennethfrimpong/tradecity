// Print a reviewable recording queue without API calls or API keys.
import {languages} from '../src/language-pack.js';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const all=JSON.parse(execFileSync(process.execPath,[
  fileURLToPath(new URL('./make-sounds.mjs',import.meta.url)),
  '--inventory'
],{encoding:'utf8',maxBuffer:16*1024*1024}));
const language=process.argv.find(arg=>arg.startsWith('--language='))?.slice(11);
if(language&&!Object.hasOwn(languages,language))throw Error('Unknown audio language');
const batches=[
  ['Victory screens · Ludo and chess',/^(victory-|call-(?:[a-z]{2}-)?(?:banter-)?(?:chess-mate|ludo-win)-)/],
  ['Bouncer action effects',/^escort-/],
  ['Terrace spectators',/^game-crowd-/],
  ['Neighbourhood background details',/^scene-/],
  ['City conversations and table opponents',/^(talk-|guard-|abena-)/],
  ...Object.entries(languages).filter(([code])=>code!=='en').map(([code,label])=>[label,new RegExp('^call-'+code+'-')]),
  ['Ludo · Kobby',/^call-banter-ludo-/],
  ['Ludo · Maya',/^call-ludo-/],
  ['Games Terrace · Bouncers and bystanders',/^call-escort-/],
  ['Other games · Kobby',/^call-banter-/],
  ['Other table reactions',/^call-oware-/],
  ['Bowling and karting',/^(sport-|call-(bowling|kart)-)/],
  ['Golf and City Hunter',/^(impact-golf|call-(golf|hunter)-)/],
  ['Arcade and outdoor racing',/^(impact-|call-(boat|archery|beat|darts|football|hockey|hoops|tennis)-)/],
  ['Other table and park games',/^call-/],
  ['Remaining audio',/.*/]
];
const batch=language?all.filter(a=>a.type==='Voice'&&(a.language??'en')===language):all;
const pending=batch.filter(a=>a.status!=='Recorded');
const voices=pending.filter(x=>x.type==='Voice').length;
console.log('# TradeCity game audio recording queue\n');
console.log('There are '+voices+' spoken takes and '+(pending.length-voices)+' effects left. '+(batch.length-pending.length)+' takes have files on disk.\n');
console.log('Voice names are provisional cast slots. Audition one line per speaker before a batch. Check pacing against the action, trim silence, and listen on a phone with chat active. A recorded file still needs listening approval before release.\n');
console.log('Refresh this list with `node tools/game-audio-queue.mjs`. Preview the Ludo batch without sending requests with `node tools/make-sounds.mjs --dry \'--only=call-ludo-*,call-banter-ludo-*\'`. No generation is scheduled.\n');
const remaining=new Set(pending);
for(const [name,pattern] of batches){
  const rows=[...remaining].filter(row=>pattern.test(row.clip));
  if(!rows.length)continue;
  console.log('## '+name+' ('+rows.length+')\n');
  console.log('| Event ID | Cast or length | Direction and script |');
  console.log('| --- | --- | --- |');
  for(const row of rows){
    console.log('| `'+row.clip+'`'+(row.type==='Effect'?' #'+row.take:'')+' | '+(row.speaker||row.seconds+' s')+' | '+row.script.replaceAll('|','\\|')+' |');
    remaining.delete(row);
  }
  console.log();
}
