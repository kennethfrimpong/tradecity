import * as THREE from 'three';
import { init } from './ohmygame/client.js';
import { createMultiplayerClient,Smoother } from './ohmygame/multiplayer.js';
import { actor, playerAvatar } from './visit-people.js';

const looks = {visitor:'Green tee',customer:'Tailored suit',reader:'Bob haircut',browser:'Casual jacket',neighbor:'Afro hairstyle'};

function nameTag(name) {
  const sheet=document.createElement('canvas');sheet.width=288;sheet.height=58;
  const ctx=sheet.getContext('2d');
  ctx.fillStyle='#204a3f';ctx.fillRect(0,0,288,58);ctx.fillStyle='#fff3cf';ctx.font='600 25px system-ui';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,144,29,268);
  const map=new THREE.CanvasTexture(sheet);map.colorSpace=THREE.SRGBColorSpace;
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,depthWrite:false}));
  sprite.scale.set(1.12,.23,1);sprite.position.y=2.01;return sprite;
}
export function setupStreetRoom({scene,world,dialog,button,player}) {
  dialog.innerHTML=`<header class="atlas-head"><div><small>MANGO JUNCTION · TRADECITY</small><h1>Shared street</h1></div><button class="district-close" aria-label="Close people panel">×</button></header>
   <p data-status role="status">Connecting to player services…</p>
   <div data-join-form><label>Display name <input data-name maxlength="20" placeholder="Street visitor"></label>
   <fieldset class="street-looks"><legend>Character</legend>
   ${Object.entries(looks).map(([id,label])=>`<label><input type="radio" name="street-look" value="${id}" ${id==='visitor'?'checked':''}><span>${label}</span></label>`).join('')}</fieldset>
   <label>Friend’s room code <input data-code maxlength="16" placeholder="Optional"></label>
   <button class="district-primary" data-join disabled>Join street</button></div>
   <div data-in-room hidden><label>Invite link <input data-link readonly></label><p data-room></p><button data-leave class="ticket-link">Leave shared street</button></div>
   <button data-retry hidden class="ticket-link">Retry connection</button>
   ${import.meta.env.DEV?'<section class="phone-share"><button data-phone class="district-primary">Play on my phone</button><p data-phone-state role="status"></p><div data-phone-link hidden><img alt="Scan to open the game on your phone"><input readonly aria-label="Phone preview address"><button class="ticket-link" data-unshare>Stop Wi-Fi preview</button></div></section>':''}
   <a class="street-credits" href="./credits.txt" target="_blank" rel="noopener">Game and asset credits</a>`;
  const el=key=>dialog.querySelector(key);
  const invite=new URL(location.href).searchParams.get('room');
  if(invite)el('[data-code]').value=invite;
  const others=new Map();
  let myLook='visitor';
  async function wear(id) {
    if(id===myLook)return;
    const previous=world.player;
    const next=await playerAvatar(scene,id);
    next.group.position.copy(previous.group.position);
    next.group.quaternion.copy(previous.group.quaternion);
    next.group.visible=previous.group.visible;
    world.player=next;
    previous.dispose();
    myLook=id;
  }
  let client,smoother,localId,roomCode,status='idle',busy=false,error='',phase,players=[],maxPlayers;
  function redraw(){
    const joined=status==='connected';
    el('[data-status]').textContent=error || (joined?(players.filter(p=>p.connected).length>1?'You’re on the same block.':'You’re the first player on this block.'):
      status==='connecting'?'Joining the street…':status==='reconnecting'?'Reconnecting to your street…':status==='closed'?'You left the shared street.':'Meet other players in Osu Arcade.');
    el('[data-join-form]').hidden=joined||status==='reconnecting';el('[data-in-room]').hidden=!joined;
    el('[data-join]').disabled=busy||!client;el('[data-retry]').hidden=!!client||!error;
    button.textContent=joined?'People · '+players.filter(p=>p.connected).length:'People';
    if(joined && roomCode){
      const url=new URL(location.href);url.search='';url.hash='';url.searchParams.set('room',roomCode);
      el('[data-link]').value=url.href;
      el('[data-room]').textContent='Room '+roomCode+' · '+players.filter(p=>p.connected).length+' / '+maxPlayers+' players';
    }
  }
  function remove(id){
    const entry=others.get(id);if(!entry)return;
    if(entry.tag){entry.tag.material.map.dispose();entry.tag.material.dispose();}
    entry.avatar?.dispose();others.delete(id);
  }
  function clear(){for(const id of others.keys())remove(id);players=[];}
  function add(p,look){
    const entry={look};others.set(p.playerId,entry);
    actor(scene,look).then(avatar=>{
      if(others.get(p.playerId)!==entry){avatar.dispose();return;}
      entry.avatar=avatar;entry.tag=nameTag(p.displayName||'Visitor');avatar.group.add(entry.tag);avatar.group.visible=false;
    }).catch(e=>{error=e.message;redraw();});
  }
  function snapshot({state}){
    const changed=phase!==state.phase||players.length!==state.players.length||players.some((p,i)=>p.connected!==state.players[i]?.connected||p.playerId!==state.players[i]?.playerId);
    players=state.players;phase=state.phase;
    const remote=players.filter(p=>p.connected && p.playerId!==localId);
    const ids=remote.map(p=>p.playerId);
    smoother.retain(ids);
    for(const id of others.keys())if(!ids.includes(id))remove(id);
    for(const p of remote){
      const data=state.game?.players?.[p.playerId];
      if(!data || !['x','y','z','angle','speed'].every(k=>Number.isFinite(data[k])))continue;
      if(data.x< -17||data.x>34||data.z< -9||data.z>41||Math.abs(data.y)>3)continue;
      const look=Object.hasOwn(looks,data.look)?data.look:'visitor';
      if(others.has(p.playerId) && others.get(p.playerId).look!==look)remove(p.playerId);
      if(!others.has(p.playerId))add(p,look);
      smoother.push(p.playerId,{x:data.x,y:data.y,z:data.z,angle:data.angle,speed:Math.min(4,Math.max(0,data.speed))});
    }
    if(changed)redraw();
  }
  async function connect(){
    error='';busy=true;redraw();
    try{
      const game=await init({allowLocalhost:import.meta.env.DEV});
      maxPlayers=game.multiplayer?.maxClients;
      client=createMultiplayerClient(game,{
        onReady(id,code){localId=id;roomCode=code;redraw();},
        onStatus(value){status=value;if(['closed','error','idle'].includes(value))clear();redraw();},
        onError(e){error=e.message;redraw();},onSnapshot:snapshot,
      });
      smoother=new Smoother({intervalMs:client.tickMs,snapDistance:3,angles:['angle']});
      if(!invite)await client.reconnect();
    }catch(e){error=e.message;}
    finally{busy=false;redraw();}
  }
  el('[data-retry]').onclick=connect;
  el('[data-join]').onclick=async()=>{
    const displayName=el('[data-name]').value.trim()||'Street visitor',code=el('[data-code]').value.trim();
    if(code && !/^[0-9a-f]{16}$/i.test(code)){error='Enter the 16-character room code from your friend.';redraw();return;}
    busy=true;error='';redraw();
    try{await wear(el('[name="street-look"]:checked').value);if(code)await client.joinRoom({roomCode:code,displayName});else await client.quickPlay({displayName});}
    catch(e){error=e.message;}finally{busy=false;redraw();}
  };
  el('[data-leave]').onclick=async()=>{try{await client.leave();clear();roomCode=undefined;phase=undefined;error='';}catch(e){error=e.message;}redraw();};
  el('[data-link]').onclick=e=>e.target.select();el('.district-close').onclick=()=>dialog.close();
  if(import.meta.env.DEV){
    const share=el('[data-phone]'),details=el('[data-phone-link]'),message=el('[data-phone-state]');
    async function request(action){
      share.disabled=true;el('[data-unshare]').disabled=true;
      if(action==='start')message.textContent='Preparing the phone build…';
      try{
        const res=await fetch('/__street-phone/'+action,{method:'POST',headers:{'X-Street-Preview':'1'}});
        const data=await res.json();if(!res.ok)throw new Error(data.error||'Phone preview unavailable.');
        details.hidden=!data.url;share.hidden=!!data.url;
        message.textContent=data.url?'On the same Wi-Fi, scan the code or open this address. This preview supports solo play.':'';
        if(data.url){details.querySelector('img').src=data.qr;details.querySelector('input').value=data.url;}
      }catch(e){message.textContent=e.message;}finally{share.disabled=false;el('[data-unshare]').disabled=false;}
    }
    share.onclick=()=>request('start');el('[data-unshare]').onclick=()=>request('stop');
    dialog.addEventListener('toggle',()=>{if(dialog.open)request('status');});
  }
  if(new URLSearchParams(location.search).has('phonePreview')&&!import.meta.env.DEV){
    el('[data-status]').textContent='Wi-Fi preview · Solo play with local characters.';
    el('[data-join-form]').hidden=true;
  }else void connect();
  window.addEventListener('pagehide',()=>client?.dispose(),{once:true});
  const round=n=>Math.round(n*100)/100;
  return { tick(dt,speed){
    if(status!=='connected')return;
    if(phase==='playing')client.setState({look:myLook,x:round(player.x),y:round(player.y),z:round(player.z),angle:round(-player.facing),speed:round(speed)});
    for(const [id,entry] of others){
      const p=smoother.get(id);
      if(!p||!entry.avatar)continue;
      entry.avatar.group.visible=true;entry.avatar.group.position.set(p.x,p.y,p.z);entry.avatar.group.rotation.y=p.angle;entry.avatar.animate(dt,p.speed);
    }
  }, info:()=>({status,room:status==='connected'?roomCode:null,look:myLook,remoteLooks:[...others.values()].map(v=>v.look),phase,count:players.filter(p=>p.connected).length,others:[...others.values()].filter(e=>e.avatar?.group.visible).map(e=>e.avatar.group.position.toArray().map(round))})};
}
