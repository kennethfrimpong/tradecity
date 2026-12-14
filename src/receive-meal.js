import {api,h,clear,STATUS,signInCard} from './business/kit.js';
import {postTreat} from './meal-invite.js';
import {mealNotice} from './wura-packs.js';
import {brandImage,catalogThumbnail} from './accra-brand-media.js';
import {waakyeWura} from './accra-brand-catalog.js';
import './receive-meal.css';

const token=location.hash.slice(1);
window.addEventListener('hashchange',()=>location.reload());
const root=document.querySelector('#invitation');
document.querySelector('header img').src=brandImage(waakyeWura.logo);
const post=(path,data={})=>postTreat(path,{token,...data});
const text=s=>h('p',s);
const label=(title,field)=>h('label',title,field);
let last;
const tracking={pending_payment:'Waiting for your friend to pay',paid:'Paid · Waiting for the kitchen',accepted:'Your meal is being prepared'};
async function open(){
  try{
    const t=await post('view');
    if(t.fulfilment){
      if(t.status!==last||!last){
        clear(root,banner(t),h('h1',tracking[t.status]||STATUS[t.status]||tracking.pending_payment),
          ...items(t),t.code?h('strong.code',t.code):h('div',text('Confirm this code with your friend before they pay.'),h('strong.code',t.matchCode)),
          text(t.fulfilment==='pickup'?'Pickup at '+(t.pickup?.address||'Waakye Wura'):'Delivery selected'),
          text('Reopen this link in the same browser to track the meal for up to 48 hours.'));
        last=t.status;
      }
      if(!['declined','cancelled','expired','completed','refunded'].includes(t.status))setTimeout(open,6000);
      return;
    }
    const {user}=await api('/auth/me');
    if(!user&&!t.preview)return signInCard(root,{title:'A friend is treating you',intro:'Sign in to choose where to receive your meal.',onSignedIn:open,compact:true});
    choose(t,user);
  }catch(err){
    clear(root,h('h1','Meal invitation'),text(err.message),h('button',{onclick:open},'Try again'));
  }
}
const banner=t=>h('small',t.preview?'Test kitchen · No charge or delivery':'Your friend pays');
const items=t=>t.items.map(p=>{
  const photo=waakyeWura.catalog.find(i=>i.name===p.name)?.photo;
  return h('article',photo?h('img',{src:catalogThumbnail(photo),alt:''}):null,h('strong',p.name),h('b','× '+p.qty));
});
function choose(t,user){
  const ways=h('div.ways'),where=h('div.fields'),problem=h('p.error',{role:'alert'});
  const zone=h('select',t.zones.map(z=>h('option',{value:z.id},z.name+(z.eta?' · '+z.eta:''))));
  const address=h('textarea',{required:true,minLength:5,maxLength:300,placeholder:'Street, house number and landmark',
    value:t.preview?'12 Sample Street':'',readOnly:t.preview,autocomplete:t.preview?'off':'street-address'});
  const phone=h('input',{type:'tel',required:true,autocomplete:t.preview?'off':'tel',
    value:t.preview?'020 000 0000':user?.phone||'',readOnly:t.preview});
  const accept=h('button.primary',{type:'submit'},t.preview?'Accept test meal':'Accept meal');
  let fulfilment;
  function select(value){
    fulfilment=value;
    for(const b of ways.children)b.setAttribute('aria-pressed',String(b.value===value));
    clear(where,...(value==='pickup'?[text('Collect at '+(t.pickup.address||'Waakye Wura'))]:
      [label('Delivery area',zone),label(t.preview?'Sample address':'Address',address)]));
  }
  for(const [key,name,available] of [['pickup','Pickup',t.pickup?.enabled],['delivery','Delivery',t.zones.length]]){
    if(available)ways.append(h('button',{type:'button',value:key,onclick:()=>select(key)},name));
  }
  if(!ways.children.length)throw Error('The kitchen has no pickup or delivery options right now.');
  select(ways.firstChild.value);
  clear(root,banner(t),h('h1','Dinner’s on your friend'),...items(t),text(mealNotice),
    h('form',{async onsubmit(e){
      e.preventDefault();accept.disabled=true;
      try{
        if(!user&&t.preview&&!(await api('/auth/me')).user)await api('/auth/guest',{method:'POST'});
        await post('accept',{fulfilment,contactPhone:phone.value,...(fulfilment==='delivery'?{address:address.value,zoneId:Number(zone.value)}:{})});
        await open();
      }catch(err){problem.textContent=err.message;accept.disabled=false;}
    }},ways,where,label(t.preview?'Sample phone':'Contact phone',phone),
    text('Your friend sees the collection method and fee. Your phone and address stay private from them.'),
    problem,accept));
}
open();
