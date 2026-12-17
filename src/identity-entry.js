import {representationField} from './rank-country.js';
import * as T from 'three';
import { api, h, signInCard } from './business/kit.js';
import { accountLook, playerAccount } from './player-accounts.js';
import { characterPortrait } from './character-portraits.js';
import { watchControllerMenu } from './controller-setup.js';
import { createDressedPlayer, defaultExtras, playerLooks } from './player-looks.js';
import { guestPlayerProfile, savePlayerProfile } from './player-profile.js';
import './identity-entry.css';

const guestUntil='tradecity.guestUntil';
export function recentlyChoseGuest(){
  try{return Number(sessionStorage.getItem(guestUntil))>Date.now();}catch{return false;}
}
// A small independent scene, torn down before the world renderer starts.
function portrait(canvas,look){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let renderer,actor,timer,disposed=false,time=0,react=0;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.01,6);
  camera.position.set(0,1.5,-1.72);
  camera.lookAt(0,1.48,0);
  const key=new T.DirectionalLight(0xffeddb,2.6);
  key.position.set(2,3,-4);
  scene.add(key,new T.HemisphereLight(0xfffaff,0xab95b0,2.1));
  function tick(){
    if(disposed||!actor)return;
    if(!document.hidden){
      const dt=1/24;
      time+=dt;
      const pulse=react>0?Math.sin(Math.PI*react):0;
      react=Math.max(0,react-dt);
      actor.group.rotation.y=.14*Math.sin(time*1.6);
      actor.animate(dt,0,.12*Math.sin(time),0,0,false,0);
      const head=actor.body.getObjectByName('Head'),jaw=actor.body.getObjectByName('Jaw');
      const tilt=pulse*.29,grin=pulse*(.19+.09*Math.sin(time*22));
      if(head)head.rotation.z+=tilt;
      if(jaw)jaw.rotation.x+=grin;
      renderer.render(scene,camera);
      if(head)head.rotation.z-=tilt;
      if(jaw)jaw.rotation.x-=grin;
      canvas.hidden=false;
    }
    if(!reduced.matches)timer=setTimeout(tick,1000/24);
  }
  createDressedPlayer(scene,look).then(next=>{
    if(disposed)return next.dispose();
    actor=next;
    const eye=1.48*(actor.body.userData.stature??1);
    camera.position.y=eye+.02;camera.lookAt(0,eye,0);
    renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
    renderer.setSize(206,206,false);
    tick();
  }).catch(()=>{canvas.hidden=true;});
  return {
    react(){if(!reduced.matches)react=1;},
    dispose(){disposed=true;clearTimeout(timer);actor?.dispose();renderer?.dispose();renderer?.forceContextLoss();}
  };
}

