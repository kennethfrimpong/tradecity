import { commentaryMode, commentatorLabel,commentaryOptions, commentaryKey, setCommentaryMode } from './commentary.js';
import { readVoicePreferences, saveVoicePreferences } from './voice-preferences.js';

const optional={commentary: 'tradecity.commentary',haptics: 'tradecity.haptics'};
export function gameLevel(key){
  const initial=key==='haptics'?(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:65):85;
  try{
    const n=Number(localStorage.getItem(optional[key])??initial);
    return Number.isFinite(n)?Math.max(0,Math.min(100,n)):initial;
  }catch{return initial;}
}
const environmentKey = 'tradecity.environment.volume';
const changed = 'tradecity-sound-levels';

export function commentaryVolume(){
  return commentaryMode()==='off'?0:gameLevel('commentary');
}

export function soundLevels() {
  let environment = 100;
  try { environment = Number(localStorage.getItem(environmentKey) ?? 100); } catch {}
  return {
    environment: Number.isFinite(environment) ? Math.max(0, Math.min(100, environment)) : 100,
    commentary:gameLevel('commentary'),haptics:gameLevel('haptics'),
    voice: readVoicePreferences().volume,
  };
}

export function setSoundLevel(channel, value) {
  const level = Math.max(0, Math.min(100, Number(value)));
  if (!Number.isFinite(level)) return;
  if (channel === 'voice') saveVoicePreferences({ volume: level });
  else try { localStorage.setItem(optional[channel]??environmentKey, String(level)); } catch {}
  window.dispatchEvent(new CustomEvent(changed, { detail: { ...soundLevels(), [channel]: level } }));
}

export function onSoundLevels(callback) {
  window.addEventListener(changed, event => {if(event instanceof CustomEvent)callback(event.detail);});
  window.addEventListener('storage', event => {
    if ((event.key&&Object.values(optional).includes(event.key))||event.key === environmentKey || event.key === 'tradecity.voice.volume') callback(soundLevels());
  });
}

const titles = { voice: 'Voice chat', environment: 'Environment', commentary:'Game calls', haptics:'Vibration' };
export function soundSliders() {
  const values = soundLevels();
  const picker=`<label class="sound-level call-pack"><span>${commentatorLabel()}</span>
      <select data-call-pack>${commentaryOptions().map(([id,label])=>`<option value="${id}"${id===commentaryMode()?' selected':''}>${label}</option>`).join('')}</select>
    </label>`;
  return picker+Object.entries(titles).map(([key, title]) => `
    <label class="sound-level"><span>${title}</span><output aria-hidden="true">${values[key]}%</output>
      <input type="range" min="0" max="100" value="${values[key]}" data-sound-level="${key}">
    </label>`).join('');
}

export function connectSoundSliders(root) {
  const sync=()=>{
    for(const pick of root.querySelectorAll('[data-call-pack]'))pick.value=commentaryMode();
  };
  window.addEventListener('tradecity-commentary',sync);
  window.addEventListener('storage',e=>{if(!e.key||e.key===commentaryKey)sync();});
  root.addEventListener('change',e=>{
    if(e.target.matches('select[data-call-pack]'))setCommentaryMode(e.target.value);
  });
  root.addEventListener('input', ({ target }) => {
    const channel = target.dataset.soundLevel;
    if (channel) setSoundLevel(channel, target.value);
  });
  onSoundLevels(values => {
    for (const slider of root.querySelectorAll('[data-sound-level]')) {
      const value = values[slider.dataset.soundLevel];
      slider.value = value;
      slider.previousElementSibling.value = value + '%';
    }
  });
}
