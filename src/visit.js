import * as THREE from 'three';
import { selectedCity,arrival as spawn } from './cities.js';
import './game-ui.css';
import './visit.css';
import './district.css';
import { businessAt, courtyardName, currentShop, districtRoad, inCourtyard, insideMall } from './district.js';
import { createAtlas } from './atlas.js';
import { createMinimap } from './minimap.js';
import { createQuality, qualityModes } from './quality.js';
import { exchange, garden, inExchange, inGarden, inGardenDistrict } from './garden-layout.js';
import { createGardenWalk } from './garden-walk.js';
import { createShopCounter } from './shop-counter.js';
import { progress, mountProgressHud } from './progress.js';
import { buildVisitWorld, counter, doorway } from './visit-world.js';
import { createVisitOrder } from './visit-order.js';
import { createVisitPhysics, fixedStep } from './visit-physics.js';
import { createVisitSound } from './visit-sound.js';
import { line, talkId } from './voice-lines.js';
import { conversation } from './conversations.js';
import { createMallLift } from './mall-lift.js';
import { musicAround } from './music-places.js';
import { floorNumber, mallLevels, mallName } from './mall-layout.js';
import './theme.css';

// Line icons for the action buttons: on phones they stand in for the keyboard letters.
const ICONS = {
  talk: '<path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M8 10h.01M12 10h.01M16 10h.01"/>',
  deal: '<path d="M3 12l5-5 4 3 4-3 5 5-6 6-3-2-3 2z"/><path d="M12 10l-3 3"/>',
  bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19l8-8"/>',
  lift: '<path d="M8 10l4-4 4 4M8 14l4 4 4-4"/>',
  bowl: '<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4"/>',
};
const icon = name => `<svg class="act-icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
const app = document.querySelector('#app');
document.title = `${selectedCity.district} · TradeCity`;
app.innerHTML = `<main class="visit" aria-label="${selectedCity.district} business district">
  <canvas id="visit-canvas" tabindex="-1" aria-label="Walkable business district"></canvas>
  <div id="say-layer" class="say-layer" aria-hidden="true"></div>
  <section class="visit-loader" role="status" aria-live="polite">
    <div class="loader-board">
      <span class="loader-kicker">${selectedCity.district} · TradeCity</span>
      <strong class="loader-place">${spawn.name}</strong>
      <span class="loader-note">${spawn.description}</span>
      <div class="loader-bar" aria-hidden="true"><i></i></div>
      <span class="loader-step">Painting the street…</span>
    </div>
    <p class="loader-tip"></p>
  </section>
  <header class="visit-hud">
    <div class="visit-location">
      <span id="visit-area" class="visit-area game-display">Mango Junction</span>
      <span class="visit-district">${selectedCity.district} · ${selectedCity.name}</span>
    </div>
    <div class="hud-actions"><button type="button" class="visit-sound hud-more" aria-expanded="false" aria-controls="hud-menu" aria-label="Menu"><i aria-hidden="true"></i></button><div class="hud-menu" id="hud-menu"><button class="visit-sound" id="people-button" type="button" disabled>People</button><button class="visit-sound" id="atlas-button" type="button" disabled><i class="street-map-icon" aria-hidden="true"></i>Map <kbd>M</kbd></button>
    <button type="button" id="visit-sound" class="visit-sound" aria-label="Sound" aria-pressed="false">
      <span class="sound-symbol" aria-hidden="true"></span><span id="visit-sound-status">Sound off</span>
    </button><button type="button" id="visit-music" class="visit-sound" aria-label="Music" aria-pressed="true" title="Music"><i class="music-note" aria-hidden="true">♪</i><span class="music-label">Music</span> <b>On</b></button><button type="button" id="visit-quality" class="visit-sound" aria-label="Graphics quality"><span class="quality-key">Quality</span> <b></b></button></div></div>
  </header>
  <button type="button" class="minimap" aria-label="Open neighborhood map" title="Open neighborhood map" hidden><canvas aria-hidden="true"></canvas><span class="minimap-caption"></span><kbd aria-hidden="true">M</kbd></button>
  <aside id="nav-guide" hidden><b class="nav-arrow">↑</b><div><strong></strong><small></small></div><button data-cancel aria-label="Cancel route">×</button><button data-follow>Follow route</button></aside>
  <div class="visit-stage-note" aria-live="polite">
    <div id="visit-convo" class="visit-convo" hidden aria-live="polite"><strong></strong><p></p><div class="convo-replies"></div></div>
    <div id="visit-hint" class="visit-hint">Loading the street…</div>
    <div id="visit-speech" class="visit-speech" hidden></div>
    <div class="visit-actions">
      <button type="button" id="visit-chat" class="visit-order" hidden><kbd>T</kbd>${icon('talk')}<span></span></button>
      <button type="button" id="visit-talk" class="visit-order" hidden><kbd>E</kbd>${icon('deal')}<span></span></button>
      <button type="button" id="visit-shop" class="visit-order" hidden><kbd>E</kbd>${icon('bag')}<span>Browse shop</span></button>
      <button type="button" id="visit-garden" class="visit-order" hidden><kbd>E</kbd>${icon('leaf')}<span>Start garden loop</span></button>
      <button type="button" id="visit-lift" class="visit-order" hidden><kbd>E</kbd>${icon('lift')}<span>Use the lift</span></button>
      <button type="button" id="visit-order" class="visit-order" hidden><kbd>E</kbd>${icon('bowl')}<span>Order at the counter</span></button>
    </div>
  </div>
  <footer id="visit-controls" class="visit-controls" hidden>
    <div class="visit-desktop-input"><kbd>WASD</kbd> Move <span></span> <kbd>Shift</kbd> Jog <span></span> <kbd>Drag</kbd> Look</div>
    <div id="visit-stick" class="visit-stick" role="group" aria-label="Move joystick">
      <i class="stick-guide" aria-hidden="true"></i><i id="stick-knob" aria-hidden="true"></i>
    </div>
    <span class="visit-touch-look">Drag to look</span>
  </footer>
  <dialog class="district-dialog" id="district-atlas" aria-label="Neighborhood map"></dialog>
  <dialog class="district-dialog" id="street-room" aria-label="Shared street"></dialog>
  <dialog class="district-dialog" id="shop-counter" aria-label="Shopping counter"></dialog>
  <dialog class="district-dialog" id="mall-lift-dialog" aria-label="Mall lift"></dialog>
  <dialog id="visit-ticket" class="visit-ticket" aria-labelledby="ticket-title"></dialog>
