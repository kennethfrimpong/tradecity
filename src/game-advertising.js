import { h } from './business/kit.js';

import { adPalettes, artworkUrl, hasCreative } from './ad-artwork.js';

let rows=new Map(), refreshAt=0, loading;
const subscribers=new Set();
export const creativeFor=id=>rows.get(id);
export function onCreativeChange(callback) {
  subscribers.add(callback);
  return ()=>subscribers.delete(callback);
}
export function refreshCreatives() {
  if(document.hidden||performance.now()<refreshAt)return loading;
  if(loading)return loading;
  loading=fetch('/api/ad-placements').then(async response=>{
    if(!response.ok)return;
    const {placements}=await response.json();
    if(!Array.isArray(placements))return;
    const updated=new Map(placements.map(row=>[row.id,row]));
    if([...updated.values()].some(row=>rows.get(row.id)?.revision!==row.revision)){
      rows=updated;
      for(const callback of subscribers)callback();
    }
  }).catch(()=>{}).finally(()=>{loading=null;refreshAt=performance.now()+105_000+Math.random()*20_000;});
  return loading;
}

export function gameSponsor(id) {
  const creative=creativeFor(id);
  if(!creative?.enabled||!hasCreative(creative))return null;
  const [base,ink]=adPalettes[creative.palette]??adPalettes.forest;
  const element=h('div.game-sponsor',{dataset:{placement:id},style:`--sponsor-base:${base};--sponsor-ink:${ink}`},
    h('small','Sponsored'),h('strong',creative.headline),creative.byline?h('span',creative.byline):null);
  if(creative.hasImage){
    const image=h('img',{alt:creative.headline||'Sponsor artwork',src:artworkUrl(creative)});
    image.onload=()=>{element.classList.add('with-art');element.replaceChildren(h('small','Sponsored'),image);};
  }
  return element;
}
