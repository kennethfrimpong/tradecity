import {gameCalls,callKey} from './game-calls.js';
import { commentatorLines } from './recreation-sound.js';
import { boardCast, boardLines } from './board-game-cast.js';
import { DELIVERY, talkScript } from './chatter.js';
import { businesses } from './high-street.js';
import { exchangeShops } from './garden-layout.js';
import { mallShops } from './mall-layout.js';
import { previewVoiceLines } from './city-preview-dialogue.js';
import { conversationTakes } from './npc-dialogue.js';
import { nkutoVoiceTakes } from './nkuto-dialogue.js';
import { talkCast as CAST, talkHash as hash } from './talk-id.js';
export { talkId } from './talk-id.js';
import { radioVoiceLines } from './radio-programming.js';

// Every spoken line in TradeCity, and who says it. The game shows `text` (the line without its
// [directions]); tools/make-sounds.mjs speaks `say` with ElevenLabs v4 in the speaker's voice.
// Voices are ElevenLabs community voices, usable without adding them to the account; swap an id
// here and re-run the tool to recast someone.
export const VOICES = {
  abena: 'sR34GJdHBDjDlecWZUFt',   // Nhyira: young Ghanaian woman, soft
  akosua: 'QQswKXAu7aQVNxKFmOP8',  // Nana: warm middle-aged West African woman
  ama: 'y47FZICqt6oFf4Z89DXT',     // Pastie: warm middle-aged West African woman
  naa: 'D9xwB6HNBJ9h4YvQFWuE',     // Tobi: calm middle-aged West African woman
  adwoa: 'v411uyEKbaj63pTJHHbK',   // Rho: young West African woman
  esi: 'Y4Xi1YBz9HedbrvzwylK',     // Okoyé: young West African woman
  maame: 'Kd8dIzBuJvT1diS5oAPR',   // Christiania: gentle young woman
  hawker: '2vbhUP8zyKg4dEZaTWGn',  // Stella: warm young woman
  shopF: 'eOHsvebhdtt0XFeHVMQY',   // Olabisi: friendly young woman
  yaw: 'rfBxmoWuHgAsuCL8TK4F',     // Kwabena: young Ghanaian man, casual
  kwame: 'wmiJT1Zvn57mFFHkEXsq',   // Aswad: young Ghanaian man
  kofi: 'WieROso4QtSyVNa9XQtA',    // Kofi: middle-aged Ghanaian man
  guard: 'dInDfi2rwzYkrgMV18kn',   // Richard: deep, calm Ghanaian man
  mate: 'NWCYzEZIRjKG9C8z4tSK',    // Leonard: natural Ghanaian man
  shopM: 'm2aLp3TuimlUi7bUPZ1Z',   // Dela: friendly Ghanaian man
  nkuto: 'wmiJT1Zvn57mFFHkEXsq',   // Aswad: Nhyira, Nkuto Haven's clerk
  nkutoShopperF: '2vbhUP8zyKg4dEZaTWGn',
  nkutoShopperM: 'WieROso4QtSyVNa9XQtA',
  // Passers-by and shop clerks (src/chatter.js). Two voices of each kind so a chat is two people;
  // for now they borrow minor characters' voices, swap an id to recast the crowd.
  crowdF1: '2vbhUP8zyKg4dEZaTWGn', // Stella: warm young woman
  crowdF2: 'D9xwB6HNBJ9h4YvQFWuE', // Tobi: calm middle-aged West African woman
  crowdM1: 'WieROso4QtSyVNa9XQtA', // Kofi: middle-aged Ghanaian man
  crowdM2: 'NWCYzEZIRjKG9C8z4tSK', // Leonard: natural Ghanaian man
  staffF: 'eOHsvebhdtt0XFeHVMQY',  // Olabisi: friendly young woman
  staffM: 'm2aLp3TuimlUi7bUPZ1Z',  // Dela: friendly Ghanaian man
  traderF: 'eOHsvebhdtt0XFeHVMQY', // Afia, using Olabisi for the first audition
  traderM: 'm2aLp3TuimlUi7bUPZ1Z', // Efe, using Dela for the first audition
  fiifi: 'rfBxmoWuHgAsuCL8TK4F',    // Fiifi, using Kwabena for the first audition
  // Independent booth auditions. Recasting a commentator must not change the street cast.
  kobby: 'rfBxmoWuHgAsuCL8TK4F',
  maya: 'D9xwB6HNBJ9h4YvQFWuE',
  callsGuard: 'dInDfi2rwzYkrgMV18kn',
  // Cast these preview roles with city-specific performers in ElevenLabs before recording.
  'radio-rhythm-0': 'v411uyEKbaj63pTJHHbK', // Adjoa
  'radio-rhythm-1': 'rfBxmoWuHgAsuCL8TK4F', // Fiifi
  'radio-city-0': 'bDFumwYri07axD9161yA', // Kojo
  'radio-city-1': 'Y4Xi1YBz9HedbrvzwylK', // Esi
  'radio-night-0': 'D9xwB6HNBJ9h4YvQFWuE', // Naa
  'radio-night-1': 'YPceHjvgNX4Xkfv4m9lc', // Kweku
  'preview-lagos-buyer': 'ideEOMYLgcyF9rr94ycz', // Tunde
  'preview-lagos-seller': 'eOHsvebhdtt0XFeHVMQY', // Bisi
  'preview-lagos-first': 'b8XX4QShLFkd3yZQlz8T', // Sade
  'preview-lagos-second': 'zwbf3iHXH6YGoTCPStfx', // Kunle
  'preview-london-buyer': 'lDGeel1fnWlsSRjTLoXj', // Ellis
  'preview-london-seller': 'ZTcel8Lkn2zVO3kGsfRD', // Nina
  'preview-london-first': 'jUPSOpRcPt8GMPsWx5fy', // Mina
  'preview-london-second': 'XPItcki6tTIlq8JhllXm', // Arthur
  'preview-new-york-buyer': 'zfpxqh60b0TrMkJHDLsR', // Andre
  'preview-new-york-seller': 'oWjuL7HSoaEJRMDMP3HD', // Marisol
  'preview-new-york-first': 'Gvx1qZk9R4BUiBfsNPBU', // Nia
  'preview-new-york-second': 'GorLj2SsI4u2JqL58gAA', // Julian
};

