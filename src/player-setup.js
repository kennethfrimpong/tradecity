import { uiIcon } from './ui-icons.js';
import { readVoicePreferences } from './voice-preferences.js';
import * as THREE from 'three';
import marketScreenshot from './assets/cities/accra-market-welcome.webp';
import { clear, h } from './business/kit.js';
import {createCollection} from './wardrobe-collection.js';
import { defaultExtras,styleExtras,createDressedPlayer, playerCharacters, playerLooks } from './player-looks.js';
import { characterPortrait } from './character-portraits.js';
import './player-setup.css';
import './ui-theme.js'; // light, dark or Auto: a player preference, applied before panels open
import { controllerPanel, watchControllerMenu } from './controller-setup.js';
import { showPlayerAccount } from './player-accounts.js';

import { guestPlayerProfile, savePlayerProfile } from './player-profile.js';
export { clearPlayerProfile, guestPlayerProfile, playerOutfit, savedPlayerProfile, savePlayerProfile } from './player-profile.js';

const title = value => h('h1', { id: 'player-setup-title', tabIndex: -1 }, value);
const button = (className, label, onclick) => h(`button.${className}`, { type: 'button', onclick }, label);
const close = dialog => () => dialog.close();

function show(dialog, className, ...content) {
  dialog.className = `district-dialog player-panel ${className}`;
  dialog.setAttribute('aria-labelledby', 'player-setup-title');
  clear(dialog, content);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  dialog.querySelector('h1')?.focus({ preventScroll: true });
}

export function showArrival(dialog, enter, { returning, account, onEquip } = {}) {
  const guest = returning??guestPlayerProfile();
  const finish = profile => {
    stopWatching();
    dialog.removeEventListener('cancel', cancel);
    enter(profile);
  };
  const explore = (openVoice = false) => {
    stopWatching();
    const player = guest;
    savePlayerProfile(player);
    dialog.close();
    dialog.removeEventListener('cancel', cancel);
    enter(player, openVoice === true);
  };
  const cancel = event => {
    event.preventDefault();
    const back = dialog.querySelector('.player-panel-header .player-secondary, .guide-panel footer .player-secondary');
    if (back) back.click();
    else explore();
  };
  dialog.addEventListener('cancel', cancel);
  const seesVoice=readVoicePreferences().enabled;
  const voiceEntry=h('button.player-text.arrival-voice-state',{type:'button',onclick:()=>explore(true),
    'aria-label':'Enter Accra and open nearby voice settings · '+(seesVoice?'On':'Off')},
    uiIcon('waves'),seesVoice?'Voice on':'Voice off');
  const arrival = () => {
    const look = returning && playerLooks[returning.look];
    show(dialog, 'arrival-panel',
      h('div.arrival-art', h('img', { src: marketScreenshot, alt: '' }), h('span.arrival-city', 'Market Lane · Accra')),
      h('div.arrival-copy', h('small.arrival-kicker', returning ? 'Welcome back' : 'TradeCity Accra'),
        title(returning ? returning.name : 'Mango Junction'),
        returning ? h('p', [playerCharacters.find(([id]) => id === look?.[0])?.[1], look?.[1]].filter(Boolean).join(' · ') || 'Your saved TradeCity profile') : null,
        button('district-primary','Continue as guest',explore),
        button('player-secondary','Create account / Sign in',()=>showPlayerAccount(dialog,{look:guest.look,finish:player=>{dialog.close();finish(player);},back:arrival,account})),
        h('div.player-actions', button('player-text','Wardrobe',()=>{
          showWardrobe(dialog,{profile:guest,finish,onEquip,back:arrival,first:true});
        }), button('player-text', 'How to play', () => showPlayGuide(dialog, { online: true, start: explore, back: arrival }))),
        voiceEntry,
        h('details.arrival-options', h('summary', 'More options'),
          h('div.player-actions', button('player-text', 'Controller', () => showControllerSetup(dialog, { back: arrival, enter: explore }))))));
  };
  arrival();
  const stopWatching=watchControllerMenu(dialog,()=>{
    dialog.querySelector('.player-panel-header .player-secondary, .guide-panel footer .player-secondary')?.click();
  });
}

export function showControllerSetup(dialog, { back, enter } = {}) {
  show(dialog,'account-panel controller-dialog',h('header.player-panel-header',title('Controller setup'),
    button('player-secondary',back?'Back':'Done',back??close(dialog))),controllerPanel(),
    enter ? button('district-primary','Enter the street',enter) : null);
}

