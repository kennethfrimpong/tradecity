import {representationField} from './rank-country.js';
import { savedPlayerProfile } from './player-profile.js';
import { api, h, signInCard } from './business/kit.js';
import { nameplates } from './nameplate-styles.js';
import './player-accounts.css';

export async function playerAccount() {
  return api('/player/profile',{signal:AbortSignal.timeout(2000)});
}

export function accountLook(profile,look) {
  const saved=savedPlayerProfile();
  look=profile.look??look;
  return {name:profile.name,look,extras:profile.extras??(saved?.look===look?saved.extras:undefined),plate:profile.plate,token:profile.token};
}

export function showPlayerAccount(dialog,{look,finish,back,account}) {
  const body=h('div.player-account-body');
  const dismiss=back??(()=>dialog.close());
  dialog.className='district-dialog player-panel account-panel';
  dialog.setAttribute('aria-labelledby','player-setup-title');
  dialog.replaceChildren(h('header.player-panel-header',h('h1',{id:'player-setup-title',tabIndex:-1},'TradeCity account'),
    h('button.player-secondary',{type:'button',onclick:dismiss},back?'Back':'Close')),body);
  if(!dialog.open)dialog.showModal();
  dialog.querySelector('h1').focus({preventScroll:true});
  const visible=()=>dialog.open&&dialog.contains(body);

  function options(profile,readOnly=false){
    const status=h('p.setup-error',{role:'status'});
    const name=h('input',{value:profile?.name??'',placeholder:'Your display name',required:true,minLength:profile?.handle?.length===1?1:2,maxLength:16,autocomplete:'nickname'});
    let plate=profile?.plate??'regular';
    const previews=Object.entries(nameplates).filter(([key])=>key!=='guest').map(([key,design])=>{
      const locked=key!=='regular'&&!profile?.premium;
      return h('button.player-plate-choice',{type:'button',disabled:readOnly||locked,'aria-pressed':String(key===plate),dataset:{plate:key},
        onclick(event){plate=key;for(const el of body.querySelectorAll('.player-plate-choice'))el.setAttribute('aria-pressed',String(el===event.currentTarget));}},
      h('span.player-plate-sample',{style:`--plate-fill:${design.shine?`linear-gradient(135deg,${design.fill},${design.shine})`:design.fill};--plate-edge:${design.edge};--plate-ink:${design.ink}`},profile?.name??'Ama'),
      h('small',design.label+(locked?' · Premium':'')));
    });
    const ready=profile?.nextNameChangeAt && new Date(profile.nextNameChangeAt)>new Date();
    const note=profile?.premium?'You can change your display name anytime.':ready
      ? 'Next free name change on '+new Date(profile.nextNameChangeAt).toLocaleDateString()+'.'
      : 'Free accounts can change their display name once every 30 days.';
    const representation=representationField(profile);
    const submit=h('button.district-primary',{type:'submit'},'Save profile');
    if(readOnly){
      body.replaceChildren(h('p','Account sign-in is coming soon.'),h('div.player-plate-options',previews));
      return;
    }
    body.replaceChildren(h('form.player-account-form',{async onsubmit(event){
      event.preventDefault();submit.disabled=true;status.textContent='';
      try {
        const result=await api('/player/profile',{method:'PUT',body:{name:name.value,plate,flag:representation.value()}});
        if(visible())finish(accountLook(result.profile,look));
      } catch(error){if(visible())status.textContent=error.message;}
      finally{submit.disabled=false;}
    }},h('label.wardrobe-field','Display name',name),h('p',note),representation.element,h('div.player-plate-options',previews),
      profile?.premium?null:h('p','Premium nameplates are coming soon.'),status,submit));
  }

  async function load(pending){
    try {
      const current=await (pending??playerAccount());
      if(!visible())return;
      if(current.profile)options(current.profile);
      else if(current.available)signInCard(body,{emailOnly:true,title:'Create an account or sign in',intro:'Save your display name and nameplate across devices.',onSignedIn:()=>load()});
      else options(null,true);
    }catch{if(visible())body.replaceChildren(h('p','Account sign-in is temporarily unavailable.'));
    }
  }
  void load(account);
}