// id: [speaker, say]
const SCRIPT = {
  // Vendors on Junction Road
  'abena-hello': ['abena', '[warmly] Akwaaba. Cash in or cash out?'],
  'abena-advance': ['abena', '[kindly] Running low? I’ve topped up your wallet from your mobile money.'],
  'abena-lunch': ['abena', '[delighted] Ei, lunch! Thank you, keep the change.'],
  'yaw-hello': ['yaw', '[cheerfully] Cold Frozy here! Vanilla or chocolate?'],
  'yaw-call': ['yaw', '[calling out loudly, outdoors] Frozy! Ice cold Frozy!'],
  'akosua-hello': ['akosua', '[friendly] Fresh oranges. Do you want one peeled?'],
  'ama-hello': ['ama', '[warmly] You’re welcome, my dear. What will you eat today?'],

  // Customers in Aunty Ama’s queue
  'adwoa-order': ['adwoa', 'One scoop, egg and plantain. Just a little shito, please.'],
  'kwame-order': ['kwame', 'Two scoops for me, with spaghetti, wele and hot shito.'],
  'esi-order': ['esi', 'One scoop with gari and egg, please. I’ll skip the shito today.'],

  // Errand clients, when you deliver
  'kofi-thanks': ['kofi', '[relieved] Ah, my waakye! Thank you, you’ve saved me.'],
  'naa-thanks': ['naa', '[pleased] Garden eggs and tomatoes! My stew will be sweet today. Thank you.'],
  'guard-thanks': ['guard', '[laughing] Ei, iced coffee! You made my day, my friend.'],
  'maame-thanks': ['maame', '[surprised and happy] For me? Ah, thank you! You’ve made my birthday.'],

  // Street calls, heard from where the caller stands
  'mate-call-1': ['mate', '[shouting, outdoors] Junction! Junction! Station, station!'],
  'mate-call-2': ['mate', '[shouting, outdoors] One more, one more! Junction, let’s go!'],
  'hawker-call-1': ['hawker', '[calling out, outdoors] Fresh tomatoes, fresh pepper! Come and buy!'],
  'hawker-call-2': ['hawker', '[calling out, outdoors] Garden eggs, garden eggs! Cheap, cheap!'],

  // Shop staff when you step up to a counter
  'shopF-1': ['shopF', '[friendly] You’re welcome! Take your time.'],
  'shopF-2': ['shopF', '[friendly] Hello! What are you looking for today?'],
  'shopF-food': ['shopF', '[friendly] You’re welcome! What will you have?'],
  'shopM-1': ['shopM', '[friendly] Akwaaba, feel free to look around.'],
  'shopM-2': ['shopM', '[friendly] Hello! What can I get for you?'],
  'shopM-food': ['shopM', '[friendly] You’re welcome! What will you have?'],
};