export function showPlayGuide(dialog, { online, start, back } = {}) {
  const touch = matchMedia('(pointer: coarse), (max-width: 700px)').matches;
  const keys = (...values) => h('span.guide-keys', values.map(value => h('kbd', value)));
  const gesture = className => h(`span.${className}`, { 'aria-hidden': 'true' });
  const items = [
    [touch ? gesture('guide-stick') : keys('W', 'A', 'S', 'D'), 'Move', touch ? 'Use the stick to move. Double-tap the street to jump. Tap Sit when a seat is nearby.' : 'Use WASD to move, Shift to sprint, Space to jump and X to sit beside a free seat.'],
    [touch ? gesture('guide-drag') : keys('E', 'T'), 'Look and interact', touch ? 'Drag the street to look around. Tap an action when it appears.' : 'Drag to look around. Press E to act or T to talk.'],
    [touch ? gesture('guide-pin') : keys('M'), 'Find your way', 'Open the map, pick a stop and choose Guide me.'],
    [touch ? gesture('guide-phone') : keys('P'), 'Phone', touch ? 'Tap the handset to open your apps.' : 'Press P to open the handset, or use D-pad Up on a controller.'],
    [gesture('guide-bag'), 'Shop and check orders', 'Browse at the counter. Track purchases under My orders.'],
  ];
  if (online) items.push([gesture('guide-friends'), 'Meet and talk', 'Invite a friend from People. Meet on the same street and open Voice to talk.']);
  show(dialog, 'guide-panel', h('header.player-panel-header', title('How to play')),
    h('div.guide-grid', items.map(([illustration, label, text]) => h('article.guide-tile', h('div.guide-visual', { 'aria-hidden': 'true' }, illustration),
      h('div', h('h2', label), h('p', text))))),
    h('footer.player-actions', back ? button('player-secondary', 'Back', back) : null,
      button('district-primary', start ? 'Explore as guest' : 'Back to the street', start ?? close(dialog))));
}

