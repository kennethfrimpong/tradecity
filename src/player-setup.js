import { uiIcon } from './ui-icons.js';
import { readVoicePreferences } from './voice-preferences.js';
import * as THREE from 'three';
import marketScreenshot from './assets/cities/accra-market-welcome.webp';
import { api, clear, h } from './business/kit.js';
import { createDressedPlayer, playerCharacters, playerLooks } from './player-looks.js';
import { characterPortrait } from './character-portraits.js';
import './player-setup.css';
import './ui-theme.js'; // light, dark or Auto: a player preference, applied before panels open
import { controllerPanel, watchControllerMenu } from './controller-setup.js';

const profileKey = 'tradecity.profile';
const cleanName = value => value.normalize('NFC').replace(/[^\p{L}\p{N} '._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);

export function savedPlayerProfile() {
  try {
    const profile = JSON.parse(localStorage.getItem(profileKey));
    if (typeof profile?.name === 'string' && cleanName(profile.name) && Number.isInteger(profile.look) && playerLooks[profile.look]) {
      return { name: cleanName(profile.name), look: profile.look };
    }
  } catch {}
  return null;
}

export function savePlayerProfile(profile) {
  try { localStorage.setItem(profileKey, JSON.stringify(profile)); } catch {}
}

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

export function clearPlayerProfile() {
  localStorage.removeItem(profileKey);
  localStorage.removeItem('tradecity.name');
  localStorage.removeItem('tradecity.look');
}

export function playerOutfit(profile) {
  return playerLooks[profile?.look]?.[1] ?? '';
}

export function guestPlayerProfile(name = '') {
  // Guests start in a random human look, so a room of newcomers isn't a row of identical twins.
  const humans = playerLooks.flatMap(([model], id) => model.startsWith('pet:') ? [] : [id]);
  return { name: cleanName(name) || `Guest ${Math.floor(100 + Math.random() * 900)}`, look: humans[Math.floor(Math.random() * humans.length)] ?? 0 };
}

export function showArrival(dialog, enter, { returning, signOut } = {}) {
  const requested = cleanName(new URLSearchParams(location.search).get('online') ?? '');
  const guest = guestPlayerProfile(requested);
  const finish = profile => {
    stopWatching();
    dialog.removeEventListener('cancel', cancel);
    enter(profile);
  };
  const explore = (openVoice = false) => {
    stopWatching();
    const player = returning ?? guest;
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
        button('district-primary', returning ? 'Continue as ' + returning.name : 'Explore as guest', explore),
        h('div.player-actions', button('player-secondary', returning ? 'Change outfit' : 'Customize character', () => {
          showWardrobe(dialog, { profile: returning ?? { ...guest, name: requested }, finish, back: arrival, first: !returning });
        }), button('player-text', 'How to play', () => showPlayGuide(dialog, { online: true, start: explore, back: arrival }))),
        voiceEntry,
        h('details.arrival-options', h('summary', 'More options'),
          h('div.player-actions', button('player-text', 'Controller', () => showControllerSetup(dialog, { back: arrival, enter: explore })),
            h('a.player-text', { href: '?city=tradecity&boutique=1' }, 'Boutique'),
            returning && signOut ? button('player-text', 'Sign out', signOut) : null))));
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
  renderer.setSize(260, 300, false);
  let current, revision = 0, walking = false, lastTime = 0;
  const draw = dt => {
    current?.animate(dt, walking ? 2.65 : 0);
    renderer.render(scene, camera);
  };
  return {
    async show(look) {
      const request = ++revision;
      status.hidden = false;
      status.textContent = 'Loading outfit…';
      try {
        const next = await createDressedPlayer(scene, look);
        if (request !== revision) return next.dispose();
        current?.dispose();
        current = next;
        // Animals plant their feet in the world; in the preview the ground moves under them instead.
        if ('treadmill' in current) current.treadmill = true;
        current.group.rotation.y = -.27;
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

export function showWardrobe(dialog, { profile, finish, back, first = false }) {
  const options = playerCharacters.flatMap(([character, label, kind]) => {
    const looks = playerLooks.flatMap(([model, outfit], id) => model === character ? [{ id, outfit }] : []);
    return [{ character, label, kind, looks }];
  });
  let selected = options.find(option => option.looks.some(look => look.id === profile.look)) ?? options[0];
  let look = selected.looks.some(option => option.id === profile.look) ? profile.look : selected.looks[0].id;
  const name = h('input', { value: profile.name, maxLength: 16, required: true, autocomplete: 'nickname', placeholder: 'What should friends call you?' });
  const canvas = h('canvas', { 'aria-label': 'Your selected character and outfit' });
  const status = h('span.wardrobe-status', { role: 'status' }, 'Loading outfit…');
  const preview = avatarPreview(canvas, status);
  const stage = h('div.wardrobe-stage', canvas, status);
  const characters = h('div.wardrobe-choices', { role: 'group', 'aria-label': 'Character' });
  const outfits = h('div.wardrobe-choices', { role: 'group', 'aria-label': 'Outfit' });
  const message = h('p.setup-error', { role: 'alert' });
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

  function drawChoices() {
    clear(characters, options.map(option => h('button.wardrobe-chip.wardrobe-choice', {
      type: 'button', 'aria-pressed': String(option === selected), onclick: () => {
        if (option === selected) return;
        selected = option;
        look = option.looks[0].id;
        drawChoices();
        characters.querySelector('[aria-pressed="true"]').focus();
      },
    }, picture(option.looks[0].id), h('span.wardrobe-choice-text', option.label, option.kind ? h('small.wardrobe-kind', option.kind) : null))));
    clear(outfits, selected.looks.map(option => {
      const swatch = picture(option.id, true);
      return h('button.wardrobe-chip.wardrobe-choice', { type: 'button', 'aria-pressed': String(option.id === look), onclick: () => {
        look = option.id;
        drawChoices();
        outfits.querySelector('[aria-pressed="true"]').focus();
      } }, swatch, option.outfit);
    }));
    preview.show(look);
  }

  function dispose() {
    dialog.removeEventListener('close', dispose);
    preview.dispose();
  }
  const cancel = () => { dispose(); (back ?? close(dialog))(); };
  function readProfile() {
    const value = cleanName(name.value);
    if (!value) { message.textContent = 'Enter a display name.'; name.focus(); return null; }
    return { name: value, look };
  }
  function usePlayer(player) {
    savePlayerProfile(player);
    dialog.close();
    finish(player);
  }
  const account = button('player-text', 'Sign in with phone', () => {
    const player = readProfile();
    if (!player) return;
    dispose();
    showPlayerAccount(dialog, player, usePlayer, () => showWardrobe(dialog, { profile: player, finish, back, first }));
  });
  const form = h('form.wardrobe-controls', { onsubmit: event => {
    event.preventDefault();
    const player = readProfile();
    if (!player) return;
    dispose();
    usePlayer(player);
  } },
  h('div.wardrobe-field', h('h2', 'Character'), characters),
  h('div.wardrobe-field', h('h2', 'Outfit'), outfits),
  h('label.wardrobe-field', 'Display name', name), message,
  h('div.player-actions', h('button.district-primary', { type: 'submit' }, first ? 'Enter the street' : 'Save character'), account));
  show(dialog, 'wardrobe-panel', h('header.player-panel-header', title('Make it yours'), button('player-secondary', back ? 'Back' : 'Close', cancel)),
    h('div.wardrobe-layout', stage, form));
  dialog.addEventListener('close', dispose);
  drawChoices();
}

async function showPlayerAccount(dialog, profile, finish, back) {
  const header = () => h('header.player-panel-header', title('Phone sign-in'), button('player-secondary', 'Back', back));
  show(dialog, 'account-panel', header(), h('p', 'Checking sign-in…'));
  let session;
  try { session = await api('/auth/me'); }
  catch (error) {
    if (dialog.open && dialog.classList.contains('account-panel')) clear(dialog, header(), h('p.setup-error', { role: 'alert' }, error.message));
    return;
  }
  if (!dialog.open || !dialog.classList.contains('account-panel')) return;
  const preview = session.preview === true;
  const phone = h('input', { type: 'tel', required: true, maxLength: 24, value: preview ? '020 000 0000' : session.user?.phone ?? '',
    autocomplete: preview ? 'off' : 'tel' });
  const code = h('input', { inputMode: 'numeric', autocomplete: 'one-time-code', pattern: '\\d{6}', maxLength: 6, required: true });
  const problem = h('p.setup-error', { role: 'alert' });
  const submit = h('button.district-primary', { type: 'submit' }, preview ? 'Continue with sample number' : 'Send SMS code');
  const fields = h('div.account-fields', h('label.wardrobe-field', 'Ghana phone number', phone), preview ? h('p', 'The preview uses a demo account and skips SMS.') : null);
  let address, verified = false;
  const form = h('form.account-form', { onsubmit: async event => {
    event.preventDefault();
    problem.textContent = '';
    submit.disabled = true;
    try {
      if (preview && !verified) {
        if (!session.user || session.vendors?.length) await api('/auth/guest', { method: 'POST' });
        verified = true;
      } else if (!preview && !address) {
        const number = phone.value.trim();
        if (!/^(?:0|\+?233)?[235]\d{8}$/.test(number.replace(/[ .()-]/g, ''))) throw new Error('Enter a Ghana phone number.');
        const { sentTo } = await api('/auth/code', { method: 'POST', body: { address: number } });
        address = number;
        clear(fields, h('p', `Code sent to ${sentTo}`), h('label.wardrobe-field', 'SMS code', code));
        submit.textContent = 'Verify and continue';
        code.focus();
        return;
      } else if (!verified) {
        await api('/auth/verify', { method: 'POST', body: { address, code: code.value } });
        verified = true;
      }
      await api('/auth/me', { method: 'PATCH', body: { name: profile.name } });
      if (dialog.open && dialog.contains(form)) finish(profile);
    } catch (error) { problem.textContent = error.message; }
    finally { submit.disabled = false; }
  } }, fields, problem, submit);
  clear(dialog, header(), form);
}