</main>`;

// Loading screen: real progress from three.js loaders, plus a few street tips while models arrive.
const touchFirst=matchMedia('(pointer: coarse)').matches;
const loader=(()=>{
  const root=document.querySelector('.visit-loader');
  const bar=root.querySelector('.loader-bar i'),step=root.querySelector('.loader-step'),tip=root.querySelector('.loader-tip');
  const tips=touchFirst
    ?['Walk up to a vendor and tap the button to say hello.','Tap the round map for directions. Pick a place and follow the route.','Mango Junction Mall has three floors. Take the lift or the stairs.','Prices are in cedis (₵). Nothing you buy here is charged.','Drag the screen to look around. Push the joystick past its rim to run.']
    :['Walk up to a vendor and press E to say hello.','Press M for the map. Pick a place and follow the route.','Mango Junction Mall has three floors. Take the lift or the stairs.','Prices are in cedis (₵). Nothing you buy here is charged.','Drag to look around. Hold Shift to jog.'];
  let shown=Math.floor(Math.random()*tips.length),floor=0,finished=false;
  tip.textContent=tips[shown];
  const rotate=setInterval(()=>{shown=(shown+1)%tips.length;tip.textContent=tips[shown];},4200);
  const set=f=>{floor=Math.max(floor,f);bar.style.transform=`scaleX(${floor})`;};
  THREE.DefaultLoadingManager.onProgress=(_,loaded,total)=>{if(!finished)set(.08+.84*loaded/Math.max(total,1));};
  set(.04);
  return {
    step(text,f){step.textContent=text;set(f);},
    done(){finished=true;set(1);clearInterval(rotate);root.classList.add('is-done');setTimeout(()=>root.remove(),520);},
  };
})();

const canvas = document.querySelector('#visit-canvas');
const joystick = document.querySelector('#visit-stick');
const knob = document.querySelector('#stick-knob');
const dialog = document.querySelector('#visit-ticket');
const mapDialog = document.querySelector('#district-atlas');
const shopDialog = document.querySelector('#shop-counter');
const shopButton = document.querySelector('#visit-shop');
const gardenButton = document.querySelector('#visit-garden');
const liftButton = document.querySelector('#visit-lift');
const liftDialog = document.querySelector('#mall-lift-dialog');
const mapButton = document.querySelector('#atlas-button');
const peopleDialog = document.querySelector('#street-room');
const peopleButton = document.querySelector('#people-button');
let liftControl, clockText='';
const modalOpen = () => dialog.open || mapDialog.open || shopDialog.open || peopleDialog.open || liftDialog.open;
peopleButton.onclick = () => {
  if(liftControl?.busy())return;
  atlas.manual();
  resetInputs();
  peopleDialog.showModal();
};
peopleDialog.addEventListener('close', resumeWalk);
let atlas;
function resumeWalk() { resetInputs(); canvas.focus({preventScroll:true}); }
const retail = createShopCounter(shopDialog,resumeWalk);
// The item last agreed with a Market Lane trader goes straight into that stall's basket.
let dealItem;
function browse() {
  const shop=currentShop(player.x,player.z,player.y), add=dealItem?.shop===shop?.id?dealItem.index:undefined; dealItem=undefined;
  if(shop && !modalOpen()) { resetInputs(); atlas.manual(); if(shop.mall||shop.centre)audio.cue('shop-door'); retail.open(shop,{add}); greetShopper(shop); }
}
shopButton.onclick=browse;
mapButton.onclick=()=>{if(!liftControl?.busy()){audio.cue('map');atlas?.open();}};
liftButton.onclick=()=>{atlas?.manual();liftControl?.open();};
const orderButton = document.querySelector('#visit-order');
const hint = document.querySelector('#visit-hint');
const talkButton = document.querySelector('#visit-talk');
const speech = document.querySelector('#visit-speech');
// Aunty Ama's queue: what each customer asks for (spoken lines in voice-lines.js).
const requests = { Adwoa:'adwoa-order', Kwame:'kwame-order', Esi:'esi-order' };
// Who thanks you, and in which words, when an errand is delivered.
const thanks = { 'lunch-run':'kofi-thanks', 'market-day':'naa-thanks', 'coffee-run':'guard-thanks', birthday:'maame-thanks' };
function talk(name, id, ms=4800) {
  speech.innerHTML='<strong>'+name+'</strong><span>'+line(id)+'</span>';
  speechUntil=performance.now()+ms;
  audio.say(id);
}
let speechUntil = 0;
function vendor(){
  const fruit=world?.fruitPosition();
  if(fruit && Math.hypot(player.x-fruit.x,player.z-fruit.z)<1.45)return {id:'fruit',name:'Akosua · Fruit seller',label:'Greet the fruit seller',line:'akosua-hello'};
  if(Math.hypot(player.x+7.4,player.z-5.43)<1.38)return {id:'momo',name:"Abena · Cash Point",label:'Greet the mobile money agent',line:'abena-hello'};
  if(Math.hypot(player.x-7.75,player.z-6.6)<1.3)return {id:'fanmilk',name:'Yaw · Frozy',label:'Talk to the ice-cream seller',line:'yaw-hello'};
}
function speak() {
  const seller=vendor();
  if(seller){
    world.greetVendor(seller.id,player);
    const reply=progress.greet(seller.id);
    if(seller.id==='fanmilk')audio.cue('frozy-bell');
    talk(seller.name,reply??seller.line);updateHint();return;
  }
  const local = world?.nearby(player.x,player.z);
  if (!local || !ticket.takeTicket(local.name)) return;
  world.greet(local,player.x,player.z);
  talk(local.name,requests[local.name],5500);
  updateHint();
}
const locationLabel = document.querySelector('#visit-area');
const districtLabel = document.querySelector('.visit-district');
const controls = document.querySelector('#visit-controls');
const soundButton = document.querySelector('#visit-sound');
// Phones fold People, Map and Sound behind one menu button so the street stays clear.
const hudActions=document.querySelector('.hud-actions'), hudMore=document.querySelector('.hud-more');
function setHudMenu(open){hudActions.classList.toggle('menu-open',open);hudMore.setAttribute('aria-expanded',String(open));}
hudMore.addEventListener('click',()=>setHudMenu(!hudActions.classList.contains('menu-open')));
document.querySelector('.hud-menu').addEventListener('click',e=>{if(e.target.closest('#people-button,#atlas-button'))setHudMenu(false);});
addEventListener('pointerdown',e=>{if(!e.target.closest?.('.hud-actions'))setHudMenu(false);},true);
const audio = createVisitSound();
// Speech bubbles over people talking nearby (src/chatter.js decides who says what).
const sayLayer = document.querySelector('#say-layer');
const bubbles = [...Array(4)].map(() => { const b = document.createElement('div'); b.className = 'say-bubble'; b.hidden = true; sayLayer.append(b); return b; });
const headPoint = new THREE.Vector3(), speakerPoint = new THREE.Vector3();
// Who can hear whom: both outdoors, or both inside the same business.
const sameRoom = (x, z, y = player.y) => Math.abs(y - player.y) < 2.5 &&
  (businessAt(x, z)?.id ?? null) === (businessAt(player.x, player.z)?.id ?? null);
// Talking to anyone on Junction Road: walk up, press T (or tap), pick replies with 1–4.
const convoBox = document.querySelector('#visit-convo');
const chatButton = document.querySelector('#visit-chat');
// "Browse" + "Efe’s cotton prints": one line on a computer; on a phone the name drops to its
// own smaller line so two actions fit side by side.
function actionLabel(button, verb, name) {
  const span = button.lastElementChild;
  if (span.textContent === verb + ' ' + name) return;
  const b = document.createElement('b'), small = document.createElement('small');
  b.textContent = verb; small.textContent = name;
  span.replaceChildren(b, ' ', small);
}
let convo = null, talkTarget = null, convoTimer = 0;
function nearestTalker() {
  let best = null, reach = 3.3;
  for (const t of world?.talkers?.people() ?? []) {
    const d = Math.hypot(t.p.x - player.x, t.p.z - player.z);
    // Clerks stand behind counters and traders behind their mats, so they're heard from further.
    if (d < (t.who === 'trader' ? 3.3 : t.who === 'clerk' || t.who === 'busker' ? 2.4 : 1.9) && d < reach && sameRoom(t.p.x, t.p.z, t.p.y)) { reach = d; best = t; }
  }
  return best;
}
function startConvo(who = talkTarget) {
  if (!who || convo || modalOpen()) return;
  world.talkers.engage(who.id);
  resetInputs();
  convo = { who };
  showNode(conversation({
    who: who.who, id: who.id, name: who.name, shop: who.shop, at: { x: who.p.x, y: who.p.y, z: who.p.z }, hour: gameHour,
    pick: world.speech.pick, lastBought: progress.lastBought,
    point: (x, z) => world.talkers.point(who.id, x, z),
    route: id => atlas?.routeTo(id),
    browse: () => { if (!currentShop(player.x, player.z, player.y)) return false; endConvo(); browse(); return true; },
    // A price agreed at a Market Lane stall: it holds in the stall's basket, with that item added.
    // Fiifi the busker: what he's playing, the next song, and a tip into his guitar case.
    playing: () => world.busker.style(),
    song: () => world.busker.next(),
    tip: amount => { if (!progress.purchase('Fiifi the busker', amount, [{ name: 'Tip', qty: 1 }])) return false; world.busker.tipped(); return true; },
    deal: (index, price) => { retail.deal(who.shop.id, index, price); dealItem = { shop: who.shop.id, index }; },
  }));
}
function showNode(node) {
  clearTimeout(convoTimer);
  if (!node || !convo) return endConvo();
  const { who } = convo;
  convo.node = node;
  world.speech.say(who.person, node.say, { voice: who.voice, cast: who.who === 'clerk' ? 'staff' : 'crowd1', rate: who.pitch ?? 1 });
  convoBox.querySelector('strong').textContent = who.name;
  convoBox.querySelector('p').textContent = node.say;
  const replies = convoBox.querySelector('.convo-replies');
  replies.replaceChildren(...node.replies.map((reply, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = `<kbd>${i + 1}</kbd><span></span>`;
    button.lastElementChild.textContent = reply.text;
    button.onclick = () => choose(i);
    return button;
  }));
  convoBox.hidden = false;
  if (node.end) convoTimer = setTimeout(endConvo, 2600);
}
function choose(i) {
  const reply = convo?.node.replies[i];
  if (reply) showNode(reply.next());
}
function endConvo() {
  clearTimeout(convoTimer);
  if (!convo) return;
  world.talkers.release(convo.who.id);
  convo = null;
  convoBox.hidden = true;
  canvas.focus({ preventScroll: true });
}
chatButton.addEventListener('click', () => startConvo());
function updateTalkers() {
  // Walking away ends the conversation.
  if (convo && Math.hypot(convo.who.p.x - player.x, convo.who.p.z - player.z) > 3.4) endConvo();
  talkTarget = convo || modalOpen() || liftControl?.busy() ? null : nearestTalker();
  chatButton.hidden = !talkTarget;
  if (talkTarget) {
    actionLabel(chatButton, 'Talk to', talkTarget.name);
  }
}
function drawBubbles(camera) {
  const lines = world.speech.active().filter(line => {
    if (!line.person.group.visible || line.person === convo?.who.person) return false;
    const p = line.person.group.position;
    line.distance = Math.hypot(p.x - player.x, p.z - player.z);
    return line.distance < 13 && sameRoom(p.x, p.z, p.y);
  }).sort((a, b) => a.distance - b.distance).slice(0, 3);
  const width = canvas.clientWidth, height = canvas.clientHeight, now = world.speech.now();
  bubbles.forEach((bubble, i) => {
    const line = lines[i];
    if (line) {
      line.head.getWorldPosition(headPoint);
      headPoint.y += .36;
      speakerPoint.copy(headPoint).project(camera);
      if (speakerPoint.z < 1 && Math.abs(speakerPoint.x) < 1.1 && Math.abs(speakerPoint.y) < 1.1) {
        if (bubble.dataset.id !== line.id) { bubble.dataset.id = line.id; bubble.textContent = line.text; }
        const x = (speakerPoint.x + 1) / 2 * width, y = (1 - speakerPoint.y) / 2 * height;
        const age = now - line.start, left = line.until - now;
        bubble.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%) scale(${(1 - .12 * Math.min(1, line.distance / 13)).toFixed(3)})`;
        bubble.style.opacity = Math.min(1, age / .15, left / .3).toFixed(2);
        bubble.classList.toggle('far', line.distance > 7);
        bubble.hidden = false;
        return;
      }
    }
    if (!bubble.hidden) { bubble.hidden = true; bubble.dataset.id = ''; }
  });
}
const keys = new Set();
const moveKeys = new Set(['w', 's', 'a', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift']);
const stick = { x: 0, y: 0, id: null, sprint: false };
const player = { x: spawn.x, z: spawn.z, yaw: spawn.yaw, pitch: spawn.pitch, facing: spawn.yaw, vx: 0, vz: 0 };
let physics;
let capsule;
player.y = 0;
const gardenWalk=createGardenWalk(gardenButton,player,()=>{
  atlas?.cancel();
  resetInputs();
  canvas.focus({preventScroll:true});
});
let world;
let playing = false;
let nightAmount = 0;
let lastLiftPhase = 'idle';
let gameHour = 12;
let talkLoaded = false;
const listenDirection = new THREE.Vector3();
let drag;
let lastHint = null;

const mobile = () => matchMedia('(pointer: coarse), (max-width: 700px)').matches;
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const counterRange = () => Math.abs(player.x - counter.x) < 2.08 && Math.abs(player.z - counter.z) < .91;
const inRoom = () => player.z < doorway.z - .09 && player.x > -5.14 && player.x < 5.61;

function resetInputs() {
  keys.clear();
  lastInputAngle = null;
  stick.x = 0;
  stick.y = 0;
  stick.id = null;
  stick.sprint = false;
  joystick.classList.remove('sprinting');
  drag = null;
  knob.style.transform = 'translate(-50%, -50%)';
  canvas.classList.remove('looking');
}

const ticket = createVisitOrder(dialog, () => {
  resetInputs();
  canvas.focus({ preventScroll: true });
}, audio.serve);

// Shop staff say hello as the counter opens; each shop keeps the same person.
function greetShopper(shop){
  const staff=[...shop.id].reduce((n,c)=>n+c.charCodeAt(0),0)%2?'shopM':'shopF';
  setTimeout(()=>audio.say(staff+(shop.food?'-food':Math.random()<.5?'-1':'-2')),450);
}
function orderHere() {
  if (!world || !counterRange() || dialog.open) return;
  audio.say('ama-hello');
  world.greetVendor('kitchen', player);
  player.vx = 0;
  player.vz = 0;
  resetInputs();
  ticket.open();
}

// The shared street (OhMyGame or our own room server); replaced once it loads.
let social={tick(){},info(){return null;}};
function updateHint() {
  const inside = inRoom();
  const atCounter = counterRange();
  const local = world.nearby(player.x,player.z);
  const chatting = performance.now()<speechUntil && !atCounter;
  speech.hidden = !chatting;
  const seller=vendor();
  const talk = !atCounter && !chatting && (seller || (local && ticket.canTakeTicket()));
  talkButton.hidden = !talk;
  if (talk) {
    const label = seller?.label ?? ('Take '+local.name+'’s ticket');
    if (talkButton.lastElementChild.textContent !== label) talkButton.lastElementChild.textContent = label;
  }
  const shop=currentShop(player.x,player.z,player.y);
  const inArcade=insideMall(player.x,player.z);
  const inLift=liftControl?.busy();
  const floor=inArcade?mallLevels[floorNumber(player.y)]:null;
  const nearLift=!inLift&&inArcade&&liftControl?.near();
  shopButton.hidden=!shop||inLift;
  liftButton.hidden=!nearLift;
  // Verb and shop name are set apart so a phone can put the name on its own smaller line.
  const shopLabel=shop?.food?['Order at',shop.name]:['Browse',shop?.name];
  if (shop) actionLabel(shopButton,...shopLabel);
  const activity=gardenWalk.update(performance.now());
  const next = inLift ? liftControl.status() : activity ? activity : (inside || businessAt(player.x,player.z)) && !(shop || atCounter || talk || chatting || !document.querySelector('#nav-guide').hidden) ? (businessAt(player.x,player.z)?.food || inside ? 'Walk up to the counter to order' : 'Walk up to the counter') : '';
  if (lastHint !== next) {
    hint.textContent = next;
    hint.hidden = !next;
    lastHint = next;
  }
  orderButton.hidden = !atCounter;
  const business = businessAt(player.x,player.z);
  const location = inLift?mallName:shop?shop.name:business?business.name:floor?floor.name:inside?'Aunty Ama’s Waakye':
    inExchange(player.x,player.z)?exchange.name:inGarden(player.x,player.z)?garden.name:inGardenDistrict(player.x,player.z)?'Garden District':inCourtyard(player.x,player.z)?courtyardName:player.x>17&&player.z>20?'Market Lane':districtRoad;
  if (locationLabel.textContent !== location) {
    locationLabel.textContent = location;
    if (playing) progress.place(location, { mall: inArcade });
  }
  const caption=(floor?`${mallName} · ${floor.mark}`:`${selectedCity.district} · ${selectedCity.name}`)+(clockText?' · '+clockText:'')+(social.caption?.()?' · '+social.caption():'');
  if(districtLabel.textContent!==caption)districtLabel.textContent=caption;
  const covered = inArcade || Boolean(business) || inExchange(player.x,player.z);
  audio.setRoom(inside || covered);
  audio.setScene(inside || business?.food ? 'kitchen' : covered ? 'arcade' : inGarden(player.x,player.z)||inGardenDistrict(player.x,player.z) ? 'garden'
    : inCourtyard(player.x,player.z)||(player.x>17&&player.z>20) ? 'market' : 'street', nightAmount);
}

const desiredMovement = new THREE.Vector2();
let inputHeading = 0;
let lastInputAngle = null;
let freeLookUntil = 0;
const angleDelta = (to, from) => Math.atan2(Math.sin(to-from), Math.cos(to-from));

function move(dt) {
  if(liftControl?.busy())return liftControl.tick(dt);
  if (modalOpen()) return 0;
  const vertical = Number(keys.has('w') || keys.has('arrowup')) - Number(keys.has('s') || keys.has('arrowdown')) - stick.y;
  const horizontal = Number(keys.has('d')) - Number(keys.has('a')) + stick.x;
  const turn = Number(keys.has('arrowright')) - Number(keys.has('arrowleft'));
  player.yaw += turn * dt * 1.55;

  const hasInput = Math.hypot(horizontal,vertical) > .08;
  const inputAngle = Math.atan2(horizontal, vertical);
  if (!hasInput) lastInputAngle=null;
  // Capture the view on a fresh steering gesture. Camera follow cannot turn a held key into a circle.
  if(hasInput && (lastInputAngle===null || Math.abs(angleDelta(inputAngle,lastInputAngle))>.45 || drag || turn)){
    inputHeading=player.yaw;
    lastInputAngle=inputAngle;
  }
  const sinYaw = Math.sin(inputHeading);
  const cosYaw = Math.cos(inputHeading);
  desiredMovement.set(horizontal * cosYaw + vertical * sinYaw, horizontal * sinYaw - vertical * cosYaw);
  if (desiredMovement.lengthSq() > 1) desiredMovement.normalize();
  const target=atlas?.target();
  if(target){
    desiredMovement.set(target[0]-player.x,target[1]-player.z);
    if(desiredMovement.lengthSq()>0.0025){
      desiredMovement.normalize();
      const direction=Math.atan2(desiredMovement.x,-desiredMovement.y);
      const difference=direction-player.yaw;
      player.yaw+=Math.atan2(Math.sin(difference),Math.cos(difference))*(1-Math.exp(-dt*4.5));
    }
  }
  const moving=desiredMovement.lengthSq()>.005;
  const direction = Math.atan2(desiredMovement.x,-desiredMovement.y);
  if(moving) player.facing+=clamp(angleDelta(direction,player.facing),-5.6*dt,5.6*dt);
  if(hasInput && !target && !turn && !drag && performance.now()>freeLookUntil){
    player.yaw+=angleDelta(direction,player.yaw)*(1-Math.exp(-dt*2.7));
  }
  const pivotScale = moving ? .19+.81*Math.max(0,Math.cos(angleDelta(direction,player.facing))) : 1;
  const focus=atlas?.look();
  if(!moving && focus && !drag && !turn && performance.now()>freeLookUntil){
    const toward=Math.atan2(focus[0]-player.x,player.z-focus[1]);
    player.yaw+=angleDelta(toward,player.yaw)*(1-Math.exp(-dt*4));
    player.facing+=angleDelta(toward,player.facing)*(1-Math.exp(-dt*5));
  }
  const speed = (keys.has('shift') || stick.sprint ? 3.38 : 1.58)*pivotScale;
  const ease = 1 - Math.exp(-dt * (desiredMovement.lengthSq() ? 7 : 10));
  player.vx = lerp(player.vx, desiredMovement.x * speed, ease);
  player.vz = lerp(player.vz, desiredMovement.y * speed, ease);

  const oldX = player.x;
  const oldZ = player.z;
  const motion = capsule.move(player.vx, player.vz);
  player.x = motion.x;
  player.z = motion.z;
  player.y = motion.y;
  const distance = Math.hypot(player.x - oldX, player.z - oldZ);
  return distance;
}

const camera = new THREE.PerspectiveCamera(58, 1, .075, 128);
const anchor = new THREE.Vector3();
const focusPoint = new THREE.Vector3();
const camDirection = new THREE.Vector3();
const ray = new THREE.Ray();
const rayHit = new THREE.Vector3();
let cameraDistance = 3.9;
let cameraElevation = 0;

function updateCamera(dt, first = false) {
  const sin = Math.sin(player.yaw);
  const cos = Math.cos(player.yaw);
  const pitchSin = Math.sin(player.pitch);
  const pitchCos = Math.cos(player.pitch);
  const indoors = inRoom() || insideMall(player.x,player.z);
  const restDistance = indoors ? (mobile() ? 2.6 : 2.82) : (mobile() ? 4.05 : 4.25);
  const side = indoors ? .21 : .42;
  cameraElevation = THREE.MathUtils.damp(cameraElevation,player.y,10,dt);

  anchor.set(player.x + cos * side, 1.47 + cameraElevation, player.z + sin * side);
  focusPoint.set(player.x + sin * 1.77 + cos * side, 1.51 + cameraElevation, player.z - cos * 1.77 + sin * side);
  camDirection.set(-sin * pitchCos, pitchSin, cos * pitchCos);
  ray.set(anchor, camDirection);
  let distance = restDistance;
  for (const box of world.walls) {
    if (!ray.intersectBox(box, rayHit)) continue;
    const hit = rayHit.distanceTo(anchor);
    distance = Math.min(distance, hit - .16);
  }
  distance = Math.max(.28, distance);
  cameraDistance = first || distance < cameraDistance ? distance : lerp(cameraDistance, distance, 1 - Math.exp(-dt * 9));
  camera.position.copy(anchor).addScaledVector(camDirection, cameraDistance);
  camera.lookAt(focusPoint);
  world.player.group.visible = cameraDistance > .68;
}

window.addEventListener('keydown', event => {
  if (mapDialog.open && event.key.toLowerCase()==='m' && event.target.tagName!=='INPUT') {mapDialog.close();return;}
  if (!world || modalOpen() || liftControl?.busy() || event.altKey || event.metaKey || event.ctrlKey) return;
  const key = event.key.toLowerCase();
  if(key==='m' && !event.repeat){event.preventDefault();if(!mapDialog.open)audio.cue('map');atlas?.open();return;}
  if (moveKeys.has(key)) {
    atlas?.manual();
    event.preventDefault();
    keys.add(key);
  } else if (convo && /^[1-4]$/.test(key)) {
    choose(+key - 1);
  } else if (key === 'escape' && convo) {
    endConvo();
  } else if (key === 't' && !event.repeat && !convo) {
    startConvo();
  } else if (key === 'e' && !event.repeat) {
    if (!liftButton.hidden) liftButton.click();
    else if (!shopButton.hidden) browse();
    else if (!gardenButton.hidden) gardenButton.click();
    else if (counterRange()) orderHere();
    else if (!talkButton.hidden) speak();
  }
});
window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', resetInputs);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) resetInputs();
});
orderButton.addEventListener('click', orderHere);
talkButton.addEventListener('click',speak);
function showSound(enabled) {
  soundButton.setAttribute('aria-pressed', String(enabled));
  document.querySelector('#visit-sound-status').textContent = enabled ? 'Sound on' : 'Sound off';
}
soundButton.addEventListener('click', () => showSound(audio.toggle()));
// Music can go quiet on its own while the street, voices and footsteps keep playing.
const musicButton = document.querySelector('#visit-music');
function showMusic(on) { musicButton.setAttribute('aria-pressed', String(on)); musicButton.lastElementChild.textContent = on ? 'On' : 'Off'; }
showMusic(audio.music);
musicButton.addEventListener('click', () => showMusic(audio.setMusic(!audio.music)));
// Sound starts with the player's first tap or key press (browsers block it before that),
// unless they switched it off last time.
function firstGesture(event) {
  if (event.target.closest?.('#visit-sound')) return;
  removeEventListener('pointerdown', firstGesture, true);
  removeEventListener('keydown', firstGesture, true);
  if (audio.wantsSound() && !audio.enabled) showSound(audio.enable());
}
addEventListener('pointerdown', firstGesture, true);
addEventListener('keydown', firstGesture, true);

