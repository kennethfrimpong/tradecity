// Print a reviewable recording queue without API calls or API keys.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const all=JSON.parse(execFileSync(process.execPath,[
  fileURLToPath(new URL('./make-sounds.mjs',import.meta.url)),
  '--inventory','--only=call-*,impact-*,sport-*'
],{encoding:'utf8'}));
const batches=[
  ['Ludo · Banter',/^call-banter-ludo-/],
  ['Ludo · Ghana banter',/^call-gh-ludo-/],
  ['Ludo · Nigeria banter',/^call-ng-ludo-/],
  ['Ludo · Normal',/^call-ludo-/],
  ['Games Terrace · Bouncers and bystanders (future scenes)',/^call-escort-/],
  ['Other games · Banter',/^call-banter-/],
  ['Other table reactions',/^call-oware-/],
  ['Bowling and karting',/^(sport-|call-(bowling|kart)-)/],
  ['Golf and City Hunter',/^(impact-golf|call-(golf|hunter)-)/],
  ['Arcade and outdoor racing',/^(impact-|call-(boat|archery|beat|darts|football|hockey|hoops|tennis)-)/],
  ['Other table and park games',/.*/]
];
const pending=all.filter(a=>a.status!=='Recorded');
const voices=pending.filter(x=>x.type==='Voice').length;
console.log('# TradeCity game audio recording queue\n');
console.log('There are '+voices+' spoken takes and '+(pending.length-voices)+' effects left. '+(all.length-pending.length)+' takes have files on disk.\n');
console.log('Voice names are provisional cast slots. Audition one line per speaker before a batch. Check pacing against the action, trim silence, and listen on a phone with chat active. A recorded file still needs listening approval before release.\n');
console.log('Refresh this list with `node tools/game-audio-queue.mjs`. Preview the Ludo batch without sending requests with `node tools/make-sounds.mjs --dry \'--only=call-ludo-*,call-banter-ludo-*,call-gh-ludo-*,call-ng-ludo-*\'`. No generation is scheduled.\n');
const remaining=new Set(pending);
for(const [name,pattern] of batches){
  const rows=[...remaining].filter(row=>pattern.test(row.clip));
  if(!rows.length)continue;
  console.log('## '+name+' ('+rows.length+')\n');
  console.log('| Event ID | Cast or length | Direction and script |');
  console.log('| --- | --- | --- |');
  for(const row of rows){
    console.log('| `'+row.clip+'` | '+(row.speaker||row.seconds+' s')+' | '+row.script.replaceAll('|','\\|')+' |');
    remaining.delete(row);
  }
  console.log();
}