function avatarPreview(canvas, status) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch { status.textContent = '3D preview unavailable'; return { show() {}, walk() {}, dispose() {} }; }
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 260 / 300, .1, 10);
  camera.position.set(0, 1.06, -3.6);
  camera.lookAt(0, .95, 0);
  const light = new THREE.DirectionalLight(0xffedd9, 2.8);
  light.position.set(3, 4, -4);
  scene.add(light, new THREE.HemisphereLight(0xffffff, 0x866f95, 2));
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.setSize(320, 370, false);
  let angle=-.15,drag=null;
  function turn(amount){
    angle+=amount;
    if(current){current.group.rotation.y=angle;renderer.render(scene,camera);}
  }
  canvas.addEventListener('pointerdown',event=>{drag=event.clientX;canvas.setPointerCapture(event.pointerId);});
  canvas.addEventListener('lostpointercapture',()=>{drag=null;});
  canvas.addEventListener('pointermove',event=>{
    if(drag===null)return;
    turn((event.clientX-drag)*.015);drag=event.clientX;
  });
  canvas.addEventListener('keydown',event=>{
    if(['ArrowLeft','ArrowRight'].includes(event.key)){
      event.preventDefault();turn(event.key==='ArrowLeft'?-.25:.25);
    }
  });
  let current, revision = 0, walking = false, lastTime = 0;
  const draw = dt => {
    current?.animate(dt, walking ? 2.65 : 0);
    renderer.render(scene, camera);
  };
  return {
    async show(look,garment,extras) {
      const request = ++revision;
      status.hidden = false;
      status.textContent = 'Loading outfit…';
      try {
        const next = await createDressedPlayer(scene, look,garment,extras);
        if (request !== revision) return next.dispose();
        current?.dispose();
        current = next;
        // Animals plant their feet in the world; in the preview the ground moves under them instead.
        if ('treadmill' in current) current.treadmill = true;
        current.group.rotation.y = angle;
        draw(1 / 60);
        status.hidden = true;
      } catch { if (request === revision) status.textContent = '3D preview unavailable'; }
    },
    walk(enabled) {
      walking = enabled;
      lastTime = 0;
      renderer.setAnimationLoop(enabled ? time => {
        const dt = lastTime ? Math.min(.05, (time - lastTime) / 1000) : 1 / 60;
        lastTime = time;
        draw(dt);
      } : null);
      if (!enabled) draw(.25);
    },
    dispose() {
      revision++;
      renderer.setAnimationLoop(null);
      current?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

export function showWardrobe(dialog, { profile, finish, back, first = false, collection, onEquip }) {
  const options = playerCharacters.flatMap(([character, label, kind]) => {
    const looks = playerLooks.flatMap(([model, outfit], id) => model === character ? [{ id, outfit }] : []);
    return [{ character, label, kind, looks }];
  });
  let selected = options.find(option => option.looks.some(look => look.id === profile.look)) ?? options[0];
  let look = selected.looks.some(option => option.id === profile.look) ? profile.look : selected.looks[0].id;
  const canvas = h('canvas', {tabIndex:0,'aria-label':'Drag or use arrow keys to turn your character'});
  const status = h('span.wardrobe-status', { role: 'status' }, 'Loading outfit…');
  const preview = avatarPreview(canvas, status);
  const stage = h('div.wardrobe-stage', canvas, status);
  const characters = h('div.wardrobe-choices', { role: 'group', 'aria-label': 'Character' });
  const outfits = h('div.wardrobe-choices', { role: 'group', 'aria-label': 'Outfit' });
  let walking = false;
  const walk = button('player-preview-toggle', 'Preview walk', () => {
    walking = !walking;
    preview.walk(walking);
    walk.setAttribute('aria-pressed', String(walking));
    walk.textContent = walking ? 'Stop preview' : 'Preview walk';
  });
  walk.setAttribute('aria-pressed', 'false');
  stage.append(walk);

  // Each choice shows a portrait of that character in that look; the look's colour shows behind it.
  const picture = (id, outfit = false) => {
    const frame = h(outfit ? 'i.wardrobe-picture.is-outfit' : 'i.wardrobe-picture', { 'aria-hidden': 'true' });
    frame.style.backgroundColor = playerLooks[id]?.[2]?.top ?? '#6f8f5e';
    const photo = characterPortrait(id);
    if (photo) frame.append(h('img', { src: photo, alt: '', decoding: 'async' }));
    return frame;
  };

  let extras=profile.extras??defaultExtras(look),section=collection?'Collection':'Character';
  const isPet=()=>Boolean(playerLooks[look]?.[2]?.pet);
  let previewKey;
  function showAvatar(item){
    const garment=isPet()?null:item??library.outfit;
    const key=[look,garment,extras].join('/');
    if(key===previewKey)return;
    previewKey=key;
    preview.show(look,garment,extras);
  }
  const accessories=h('div.wardrobe-choices');
  const library=createCollection({initial:collection,stage,preview,showAvatar,isPet,onEquip,update:drawChoices});
  const nav=h('nav.wardrobe-nav',{'aria-label':'Wardrobe sections'});
  const fields=h('div.wardrobe-fields');
  const save=h('button.district-primary',{type:'submit'},first?'Enter the street':'Save character');
  function drawChoices() {
    clear(characters, options.map(option => h('button.wardrobe-chip.wardrobe-choice', {
      type: 'button', 'aria-pressed': String(option === selected), onclick: () => {
        if (option === selected) return;
        selected = option;
        look = option.looks[0].id;extras=defaultExtras(look);
        drawChoices();
        characters.querySelector('[aria-pressed="true"]').focus();
      },
    }, picture(option.looks[0].id), h('span.wardrobe-choice-text', option.label, option.kind ? h('small.wardrobe-kind', option.kind) : null))));
    clear(outfits, selected.looks.map(option => {
      const swatch = picture(option.id, true);
      return h('button.wardrobe-chip.wardrobe-choice', { type: 'button', 'aria-pressed': String(option.id === look), onclick: () => {
        if(look===option.id)return;
        look = option.id;extras=defaultExtras(look);
        drawChoices();
        outfits.querySelector('[aria-pressed="true"]').focus();
      } }, swatch, option.outfit);
    }));
    clear(accessories,styleExtras.map((name,i)=>h('button.wardrobe-chip',{
      type:'button','aria-pressed':String(Boolean(extras&(1<<i))),disabled:i>=2&&Boolean(library.outfit),
      onclick:()=>{
        extras=extras&(1<<i)?extras&~(1<<i):(i>=2?extras&3:extras)|(1<<i);
        drawChoices();accessories.children[i].focus();
      }
    },name[0].toUpperCase()+name.slice(1))));
    if(section==='Character')clear(fields,characters);
    if(section==='Style')clear(fields,h('h2','Base outfit'),outfits,
      isPet()?h('p','This character has a fitted outfit.'):library.outfit?h('p','Unequip your premium outfit in Collection to show the base outfit and bags.'):null,
      isPet()?null:[h('h2','Accessories'),accessories]);
    showAvatar();
  }

  function dispose() {
    dialog.removeEventListener('close', dispose);
    library.dispose();preview.dispose();
  }
  const cancel = () => { dispose(); (back ?? close(dialog))(); };
  function usePlayer(player) {
    savePlayerProfile(player);
    dialog.close();
    finish(player);
  }
  function switchSection(next){
    library.leave();
    section=next;
    fields.classList.toggle('is-collection',next==='Collection');
    fields.scrollTop=0;
    save.textContent=next==='Collection'?'Back to character':first?'Enter the street':'Save character';
    walking=false;preview.walk(false);walk.textContent='Preview walk';walk.setAttribute('aria-pressed','false');
    for(const tab of nav.children)tab.setAttribute('aria-pressed',String(tab.textContent===section));
    if(section==='Collection'){clear(fields,library.panel);library.enter();}
    else {
      drawChoices();
      fields.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
    }
  }
  for(const label of ['Character','Style','Collection']){
    nav.append(button('wardrobe-chip',label,()=>switchSection(label)));
  }
  const form=h('form.wardrobe-controls',{onsubmit:event=>{
    event.preventDefault();
    if(section==='Collection'){switchSection('Character');return;}
    dispose();
    usePlayer({...(profile.name?profile:guestPlayerProfile()),look,extras});
  }},nav,fields,h('div.player-actions',save));
  show(dialog,'wardrobe-panel',h('header.player-panel-header',title('Wardrobe'),button('player-secondary',back?'Back':'Close',cancel)),
    h('div.wardrobe-layout',stage,form));
  switchSection(section);
  dialog.addEventListener('close', dispose);
}