canvas.addEventListener('pointerdown', event => {
  if (!world || modalOpen() || liftControl?.busy() || event.button !== 0 || drag) return;
  atlas?.manual();
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  canvas.focus({ preventScroll: true });
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add('looking');
});
canvas.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  freeLookUntil=performance.now()+950;
  player.yaw += (event.clientX - drag.x) * .0048;
  player.pitch = clamp(player.pitch + (event.clientY - drag.y) * .0052, -.11, 1.03);
  drag.x = event.clientX;
  drag.y = event.clientY;
});
function stopLook(event) {
  if (drag?.id !== event.pointerId) return;
  drag = null;
  canvas.classList.remove('looking');
}

function updateStick(event) {
  if (stick.id !== event.pointerId) return;
  const bounds = joystick.getBoundingClientRect();
  const range = bounds.width * .43;
  let x = (event.clientX - bounds.x - bounds.width / 2) / range;
  let y = (event.clientY - bounds.y - bounds.height / 2) / range;
  const length = Math.hypot(x, y);
  // Dragging out past the joystick's rim breaks into a run, like holding Shift.
  stick.sprint = length > 1.08;
  joystick.classList.toggle('sprinting', stick.sprint);
  if (length > 1) {
    x /= length;
    y /= length;
  }
  stick.x = Math.abs(x) < .08 ? 0 : x;
  stick.y = Math.abs(y) < .08 ? 0 : y;
  knob.style.transform = `translate(calc(-50% + ${x * range * .70}px), calc(-50% + ${y * range * .70}px))`;
}
joystick.addEventListener('pointerdown', event => {
  if (!world || modalOpen() || liftControl?.busy() || event.button !== 0 || stick.id !== null) return;
  joystick.setPointerCapture(event.pointerId);
  atlas?.manual();
  stick.id = event.pointerId;
  updateStick(event);
});
joystick.addEventListener('pointermove', updateStick);
function stopStick(event) {
  if (stick.id !== event.pointerId) return;
  stick.id = null;
  stick.x = 0;
  stick.y = 0;
  stick.sprint = false;
  joystick.classList.remove('sprinting');
  knob.style.transform = 'translate(-50%, -50%)';
}

