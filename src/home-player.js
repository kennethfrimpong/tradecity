import { characterPortrait } from './character-portraits.js';
import { iconButton, uiIcon } from './ui-icons.js';
import { setSoundLevel } from './sound-levels.js';
import { api, h } from './business/kit.js';
import { clearPlayerProfile, playerOutfit, savedPlayerProfile } from './player-profile.js';
import { readVoicePreferences, saveVoicePreferences } from './voice-preferences.js';
import { accountLook,playerAccount,showPlayerAccount } from './player-accounts.js';
import './player-setup.css';

const button = (label, onclick, attributes = {}) => h('button', { type: 'button', onclick, ...attributes }, label);
function playerIcon(symbol) {
  const paths={
    wardrobe:'m8 4 4 2 4-2 5 4-3 4-2-1v9H8v-9l-2 1-3-4 5-4Z',
    chevron:'m9 6 6 6-6 6',
  };
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'path');
  for(const [key,value] of Object.entries({d:paths[symbol],fill:'none',stroke:'currentColor','stroke-width':1.65,'stroke-linecap':'round','stroke-linejoin':'round'}))path.setAttribute(key,value);
  svg.append(path);
  return svg;
}

export function mountHomePlayer(dock, dialog, enterWithVoice, signed=null) {
  const local=savedPlayerProfile();
  const profile=signed?accountLook(signed,local?.look??0):local;
  const image = characterPortrait(profile?.look) ?? characterPortrait(0);
  const wardrobe = async () => {
    const { showWardrobe } = await import('./player-setup.js');
    const url=new URL(location.href);
    let collection;
    if(url.searchParams.has('wardrobe')||url.searchParams.has('boutique')){
      collection={item:url.searchParams.get('item'),receipt:url.searchParams.get('receipt')};
      for(const key of ['city','wardrobe','boutique','receipt','item','reference','trxref'])url.searchParams.delete(key);
      history.replaceState(history.state,'',url);
    }
    showWardrobe(dialog,{collection,profile:profile??{name:'',look:0},finish:refresh,back:()=>dialog.close()});
  };
  const action=(icon,label,run,attributes)=>button([icon==='wardrobe'?playerIcon(icon):uiIcon(icon),h('span',label)],run,{'aria-haspopup':'dialog',...attributes});
  const portrait=h('div.home-portrait',{'aria-hidden':'true'},image?h('img',{src:image,alt:'',decoding:'async'}):null);
  const identity=h('div.home-profile-copy',
    h('small.home-profile-greeting',profile?'Welcome back':'Playing as'),
    h('strong',profile?.name??'Guest'),
    profile?h('small.home-outfit',playerOutfit(profile)):null);
  const actions=h('div.home-profile-actions',
    action('wardrobe','Wardrobe',wardrobe),
    action('waves','Voice',showVoice));
  dock.replaceChildren(h('button.home-profile-identity', {
    type:'button', onclick:showProfile, 'aria-haspopup':'dialog', 'aria-label':'Profile options',
  },portrait,identity,playerIcon('chevron')),actions);

  const identityButton=dock.firstElementChild;
  if(!signed)playerAccount().then(({profile})=>{
    if(profile?.name&&dock.firstElementChild===identityButton&&!dialog.open)
      mountHomePlayer(dock,dialog,enterWithVoice,profile);
  }).catch(()=>{});

  function showProfile() {
    const playerImage=image?h('img',{src:image,alt:'',decoding:'async'}):null;
    open('Player profile',
      h('div.home-profile-sheet-identity',h('div.home-portrait',{'aria-hidden':'true'},playerImage),
        h('div.home-profile-copy',h('small.home-profile-greeting',profile?'Welcome back':'Playing as'),
          h('strong',profile?.name??'Guest'),
          profile?h('small.home-outfit',playerOutfit(profile)):null)),
      h('div.home-profile-sheet-actions',
        action('wardrobe','Wardrobe',wardrobe),
        action('profile','Account & nameplate',()=>showPlayerAccount(dialog,{look:profile?.look??0,finish:()=>{dialog.close();refresh();},back:showProfile})),
        action('waves','Nearby voice',showVoice),
        profile?action('exit','Sign out',signOut):null));
  }

  function refresh() {
    mountHomePlayer(dock, dialog, enterWithVoice);
    dock.querySelector('button').focus({ preventScroll: true });
  }

  function open(title, ...content) {
    dialog.className = 'home-player-sheet';
    dialog.setAttribute('aria-labelledby', 'home-player-title');
    const close = button('Close', () => dialog.close());
    iconButton(close,'close','Close');
    dialog.replaceChildren(h('header', h('h2', { id: 'home-player-title' }, title), close),...content);
    if(!dialog.open)dialog.showModal();
  }

  function showVoice() {
    const preferences = readVoicePreferences();
    const choice = (label, key, icon, options) => {
      const select = h('select', { name: key }, options.map(([id, text]) => h('option', { value: id }, text)));
      select.value = String(preferences[key]);
      return h('label', h('span.home-voice-label',uiIcon(icon),label), select);
    };
    const note = h('p', 'Your microphone starts muted when you enter.');
    const form = h('form.home-voice-form',
      choice('On arrival', 'enabled', 'power', [['false', 'Voice off'], ['true', 'Voice on']]),
      choice('Audience', 'audience', 'nearby', [['all', 'Anyone nearby'], ['friends', 'Friends only']]),
      choice('Microphone', 'mode', 'mic', [['hold', 'Hold to talk'], ['open', 'Open mic'], ['tap', 'Tap to toggle'], ['off', 'Listen only']]),
      h('label', h('span.home-voice-label',uiIcon('volume'),'Voice volume'), h('input', { name: 'volume', type: 'range', min: 0, max: 100, value: preferences.volume })),
      h('footer', button([uiIcon('waves'),'Enter with voice'], () => {
        save();
        enterWithVoice();
      }), h('button', { type: 'submit' }, uiIcon('check'), 'Save settings')));
    const save = () => {
      const {volume, ...voice}=Object.fromEntries(new FormData(form));
      saveVoicePreferences(voice);
      setSoundLevel('voice', volume);
    };
    form.onsubmit = event => {
      event.preventDefault();
      save();
      dialog.close();
    };
    open('Nearby voice', note, form);
  }

  function signOut() {
    const status = h('p', { role: 'status' }, 'Clear your saved character and end your shopping session on this device.');
    const confirm = button('Sign out', async () => {
      confirm.disabled = true;
      try {
        await api('/auth/signout', { method: 'POST' });
        clearPlayerProfile();
        dialog.close();
        refresh();
      } catch (error) {
        status.textContent = error.message;
        confirm.disabled = false;
      }
    });
    open('Sign out?', status, h('footer', confirm));
  }
}
