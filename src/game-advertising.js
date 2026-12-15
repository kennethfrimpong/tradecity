import { h } from './business/kit.js';

import { adPalettes, artworkUrl, hasCreative } from './ad-artwork.js';

let rows=new Map(), refreshAt=0, loading, boundaryTimer;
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
    const {placements,nextChangeMs,serverTime}=await response.json();
    if(!Array.isArray(placements))return;
    clearTimeout(boundaryTimer);
    // Use time relative to the server so a phone's time zone or clock skew
    // cannot stretch a campaign. Retire expired images even while offline.
    if(Number.isFinite(nextChangeMs)&&nextChangeMs>0&&nextChangeMs<=180_000){
      const cutoff=Date.parse(serverTime)+nextChangeMs;
      boundaryTimer=setTimeout(()=>{
        let changed=false;
        for(const [id,row] of rows)if(row.enabled&&row.endsAt&&Date.parse(row.endsAt)<=cutoff){
          rows.set(id,{id,enabled:false,revision:-1});
          changed=true;
        }
        refreshAt=0;
        if(changed)for(const callback of subscribers)callback();
        void refreshCreatives();
      },nextChangeMs+25);
    }
    const updated=new Map(placements.map(row=>{
      const previous=rows.get(row.id);
      return [row.id,previous?.revision===row.revision?previous:row];
    }));
    if([...updated.values()].some(row=>rows.get(row.id)?.revision!==row.revision)){
      rows=updated;
      for(const callback of subscribers)callback();
    }
  }).catch(()=>{}).finally(()=>{loading=null;refreshAt=performance.now()+105_000+Math.random()*20_000;});
  return loading;
}

const samples={
  'ludo-yard-red':['Waakye Wura',new URL('./assets/cities/home/store-wura.webp',import.meta.url)],
  'ludo-yard-yellow':['Mango Junction',new URL('./assets/cities/home/hero-mall-atrium.webp',import.meta.url)],
  'ludo-yard-green':['Nkuto Haven',new URL('./assets/cities/home/store-haven.webp',import.meta.url)],
  'ludo-yard-blue':['Private City',new URL('./assets/cities/home/private-waterfront.webp',import.meta.url)]
};

export const houseImage=id=>samples[id]?String(samples[id][1]):null;
function houseBanner(id){
  return h('div.house-banner',h('img',{src:houseImage(id),alt:'',draggable:false}),h('span',samples[id][0]));
}

export function cornerImage(id){
  const item=creativeFor(id);
  if(item?.enabled&&hasCreative(item))return item.hasImage?artworkUrl(item):null;
  return item?.enabled===false&&item.revision!==-1?null:houseImage(id);
}

export function gameSponsor(id) {
  const creative=creativeFor(id);
  if(!creative?.enabled||!hasCreative(creative)){
    // House art carries no campaign ID, so it cannot bill a sponsor.
    const sample=samples[id];
    if(!sample||(creative?.enabled===false&&creative.revision!==-1))return null;
    return houseBanner(id);
  }
  const [base,ink]=adPalettes[creative.palette]??adPalettes.forest;
  const element=h('div.game-sponsor',{dataset:creative.hasImage?{}:{placement:id,revision:creative.revision},style:`--sponsor-base:${base};--sponsor-ink:${ink}`},
    h('small','Sponsored'),h('strong',creative.headline),creative.byline?h('span',creative.byline):null);
  if(creative.hasImage){
    const image=h('img',{alt:creative.headline||'Sponsor artwork',draggable:false});
    if(samples[id])image.onerror=()=>element.replaceWith(houseBanner(id));
    image.onload=()=>{
      element.classList.add('with-art');
      element.replaceChildren(h('small','Sponsored'),image);
      Object.assign(element.dataset,{placement:id,revision:creative.revision});
    };
    image.src=artworkUrl(creative);
  }
  return element;
}
