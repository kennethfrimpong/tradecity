// Booth selection belongs to the listener, never to the room or the rule set.
export const commentaryKey='tradecity.game.calls';
export const commentaryLanguage=()=>{
  const lang=globalThis.document?.documentElement?.lang?.toLowerCase().split(/[-_]/)[0];
  return ['es','fr','pt','de','hi','zh'].includes(lang)?lang:'en';
};
const labels={
  en:['Commentator','Banter','Calm','Off'],
  es:['Narrador','Bromas','Serena','Sin voz'],
  fr:['Commentaire','Taquin','Calme','Sans voix'],
  pt:['Narração','Humor','Calma','Sem voz'],
  de:['Kommentar','Frech','Ruhig','Aus'],
  hi:['कमेंट्री','मस्ती','शांत','बंद'],
  zh:['解说','调侃','沉稳','关闭'],
};
export const commentatorLabel=()=>labels[commentaryLanguage()][0];
export function commentaryOptions(){
  const [,banter,calm,off]=labels[commentaryLanguage()];
  return [['banter','Kobby · '+banter],['normal','Maya · '+calm],['off',off]];
}
const legacy=mode=>mode==='gh'||mode==='ng'?'banter':mode;
let session;
export function commentaryMode(){
  if(session)return session;
  try{
    const old=localStorage.getItem(commentaryKey);
    const mode=legacy(old);
    if(mode!==old)localStorage.setItem(commentaryKey,mode);
    if(['normal','off'].includes(mode))return mode;
  }catch{}
  return 'banter';
}
export function setCommentaryMode(value){
  const mode=legacy(value);
  if(!['banter','normal','off'].includes(mode))return;
  session=mode;
  try{localStorage.setItem(commentaryKey,mode);session=undefined;}catch{}
  globalThis.window?.dispatchEvent(new Event('tradecity-commentary'));
}

// Use only installed voices. Never send the listener's lines to a network voice.
export function localCommentator(voices,mode,lang=commentaryLanguage()){
  if(mode==='off')return;
  const code=v=>v.lang.toLowerCase().replaceAll('_','-');
  const local=voices.filter(v=>v.localService&&code(v).split('-')[0]===lang);
  if(lang==='zh')return local.find(v=>/^zh-(cn|hans|tw)/.test(code(v)))??local.find(v=>code(v)==='zh');
  if(legacy(mode)==='banter'&&lang==='en'){
    const voice=local.find(v=>code(v)==='en-gh')??local.find(v=>code(v)==='en-ng');
    if(voice)return voice;
  }
  return mode==='normal'?(local.find(v=>v.default)??local[0]):local[1]??local[0];
}
