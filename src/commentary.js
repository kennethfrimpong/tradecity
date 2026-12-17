// Personal audio preference. Never include this in match state or matchmaking.
export const commentaryOptions=[
  ['banter','Banter'],['gh','🇬🇭 Ghana banter'],['ng','🇳🇬 Nigeria banter'],['normal','Normal'],['off','Off']
];
export const commentaryKey='tradecity.game.calls';
const valid=value=>commentaryOptions.some(([id])=>id===value);
let session;
export function commentaryMode(){
  if(session)return session;
  try{const mode=localStorage.getItem(commentaryKey);if(valid(mode))return mode;}catch{}
  return 'banter';
}
export function setCommentaryMode(value){
  if(!valid(value))return;
  session=value;
  try{localStorage.setItem(commentaryKey,value);session=undefined;}catch{}
  globalThis.window?.dispatchEvent(new Event('tradecity-commentary'));
}

export function localCommentator(voices,mode){
  const local=voices.filter(v=>v.localService&&/^en(-|_|$)/i.test(v.lang));
  const preferred=mode==='gh'?'en-gh':mode==='ng'?'en-ng':null;
  return local.find(v=>v.lang.toLowerCase().replace('_','-')===preferred)??local[0];
}