// Street talk: every line in chatter.js, in each voice that can say it. Ids are
// talk-<voice>-<hash of the words>, so the game can find a recording from what is said.
for (const [cast, lines] of Object.entries(talkScript([...businesses, ...mallShops, ...exchangeShops])))
  for (const text of new Set(lines)) for (const speaker of CAST[cast]) SCRIPT[`talk-${speaker}-${hash(text)}`] = [speaker, (DELIVERY.get(text) ?? '') + text];
for (const [cast, lines] of Object.entries(conversationTakes)) {
  for (const text of new Set(lines)) for (const speaker of new Set(CAST[cast])) {
    SCRIPT[`talk-${speaker}-${hash(text)}`] ??= [speaker, text];
  }
}
for (const [cast, lines] of Object.entries(nkutoVoiceTakes)) {
  for (const text of lines) for (const speaker of new Set(CAST[cast])) SCRIPT[`talk-${speaker}-${hash(text)}`] = [speaker, '[casual] ' + text];
}

for(const [id,{speaker,say}] of Object.entries(previewVoiceLines()))SCRIPT[id]=[speaker,say];

for(const [id,{speaker,say}] of radioVoiceLines())SCRIPT[id]=[speaker,say];

for(const [game,lines] of Object.entries(boardLines)){
  for(const [, , speaker] of boardCast[game]){
    for(const text of Object.values(lines).flat())SCRIPT['talk-'+speaker+'-'+hash(text)] = [speaker,'[conversational] '+text];
  }
}

for(const [id,say] of Object.entries(commentatorLines))SCRIPT[id]=['fiifi',say];

for(const [event,[speaker,delivery,...lines]] of Object.entries(gameCalls)){
  const language=event.match(/^([a-z]{2})-/)?.[1]??'en';
  const direction=speaker==='kobby'?'wry, playful':'calm, concise';
  lines.forEach((text,i)=>{SCRIPT[callKey(event,i)]=[speaker,'['+direction+', '+delivery+'] '+text,language];});
}

import {guardScript} from './venue-cast.js';
Object.assign(SCRIPT,guardScript());
const escorts=[
  ['callsGuard','quietly, to a colleague','Same table again?'],
  ['callsGuard','deadpan','Boss, you’re still here?'],
  ['callsGuard','politely firm','My friend, your time is up.'],
  ['callsGuard','patiently','We agreed. Last game.'],
  ['callsGuard','dryly','We saved you a seat. Outside.'],
  ['callsGuard','businesslike','The car is here, sir.'],
  ['callsGuard','calm over the radio','Send the van. Yes, again.'],
  ['crowdF2','laughing softly','At least let them finish the drink!'],
  ['crowdM1','calling out','See you tomorrow, champion!'],
];
escorts.forEach(([speaker,direction,text],i)=>{
  SCRIPT['call-escort-'+(i+1)]=[speaker,'['+direction+'] '+text];
});

export const LINES = Object.fromEntries(Object.entries(SCRIPT).map(([id, [speaker, say, language]]) =>
  [id, { speaker, language, voice: VOICES[speaker], say, text: say.replace(/\[[^\]]*\]\s*/g, '').trim() }]));
export const line = id => LINES[id]?.text ?? '';
