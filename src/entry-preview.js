import { h } from './business/kit.js';
import { entryEffects } from './entry-effects.js';
import './entry-preview.css';

export function mountEntryPreview({effects,effect}) {
  const status = h('p',{role:'status'},'Choose an effect to replay it with sound.');
  const options = Object.entries(entryEffects);
  const buttons = options.map(([id,item]) => h('button',{
    type:'button','aria-pressed':'false',onclick:()=>play(id),
  },item.name));
  const panel = h('aside.entry-preview',{'aria-label':'Entry effects preview'},h('h2','Entry effects'),
    h('div',buttons),status);
  document.querySelector('.visit').append(panel);

  function play(id,delay = 0) {
    effects.play(id,{delay});
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(options[i][0]===id)));
    status.textContent = entryEffects[id].description;
  }
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    play(Object.hasOwn(entryEffects,effect) ? effect : 'lantern',550);
  }
}
