import {paymentCheck} from './payment-check.js';
import {uiIcon} from './ui-icons.js';
import './friends.css';
import './city-offers.css';
import { api, h, signInCard } from './business/kit.js';
import { cities } from './cities.js';

export const meetingSpots = {
  'mall-crossing':'arcade',
  'games-terrace':'games-terrace',
  'maze-gate':'accra-park',
  'garden-pavilion':'garden',
  'palm-court':'palm-court',
};
export function cityInviteLink(code,custom=false) {
  const url=new URL('.',location.href);
  url.search=new URLSearchParams({city:'tradecity',enter:'1',online:'1'});
  url.hash=new URLSearchParams({[custom?'studioRoom':'privateCity']:code});
  return url.href;
}

const titleFor=kind=>kind==='clubhouse'?'Clubhouse':'Private City';
const button=(label,onclick)=>h('button.player-secondary',{type:'button',onclick},label);
const arrivals=cities[0].arrivals;
const option=(value,label,selected)=>h('option',{value,selected},label);
export const privateCityFee='$3.99';
const privateCityPrice=privateCityFee+' per event';


export function showCityHosting(dialog, reference) {
  let paystack=false,clubhousePrice='$9.99 per month';
  const status=h('p.friends-status',{role:'status'});
  const main=h('div.friends-content');
  const close=button('Close',()=>dialog.close());
  close.setAttribute('aria-label','Close pricing');
  close.replaceChildren(uiIcon('close'));
  dialog.replaceChildren(h('header.player-panel-header',h('h2',{id:'hosting-title'},'Pricing & upgrades'),close),status,main);
  dialog.setAttribute('aria-labelledby','hosting-title');
  dialog.classList.add('friends-dialog');
  if (!dialog.open) dialog.showModal();
  const current=()=>dialog.open&&dialog.contains(main);

  let revision=0;
  const verification=paymentCheck(current,()=>load(true));
  dialog.addEventListener('close',()=>verification.stop(),{once:true});
  function showPlans(access) {
    status.textContent='';
    const card=(name,price,period,details,kind)=>h('section.plan-choice',{dataset:{plan:kind}},
      h('h3',uiIcon(kind==='event'?'clock':'link'),name),
      h('div.plan-price',h('strong',price),h('span',period)),h('p',details));
    main.replaceChildren(
      h('div.host-panorama',h('h3','Host your own city'),h('span',uiIcon('friends'),'Invite up to 24 players')),
      h('div.host-plans',
        card('Private City',privateCityFee,'one time','Host one event. Your 24 hours start when you open the room.','event'),
        card('Clubhouse','$9.99',paystack?'for 30 days':'per month','Keep your invite link and settings.'+(paystack?' Renew manually.':''),'club')),
      h('div.host-more',
        h('div.host-extra',h('strong','Public city'),h('span','Free to join')),
        h('div.host-extra',h('strong','Business events'),h('span','Custom pricing'))),
      access?.enabled?h('button.district-primary',{type:'button',onclick:load},'Choose a plan or manage rooms'):
        h('p.host-status',{role:'status'},!access?'Checking availability…':access.failed?'Checkout is temporarily unavailable.':'Private rooms are coming soon.'));
  }

  async function quoteHosting(kind) {
    const back=button('Back',()=>load());
    main.replaceChildren(h('h3',titleFor(kind)),h('p','Getting your price in Ghana cedis…'),back);
    const visible=()=>current()&&main.contains(back);
    const retry=()=>quoteHosting(kind);
    try {
      const q=await api('/cities/quote',{method:'POST',body:{product:kind}});
      if(!visible())return;
      const amount='GHS '+(q.ghs/100).toFixed(2);
      const submit=h('button.district-primary',{type:'submit'},'Pay with Paystack · '+amount);
      main.replaceChildren(h('h3',titleFor(kind)),h('strong',amount+' · USD '+(q.usd/100).toFixed(2)),
        h('p',kind==='clubhouse'?'30 days of access. Renew manually.':'One event, open for 24 hours from activation.'),
        h('p','1 USD = '+q.rate+' GHS. Start checkout by '+new Date(q.expires).toLocaleTimeString()+'.'),
        h('a',{href:'https://www.exchangerate-api.com/',target:'_blank',rel:'noopener noreferrer'},'Exchange rates by ExchangeRate-API'),
        h('form.friends-form',{async onsubmit(event){
          event.preventDefault();
          if(submit.disabled)return;
          if(Date.now()>=Date.parse(q.expires)){status.textContent='Quote expired. Review the new total.';retry();return;}
          submit.disabled=back.disabled=true;
          try {
            const result=await api('/cities/paystack',{method:'POST',body:{id:q.id,adult:true}});
            if(visible())location.assign(result.url);
          } catch(error){
            if(!visible())return;
            status.textContent=error.message;back.disabled=false;
            submit.replaceWith(button('Refresh price',retry));
          }
        }},h('label',h('input',{type:'checkbox',required:true}),' I’m 18 or older'),submit,back));
    } catch(error){
      if(visible())main.replaceChildren(h('p',error.message),button('Try again',retry),back);
    }
  }

  function checkout(kind) {
    if(paystack)return quoteHosting(kind);
    const country=h('input',{required:true,minLength:2,maxLength:2,pattern:'[A-Za-z]{2}',autocapitalize:'characters',placeholder:'GH',
      value:new Intl.Locale(navigator.language).region ?? ''});
    const adult=h('input',{type:'checkbox',required:true});
    const submit=h('button.district-primary',{type:'submit'},'Continue to payment');
    main.replaceChildren(h('h3',titleFor(kind)),
      h('form.friends-form',{async onsubmit(event){
        event.preventDefault();submit.disabled=true;status.textContent='Opening Xsolla…';
        try {
          const result=await api('/xsolla/checkout',{method:'POST',body:{product:kind,country:country.value,adult:adult.checked}});
          if (current()) location.assign(result.url);
        } catch(error){status.textContent=error.message;submit.disabled=false;}
      }},h('label','Billing country code',country),
      h('label.friends-checkbox',adult,'I am 18 or older'),submit,button('Back',()=>load())));
  }

  function setup(kind,pass,previous) {
    const currentSettings=previous?.settings;
    const hour=h('select',[ [8,'Morning'],[14,'Afternoon'],[18,'Sunset'],[21.5,'Night'] ].map(([value,label])=>
      option(value,label,value===(currentSettings?.hour ?? 14))));
    const meetingSpot=h('select',Object.entries(meetingSpots).map(([value,id])=>
      option(value,arrivals.find(spot=>spot.id===id)?.name ?? value,value===(currentSettings?.meetingSpot ?? 'mall-crossing'))));
    const submit=h('button.district-primary',{type:'submit'},previous?'Save and open':`Open ${titleFor(kind)}`);
    main.replaceChildren(h('h3',titleFor(kind)),h('form.friends-form',{async onsubmit(event){
      event.preventDefault();submit.disabled=true;
      try {
        const city=await api('/cities',{method:'POST',body:{kind,pass,settings:{hour:Number(hour.value),meetingSpot:meetingSpot.value}}});
        if (current()) location.assign(cityInviteLink(city.code));
      } catch(error){status.textContent=error.message;submit.disabled=false;}
    }},h('label','Time of day',hour),h('label','Meeting spot',meetingSpot),submit,button('Back',()=>load())));
  }

  function render(state) {
    const privateRooms=state.cities.filter(city=>city.kind==='private-city');
    const club=state.cities.find(city=>city.kind==='clubhouse');
    const cityRow=city=>h('li',h('span.friends-person',h('strong',titleFor(city.kind)),
      city.expiresAt ? h('small',`Until ${new Date(city.expiresAt).toLocaleString()}`) : null),
      h('div.friends-actions',h('a.player-secondary',{href:cityInviteLink(city.code)},'Join'),
        button('Copy invite',async event=>{
          const control=event.currentTarget;
          try {await navigator.clipboard.writeText(cityInviteLink(city.code));control.textContent='Copied';}
          catch {status.textContent=cityInviteLink(city.code);}
        }),button(city.kind==='clubhouse'?'Close room':'End event',async()=>{
          if (!window.confirm(`Close this ${titleFor(city.kind)} for all players?`)) return;
          try {await api('/cities/'+city.id+'/end',{method:'POST'});await load();}
          catch(error){status.textContent=error.message;}
        })));
    main.replaceChildren(
      h('section',h('h3','Private City'),h('p',`${privateCityPrice} · 24 hours from opening · up to 24 players`),
        state.passes.length ? button(`Open with a pass (${state.passes.length})`,()=>setup('private-city',state.passes[0].id)) : null,
        button('Buy a pass',()=>checkout('private-city')),
        privateRooms.length ? h('ul.friends-list',privateRooms.map(cityRow)) : null),
      h('section',h('h3','Clubhouse'),h('p',`${clubhousePrice} · reusable invite link · up to 24 players`),
        state.clubhouse.active ? h('div',button(club?'Edit setup':'Set up your Clubhouse',()=>setup('clubhouse',undefined,club)),
          (paystack||state.clubhouse.canceled) ? h('p',`Access until ${new Date(state.clubhouse.through).toLocaleDateString()}`) : null,
          club&&!club.endedAt ? h('ul.friends-list',cityRow(club)) : null) : button('Get Clubhouse',()=>checkout('clubhouse'))));
  }

  async function load(background=false) {
    if (!current()) return;
    const request=++revision;
    verification.stop();
    if(background!==true)status.textContent='Checking your rooms…';
    if(reference)main.replaceChildren();
    const retry=()=>button('Check payment again',()=>load());
    try {
      const state=await api('/cities/me'+(reference?'?checkout='+encodeURIComponent(reference):''),{signal:AbortSignal.timeout(12000)});
      if (!current()||request!==revision) return;
      if(state.sandbox){showPlans({enabled:false});return;}
      if(state.checkout==='pending'){
        const checking=verification.next();
        status.textContent=checking?'Waiting for payment confirmation…':'Your payment is still pending.';
        main.replaceChildren(h('p','If you’ve already paid, please don’t pay again. You can close this window and check your rooms later.'),retry());
        return;
      }
      status.textContent=({
        paid:'Payment confirmed.',refunded:'This payment was refunded.',failed:'Payment failed. No room was added.',
        abandoned:'Checkout was cancelled.',reversed:'This payment was reversed.',
        unknown:'We couldn’t find this checkout on your account. Check that you signed in with the email you used to pay.'
      })[state.checkout]??'';
      reference=undefined;
      render(state);
    } catch(error) {
      if (!current()||request!==revision) return;
      status.textContent=error.status===401?'':error.message;
      if (error.status===401) signInCard(main,{title:'Sign in to host',intro:'Use your TradeCity email to buy a pass or manage your room.',onSignedIn:load});
      else if(reference)main.replaceChildren(h('p','We couldn’t confirm your payment. Check its status before paying again.'),retry());
      else main.replaceChildren(button('Try again',()=>load()));
    }
  }
  api('/cities/status').then(access=>{
    if (!current()) return;
    const enabled=Boolean(access.enabled && access.sandbox===false);
    paystack=access.provider==='paystack';
    if(paystack)clubhousePrice='$9.99 for 30 days · Renew manually';
    showPlans({...access,enabled});
    if (enabled && reference !== undefined) void load();
  }).catch(()=>{
    if (current()) showPlans({enabled:false,failed:true});
  });
}