export function showArrival(dialog,enter,{returning,account,voice=false}={}){
  let guest={...(returning??guestPlayerProfile())};
  if(!returning)guest.extras=defaultExtras(guest.look);
  const representation=representationField(account?.profile);
  let current=account?.profile,chosen='',stage='name',finished=false,preview,delay,pending,epoch=0;
  // Keep the saved avatar in focus. Let the strip reach the full wardrobe.
  const looks=[13,25,14,26,4,...playerLooks.map((_,i)=>i).filter(i=>![13,25,14,26,4].includes(i))];
  const content=h('div.identity-content'),row=h('div.identity-looks');
  const action=(text,fn,style='identity-link')=>h('button.'+style,{type:'button',onclick:fn},text);
  const clearCheck=()=>{clearTimeout(delay);pending?.abort();epoch++;};
  function drawLooks(){
    preview?.dispose();
    const mid=looks.indexOf(guest.look);
    row.replaceChildren(...[-2,-1,0,1,2].map(offset=>{
      const id=looks[(mid+offset+looks.length)%looks.length],active=offset===0;
      const button=action('',()=>{
        if(active){preview.react();return;}
        guest={...guest,look:id,extras:defaultExtras(id)};
        drawLooks();
        row.children[2].focus({preventScroll:true});
      },'identity-character');
      button.setAttribute('aria-label',playerLooks[id][1]+(active?' · React':''));
      button.setAttribute('aria-pressed',String(active));
      button.append(h('img',{alt:'',src:characterPortrait(id)}));
      if(active){
        const canvas=h('canvas',{hidden:true,'aria-hidden':'true'});
        button.append(canvas);preview=portrait(canvas,id);
      }
      return button;
    }));
  }
  function finish(player){
    if(finished)return;
    finished=true;clearCheck();preview.dispose();stop();
    dialog.removeEventListener('cancel',cancel);
    dialog.close();savePlayerProfile(player);
    enter(player,voice);
  }
  function explore(){
    try{sessionStorage.setItem(guestUntil,String(Date.now()+4*3600_000));}catch{}
    finish(guest);
  }
  function cancel(e){
    e?.preventDefault();
    if(stage==='claim')return;
    if(stage!=='name'){choose();return;}
    explore();
  }
  function authenticate(login){
    clearCheck();stage='email';
    const root=h('div');
    content.replaceChildren(root,action('Back',()=>choose()));
    signInCard(root,{emailOnly:true,compact:true,title:login?'Welcome back':'Save @'+chosen,
      intro:'We’ll email you a one-time code.',onSignedIn:async()=>{
        if(finished||stage!=='email')return;
        try{
          const snapshot=await playerAccount();
          if(finished||stage!=='email')return;
          current=snapshot.profile;
          if(!current)throw Error('Please sign in again.');
          if(current.name&&(login||current.handle)){finish(accountLook(current,guest.look));return;}
          if(current.handle){existing();return;}
          if(login||stage!=='email'){choose();return;}
          await claim();
        }catch(error){if(!finished)choose(error.message);}
      }});
    root.querySelector('h3').id='player-setup-title';
  }
  function existing(){
    // Preserve handles created in Friends before players had a nameplate.
    content.replaceChildren(h('h1',{id:'player-setup-title'},'Welcome back, @'+current.handle),
      action('Continue',async()=>{
        try{
          const name=current.handle.slice(0,16);
          const result=await api('/player/profile',{method:'PUT',body:{name,plate:'regular'}});
          finish(accountLook(result.profile,guest.look));
        }catch(error){choose(error.message);}
      },'district-primary'),action('Play as a guest',explore));
  }
  async function claim(){
    clearCheck();stage='claim';
    content.replaceChildren(h('p',{role:'status'},'Saving your username…'));
    try{
      const result=await api('/player/claim',{method:'PUT',body:{handle:chosen,look:guest.look,extras:guest.extras,flag:representation.value()},signal:AbortSignal.timeout(8000)});
      finish(accountLook(result.profile,guest.look));
    }catch(error){if(!finished)choose(error.message);}
  }
  function choose(message=''){
    clearCheck();stage='name';
    const status=h('div.identity-status',{role:'status'});
    const input=h('input',{id:'entry-handle',value:chosen,required:true,minLength:current?1:4,maxLength:16,placeholder:'yourname',autocapitalize:'none',autocomplete:'username',spellcheck:false});
    const submit=h('button.district-primary',{type:'submit'},'Claim my username');
    const note=(text,bad=false)=>{status.textContent=text;status.dataset.bad=String(bad);};
    function check(){
      clearCheck();
      chosen=input.value.trim().toLowerCase();
      const valid=/^[a-z0-9_]{1,16}$/.test(chosen)&&!!(current||chosen.length>=4);
      submit.disabled=!valid;
      note('4–16 letters, numbers or underscores',!!chosen&&!valid);
      if(!valid)return;
      const id=epoch;
      delay=setTimeout(async()=>{
        pending=new AbortController();
        try{
          const {available}=await api('/player/availability',{method:'POST',body:{handle:chosen},signal:pending.signal});
          if(epoch!==id)return;
          submit.disabled=!available;
          note(available?'@'+chosen+' is available':'That name is unavailable. Try another.',!available);
        }catch{if(epoch===id)note('We’ll check when you claim it.');}
      },350);
    }
    input.oninput=check;
    const form=h('form',{onsubmit:e=>{
      e.preventDefault();
      if(!submit.disabled)(current?claim():authenticate(false));
    }},h('label',{htmlFor:input.id},'Username'),h('div.identity-field','@',input),status,representation.element,submit);
    const canClaim=account?.available||current;
    content.replaceChildren(h('h1',{id:'player-setup-title',tabIndex:-1},returning?'Welcome back, '+guest.name:'Pick your username'),
      h('p',!canClaim?'Sign-in is unavailable. You can still play.':returning?'Keep your look and give friends a name to find.':'Keep your name and let friends find you on any device.'),
      ...(canClaim?[form]:[]),
      h('div.identity-actions',canClaim&&!current?action('I have an account',()=>authenticate(true)):null,
        action(returning?'Continue as guest':'Play as a guest',explore,canClaim?'identity-link':'district-primary')));
    check();if(message)note(message,true);
    dialog.scrollTop=0;
  }
  dialog.className='district-dialog player-panel identity-entry';
  dialog.setAttribute('aria-labelledby','player-setup-title');
  dialog.replaceChildren(row,content);
  drawLooks();
  if(current?.handle)existing();else choose();
  dialog.addEventListener('cancel',cancel);
  if(!dialog.open)dialog.showModal();
  const stop=watchControllerMenu(dialog,()=>cancel());
}
