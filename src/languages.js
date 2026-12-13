import { detectLanguage,languages,translator } from './language-pack.js';
import './languages.css';

const key='tradecity.language';
let manual='';
try{manual=localStorage.getItem(key)??'';}catch{}
const language=detectLanguage(navigator.languages?.length?navigator.languages:[navigator.language||'en'],manual);
document.documentElement.lang=language;
const translate=translator(language);

function addPicker(row){
  if(row.querySelector('.tc-language'))return;
  const picker=document.createElement('select');
  picker.className='tc-language';picker.setAttribute('translate','no');
  picker.setAttribute('aria-label','Language · '+languages[language]);
  picker.title=languages[language];
  picker.add(new Option('Auto',''));
  for(const [code,name] of Object.entries(languages))picker.add(new Option(name,code));
  picker.value=Object.hasOwn(languages,manual)?manual:'';
  picker.addEventListener('change',()=>{
    try{
      if(picker.value)localStorage.setItem(key,picker.value);
      else localStorage.removeItem(key);
    }catch{picker.value=manual;return;}
    location.reload();
  });
  const wrap=document.createElement('span');
  wrap.className='language-choice';wrap.dataset.language=language.toUpperCase();
  wrap.append(picker);row.append(wrap);
}

// Only localise authored UI surfaces. Don't inspect free text, descriptions,
// chat, player rosters, product cards or the WebGL canvas.
const labels='.home-games-all,.lobby-intro h1,.lobby-intro h1 span,.lobby-intro p,.lobby-intro a,.home-lobby-actions>*,.home-lobby-districts button,.discover-card>strong,.discover-card>span,.home-profile small,.home-profile button,.home-games-dialog h3,.home-games-body h3,dialog h1,dialog h2,dialog .game-start small,dialog .shelf-rules,dialog .game-tools input,dialog button,dialog summary,dialog label,dialog .pad-hint,.pad-key b,.haven-service span,.haven-service button,.seek-controls button,.visit-hud button,.player-actions button,.player-secondary,.player-text,.arrival-kicker,dialog .rec-tab,dialog .rec-control,dialog .rec-primary,dialog .account-copy';
const skip='[translate=no],[contenteditable],.rec-players,.shop-product,.shop-card,.room-members,.friends-list,.profile-name,.product-description,.chat-message';
function label(element){
  if(element.closest(skip))return;
  for(const node of element.childNodes){
    if(node.nodeType!==3||!node.data.trim())continue;
    const value=translate(node.data);
    if(value!==node.data)node.data=value;
  }
  if(element.placeholder)element.placeholder=translate(element.placeholder);
  const aria=element.getAttribute('aria-label');
  if(aria&&translate(aria)!==aria)element.setAttribute('aria-label',translate(aria));
}
function scan(root){
  if(root.nodeType!==1||root.tagName==='SVG')return;
  if(root.matches('.home-brand-row'))addPicker(root);
  else if(root.childElementCount)root.querySelectorAll('.home-brand-row').forEach(addPicker);
  if(language==='en')return;
  if(root.matches(labels))label(root);
  root.querySelectorAll(labels).forEach(label);
}
scan(document.body);
const changes=new MutationObserver(records=>{
  for(const {target,addedNodes} of records){
    let text=false;
    for(const n of addedNodes){
      if(n.nodeType===3)text=true;
      else if(n.nodeType===1&&n.tagName!=='SVG')scan(n);
    }
    if(language!=='en'&&text&&target.matches(labels))label(target);
  }
});
if(language!=='en'||!location.search.match(/[?&](city|room|order)=/))changes.observe(document.body,{subtree:true,childList:true});