for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(name, stopLook);
  joystick.addEventListener(name, stopStick);
}

async function run() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // Graphics quality (Auto / High / Battery saver); see quality.js.
  const qualityButton=document.querySelector('#visit-quality');
  const quality=createQuality({phone:mobile,apply:()=>{fit();world?.setQuality(quality.settings);showQuality();}});
  function showQuality(){
    const name=qualityModes.find(([id])=>id===quality.mode)[1];
    qualityButton.querySelector('b').textContent=quality.mode==='auto'&&quality.level==='saver'?'Auto · saver':name;
  }
  qualityButton.addEventListener('click',()=>{
    const ids=qualityModes.map(([id])=>id);
    quality.set(ids[(ids.indexOf(quality.mode)+1)%ids.length]);
  });
  showQuality();

  const scene = new THREE.Scene();
  function fit() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.settings.ratio));
    renderer.setSize(width, height, false);
    camera.fov = width / height < .85 ? 72 : 58;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(fit).observe(canvas);
  window.addEventListener('resize', fit);
  fit();

  world = await buildVisitWorld(scene, Math.min(renderer.capabilities.getMaxAnisotropy(), 6));
  world.setQuality(quality.settings);
  // Fiifi strums in time with what his speaker is playing.
  world.busker.listen(() => audio.beat('busker'));
  loader.step('Opening the shops…', .96);
  physics = await createVisitPhysics(world.obstacles,world.slabs,world.slopes);
  capsule = physics.character(player.x,player.z);
  world.start(physics);
  physics.step();
  // Recorded street talk where there is a take of the line, a murmur where there isn't yet.
  // The bubble stays up as long as the recording runs.
  world.speech.onSay(line => {
    const p = line.person.group.position;
    if (!sameRoom(p.x, p.z, p.y)) return;
    const length = audio.talk(talkId(line.text, line.voice, line.cast), p.x, p.z, line.rate);
    if (length) line.seconds = Math.max(line.seconds, length + .5);
    else audio.murmur(p.x, p.z, line.voice, line.seconds * .85);
  });
  world.player.group.position.set(player.x, player.y, player.z);
  world.player.group.rotation.y = -player.facing;
  updateCamera(1 / 60, true);
  // Compile every shader and draw one frame behind the loading screen, so the street
  // appears fully lit instead of as a blank wall while the GPU catches up.
  loader.step('Lighting the lamps…', .98);
  world.trackLight(player.x,player.z,player.y);
  await renderer.compileAsync(scene, camera).catch(() => {});
  renderer.render(scene, camera);
  await new Promise(done => { requestAnimationFrame(done); setTimeout(done, 120); });
  liftControl=createMallLift({visual:world.mallLift,player,dialog:liftDialog,resetInputs,onClose:resumeWalk,
    position(x,y,z){player.x=x;player.y=y;player.z=z;capsule.place(x,y,z);}});
  atlas=createAtlas({dialog:mapDialog,player,findRoute:world.findRoute,resetInputs,onClose:resumeWalk,liftControl});
  const minimap=createMinimap({button:document.querySelector('.minimap'),player,atlas,liftControl,walkObjective:gardenWalk.objective});
  // The shared-street client is large and not needed to walk, so it loads after the street is up.
  // `?online` uses TradeCity's own room server (server/rooms.mjs) instead of the OhMyGame one.
  if(new URLSearchParams(location.search).has('online')){
    peopleButton.hidden=true;
    import('./online-street.js').then(({setupOnlineStreet})=>{social=setupOnlineStreet({scene,world,player});});
  }else import('./street-room.js').then(({setupStreetRoom})=>{
    social=setupStreetRoom({scene,world,dialog:peopleDialog,button:peopleButton,player});
    peopleButton.disabled=false;
  });
  mapButton.disabled=false;
  controls.hidden = false;
  loader.done();
  // The control hints step aside once you have used the controls, or after a short while.
  const fadeHints=()=>controls.classList.add('hints-faded');
  setTimeout(fadeHints,14000);
  const learnt=new Set();
  const learn=kind=>{learnt.add(kind);if(learnt.size>=2)setTimeout(fadeHints,2500);};
  canvas.addEventListener('pointermove',()=>{if(drag)learn('look');},{passive:true});
  joystick.addEventListener('pointerdown',()=>learn('move'));
  addEventListener('keydown',e=>{if(/^(w|a|s|d|arrow)/i.test(e.key))learn('move');});
  const cueFor={stamp:'stamp',paid:'pay',cash:'cash',step:'tick',errand:'errand'};
  progress.subscribe(news=>{for(const n of news){
    if(cueFor[n.kind])audio.cue(cueFor[n.kind]);
    if(n.kind==='errand'&&thanks[n.errand.id])setTimeout(()=>talk(n.errand.client,thanks[n.errand.id]),900);
  }});
  mountProgressHud({ hud: document.querySelector('.visit-hud'), stage: document.querySelector('.visit'), routeTo: id => atlas.routeTo(id) });
  playing = true;
  lastHint = null; locationLabel.textContent = '';
  updateHint();
  updateHint();

  let previous = 0;
  let accumulated = 0;
  const clock=new Intl.DateTimeFormat('en-GB',{timeZone:selectedCity.timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  let lastMinute=-1;
  let stepDistance = 0;
  let gaitSpeed = 0;
  renderer.setAnimationLoop(timestamp => {
    // Battery saver draws at most 30 frames a second.
    const cap=quality.settings.fps;
    if(cap&&previous&&timestamp-previous<1000/cap-3)return;
    const dt = previous ? Math.min(.12, (timestamp - previous) / 1000) : fixedStep;
    previous = timestamp;
    if (document.hidden) return;
    quality.sample(timestamp,dt);
    const minute=Math.floor(Date.now()/60000);
    if(minute!==lastMinute){
      // ?hour=7.5 pins the in-game clock, handy for checking light at any time of day.
      const pinned=new URLSearchParams(location.search).get('hour');
      const value=pinned!==null&&!isNaN(+pinned)?`${String(Math.floor(+pinned)%24).padStart(2,'0')}:${String(Math.round((+pinned%1)*60)).padStart(2,'0')}`:clock.format(new Date());
      const [hr,min]=value.split(':').map(Number);
      world.setHour(hr+min/60);
      const hour=hr+min/60;
      gameHour=hour;
      nightAmount=hour>=19.5||hour<5.5?1:hour>=18.5?hour-18.5:hour<6.5?6.5-hour:0;
      clockText=value;
      lastMinute=minute;
    }
    if(!modalOpen())atlas.update();
    accumulated += dt;
    while (accumulated >= fixedStep) {
      const moved = move(fixedStep);
      const speed = moved / fixedStep;
      gaitSpeed = speed;
      stepDistance += moved;
      const stride = speed > 2.2 ? 1.13 : .69;
      if (stepDistance >= stride) {
        stepDistance %= stride;
        audio.step();
      }
      world.player.group.position.set(player.x,player.y,player.z);
      world.player.group.rotation.y = -player.facing;
      world.tick(fixedStep,player);
      physics.step();
      const glance = angleDelta(player.facing,player.yaw) * (1-THREE.MathUtils.smoothstep(speed,.06,.76));
      world.player.animate(fixedStep,speed,glance);
      accumulated -= fixedStep;
    }
    social.tick(dt,gaitSpeed);
    world.fan.rotation.y += dt * 9;
    updateCamera(dt);
    if(!modalOpen()){
      updateHint();
      updateTalkers();
      minimap.update(timestamp);
    }
    world.trackLight(player.x,player.z,player.y);
    // Lift: a chime and the doors whenever the car opens at a floor.
    const liftPhase=liftControl.info().phase;
    if(liftPhase!==lastLiftPhase){if(liftPhase==='open'||liftPhase==='arrive'){audio.cue('lift-ding');audio.cue('lift-doors');}lastLiftPhase=liftPhase;}
    // Traffic, animals and the town around you, heard from where the player stands and facing the camera's way.
    camera.getWorldDirection(listenDirection);
    // Junction Road's recorded street talk loads once you're on or near it.
    if(!talkLoaded&&player.x<18&&player.z>-10&&player.z<34){talkLoaded=true;audio.preload('talk-');}
    audio.update(dt,{x:player.x,z:player.z,fx:listenDirection.x,fz:listenDirection.z,hour:gameHour,lift:liftPhase==='ride'||liftPhase==='call',...world.soundState(),
    music:[...musicAround({x:player.x,z:player.z,y:player.y,kitchen:inRoom()},gameHour),...world.music()]});
    drawBubbles(camera);
    renderer.render(scene, camera);
  });

  if (import.meta.env.DEV) globalThis.__TC_DEBUG__ = { renderer, scene, camera, player, audio, physics, world, get social() { return social.info(); },
    teleport(x, z, y = 0) { player.x = x; player.y = y; player.z = z; capsule.place(x, y, z); },
    // Walks with a held key for `seconds` of game time, independent of the frame rate; returns the path.
    walk(seconds, key = 'w') {
      keys.add(key); const path = [];
      for (let i = 0; i < seconds / fixedStep; i++) {
        move(fixedStep); world.tick(fixedStep, player); physics.step();
        if (i % 30 === 0) path.push([+player.x.toFixed(2), +player.z.toFixed(2)]);
      }
      keys.delete(key); return path;
    } };
  if (new URLSearchParams(location.search).has('ohmygamePlaytest')) {
    const posePoint = new THREE.Vector3();
    globalThis.__OHMYGAME_PLAYTEST__ = {
      snapshot: () => ({
        position: { x: Number(player.x.toFixed(2)), z: Number(player.z.toFixed(2)) },
        area: currentShop(player.x,player.z,player.y)?.id ?? (insideMall(player.x,player.z)?'mall':inRoom()?'restaurant':inExchange(player.x,player.z)?exchange.id:inGarden(player.x,player.z)?garden.id:inGardenDistrict(player.x,player.z)?'garden district':inCourtyard(player.x,player.z)?'palm court':player.x>17&&player.z>20?'market lane':'street'), navigation:atlas.info(), atCounter: counterRange(),
        mallLevel:insideMall(player.x,player.z)?floorNumber(player.y):null,lift:liftControl.info(),
        shared:social.info(), ambientShoppers:world.ambientCount(), ticket: dialog.open, pedestrians:world.positions(), pedestrianGaits:world.pedestrianGaits(), floorHeight:Number(player.y.toFixed(3)),
        gardenWalk:gardenWalk.info(),minimap:minimap.info(), viewYaw:player.yaw, facing:player.facing, streetLife:world.streetState(),
        avatarPose: {
          speed: +gaitSpeed.toFixed(3),
          joints: Object.fromEntries(['Hips','LeftFoot','RightFoot','Head'].map(name => {
            const joint = world.player.body.getObjectByName(name);
            return [name, joint.getWorldPosition(posePoint).toArray().map(v => +v.toFixed(4))];
          })),
          headYaw: +world.player.body.getObjectByName('Head').rotation.y.toFixed(3),
        },
        camera: Number(cameraDistance.toFixed(2)),
        drawCalls: renderer.info.render.calls,
      }),
    };
  }
}

run().catch(error => {
  console.error('TradeCity could not open the 3D visit:', error);
  hint.textContent = 'The 3D scene could not load. Reload the preview to try again.';
});
