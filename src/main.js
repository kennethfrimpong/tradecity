import './style.css';
import { homeUrl } from './cities.js';
import { tradeCityMark } from './tradecity-mark.js';
import { deliverySteps, freshMeal, heatLevels, kitchens, mealLines, money, prototypes, sides, subtotal } from './menu.js';

const files = import.meta.glob('./assets/*.{jpg,webp,png}', { eager: true, query: '?url', import: 'default' });
const art = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split('/').pop().split('.')[0], url]));
const root = document.querySelector('#app');
document.title = 'TradeCity | Restaurant prototypes';
const home = new URL(homeUrl());
home.searchParams.delete('prototypes');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const state = {
  view: 'chooser',
  mode: null,
  meal: null,
  stamps: new Set(),
  delivery: -1,
  orderNumber: 0,
};
const street = { x: 49, direction: 1, keys: new Set(), pointer: 0, target: null, frame: 0, lastTime: 0, nearby: null };
const kitchenEntries = Object.entries(kitchens);
let deliveryTimer = 0;
let draggingSide = false;

function image(name, className = '') {
  return art[name] ? `<img class="${className}" src="${art[name]}" alt="" draggable="false">` : '';
}

function icon(name) {
  return `<i class="icon icon-${name}" aria-hidden="true"></i>`;
}

function action(label, name, options = {}) {
  const { classes = 'primary', value = '' } = options;
  return `<button type="button" class="${classes}" data-action="${name}" ${value ? `data-value="${value}"` : ''}>${label}</button>`;
}

function heading(title, description = '', eyebrow = '') {
  return `<div class="screen-heading">
    ${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}
    <h1 tabindex="-1">${title}</h1>
    ${description ? `<p class="screen-description">${description}</p>` : ''}
  </div>`;
}

function chooserView() {
  const imageNames = { street: 'street', plate: 'plate', passport: 'map' };
  return `<main class="chooser page-shell">
    <div class="chooser-intro">
      <h1 tabindex="-1">Restaurant<br> <em>prototypes.</em></h1>
      <p>Try three ways to explore Ghanaian restaurants and order a meal.</p>
    </div>
    <div class="prototype-grid">
      ${Object.entries(prototypes).map(([id, prototype]) => `<article class="prototype-card card-${id}">
        <div class="card-art">${image(imageNames[id])}</div>
        <div class="card-content">
          <h2>${prototype.name}</h2>
          <p>${prototype.description}</p>
          ${action(`${prototype.action} ${icon('arrow')}`, 'start', { value: id })}
        </div>
      </article>`).join('')}
    </div>
    <footer class="chooser-footer"><span>TradeCity kitchens</span><span>Sample menus · Simulated delivery</span></footer>
  </main>`;
}

function streetView() {
  return `<main class="game-page page-shell">
    ${heading('Street Walk', 'Walk to a door or tap a storefront to go inside.')}
    <div class="scene street-scene" role="group" aria-label="Restaurant street">
      ${image('street', 'scene-art')}
      ${kitchenEntries.map(([id, kitchen]) => `<button type="button" class="door door-${id}" style="--x:${kitchen.streetX}%" data-action="walk-to" data-value="${id}">
        <span>${kitchen.name}</span>${icon('arrow')}
      </button>`).join('')}
      <div class="walker" id="walker" aria-hidden="true" style="--x:${street.x}%; --direction:${street.direction}">
        <div class="walker-shadow"></div>
        <div class="walker-person"><span class="walker-head"></span><span class="walker-body"></span><span class="walker-leg"></span><span class="walker-leg"></span></div>
      </div>
    </div>
    <div class="street-controls">
      <div class="move-buttons">
        <button type="button" class="secondary" aria-label="Walk left" data-walk="-1">←</button>
        <button type="button" class="secondary" aria-label="Walk right" data-walk="1">→</button>
      </div>
      <p id="street-hint" role="status">Arrow keys or A / D to walk</p>
      <button type="button" class="primary enter-door" data-action="enter" id="enter-door" disabled>Enter kitchen ${icon('arrow')}</button>
    </div>
  </main>`;
}

function mapView() {
  return `<main class="game-page page-shell">
    <div class="map-intro">
      ${heading('Food Passport', 'Choose a kitchen on the map. Earn its stamp when your delivery arrives.')}
      <span class="stamp-count">${state.stamps.size} / ${kitchenEntries.length} stamps</span>
    </div>
    <div class="scene map-scene" role="group" aria-label="Neighborhood restaurant map">
      ${image('map', 'scene-art')}
      ${kitchenEntries.map(([id, kitchen]) => `<button type="button" class="map-pin pin-${id}" style="--x:${kitchen.mapX}%; --y:${kitchen.mapY}%" data-action="kitchen" data-value="${id}" aria-label="${kitchen.name}${state.stamps.has(id) ? ' (stamp collected)' : ''}">
        <span class="pin-dot" aria-hidden="true">${state.stamps.has(id) ? '✓' : kitchen.initial}</span><span class="pin-label">${kitchen.name}</span>
      </button>`).join('')}
    </div>
    <div class="passport-stamps" aria-label="Collected stamps">
      ${kitchenEntries.map(([id, kitchen]) => `<div class="stamp-slot ${state.stamps.has(id) ? 'earned' : ''}">
        <span class="stamp-mark" aria-hidden="true">${state.stamps.has(id) ? kitchen.initial : '·'}</span>
        <span><strong>${kitchen.name}</strong><small>${state.stamps.has(id) ? 'Stamp collected' : 'Awaiting first delivery'}</small></span>
      </div>`).join('')}
    </div>
  </main>`;
}

function ingredient(tile, className = '') {
  const background = art.sides ? `--sheet:url('${art.sides}');` : '';
  return `<span aria-hidden="true" class="ingredient ingredient-${tile} ${className}" style="${background}--sx:${(tile % 4) * 100 / 3}%;--sy:${tile > 3 ? 100 : 0}%"></span>`;
}

function plateContents() {
  const meal = state.meal;
  const kitchen = kitchens[meal.kitchenId];
  const isWaakye = meal.kitchenId === 'ama';
  const selected = kitchen.sides.filter(id => meal.sides.has(id));
  return `<div class="plate-contents ${meal.portion === 'large' ? 'portion-large' : ''} ${isWaakye ? 'waakye-contents' : 'grill-contents'}">
    ${isWaakye && art.plate ? '' : `<span class="enamel-plate"></span>`}
    ${isWaakye && art.plate && meal.portion === 'regular' ? '' : ingredient(isWaakye ? 6 : 7, 'dish-hero')}
    ${isWaakye ? '' : '<span class="banku banku-one"></span><span class="banku banku-two"></span>'}
    ${selected.map(id => ingredient(sides[id].tile, `on-plate topping-${id}`)).join('')}
    ${meal.heat === 'none' ? '' : ingredient(5, `on-plate topping-shito shito-${meal.heat}`)}
  </div>`;
}

function options(entries, selected, onSelect, groupLabel) {
  return `<div class="option-row" role="group" aria-label="${groupLabel}">
    ${entries.map(([key, label]) => `<button type="button" class="option" data-action="${onSelect}" data-value="${key}" aria-pressed="${key === selected}">${label}</button>`).join('')}
  </div>`;
}

function mealView() {
  const meal = state.meal;
  const kitchen = kitchens[meal.kitchenId];
  const isWaakye = meal.kitchenId === 'ama';
  const location = state.mode === 'street' ? 'the street' : 'the map';
  const leaveKitchen = state.mode === 'plate' ? '' : action(`Back to ${location}`, 'exit-kitchen', { classes: 'switcher' });
  return `<main class="game-page page-shell meal-page">
    <div class="meal-intro">
      ${heading(kitchen.dish, kitchen.description, kitchen.name)}
      ${leaveKitchen}
    </div>
    <div class="meal-layout">
      <figure class="plate-preview">
        <div id="plate-drop" class="plate-stage ${isWaakye ? 'waakye-plate' : 'grill-plate'}" aria-hidden="true">
          ${isWaakye ? image('plate', 'plate-art') : ''}
          <div id="plate-contents">${plateContents()}</div>
        </div>
        <figcaption><span>Your plate</span><span id="plate-caption">${plateCaption()}</span></figcaption>
      </figure>
      <section class="meal-panel" aria-label="Customize your plate">
        <fieldset>
          <legend>Portion</legend>
          ${options([['regular', `Regular · ${money(kitchen.price)}`], ['large', `Large · ${money(kitchen.price + kitchen.largeExtra)}`]], meal.portion, 'portion', 'Portion sizes')}
        </fieldset>
        <fieldset>
          <legend>Sides <span class="field-hint">Optional<span class="drag-hint"> · drag or choose</span></span></legend>
          <div class="side-grid">
            ${kitchen.sides.map(id => `<button type="button" class="side-option" draggable="true" data-action="side" data-value="${id}" aria-pressed="${meal.sides.has(id)}">
              ${ingredient(sides[id].tile)}<span><strong>${sides[id].name}</strong><small>+${money(sides[id].price)}</small></span>
            </button>`).join('')}
          </div>
        </fieldset>
        <fieldset>
          <legend>Shito</legend>
          ${options(Object.entries(heatLevels), meal.heat, 'heat', 'Shito heat')}
        </fieldset>
        <div class="meal-total">
          <div><span>Subtotal</span><strong id="meal-subtotal" aria-live="polite">${money(subtotal(meal))}</strong></div>
          ${action(`Review order ${icon('arrow')}`, 'review')}
        </div>
      </section>
    </div>
  </main>`;
}

function plateCaption() {
  const { portion, sides: selected, heat } = state.meal;
  const label = portion === 'large' ? 'Large' : 'Regular';
  const sideLabel = selected.size ? ` · ${selected.size} ${selected.size === 1 ? 'side' : 'sides'}` : '';
  const heatLabel = heat === 'none' ? '' : ` · ${heatLevels[heat]} shito`;
  return `${label}${sideLabel}${heatLabel}`;
}

function receipt(includeDestination) {
  const meal = state.meal;
  const kitchen = kitchens[meal.kitchenId];
  return `<section class="receipt" aria-label="Order summary">
    <div class="receipt-kitchen"><span class="receipt-letter" aria-hidden="true">${kitchen.initial}</span><div><h2>${kitchen.name}</h2><p>${kitchen.eta} · Sample delivery window</p></div></div>
    <dl class="receipt-lines">
      ${mealLines(meal).map(line => `<div><dt>${line.label}</dt><dd>${money(line.amount)}</dd></div>`).join('')}
      <div><dt>${meal.heat === 'none' ? 'No shito' : `${heatLevels[meal.heat]} shito`}</dt><dd>Included</dd></div>
      <div><dt>Delivery fee</dt><dd>${money(kitchen.fee)}</dd></div>
      <div class="receipt-total"><dt>Total</dt><dd>${money(subtotal(meal) + kitchen.fee)}</dd></div>
    </dl>
    ${includeDestination ? '<p class="destination"><strong>Deliver to</strong><span>Demo address · Mango Junction, TradeCity</span></p>' : ''}
  </section>`;
}

function reviewView() {
  return `<main class="game-page page-shell checkout-page">
    ${heading('Review your order', 'Check your plate and the delivery fee before you confirm.')}
    ${receipt(true)}
    <div class="checkout-actions">
      ${action('Edit plate', 'edit', { classes: 'secondary' })}
      ${action(`Confirm demo order ${icon('arrow')}`, 'confirm')}
    </div>
    <p class="demo-notice">Confirming runs a delivery simulation.</p>
  </main>`;
}

function deliveryView() {
  return `<main class="game-page page-shell">
    ${heading('Track your delivery', '', `Demo order #${String(state.orderNumber).padStart(3, '0')}`)}
    <div class="delivery-layout">
      <section class="tracker" id="tracker" aria-label="Delivery progress">${trackerContents()}</section>
      ${receipt(false)}
    </div>
  </main>`;
}

function trackerContents() {
  const done = state.delivery === deliverySteps.length - 1;
  return `<p class="tracking-headline" role="status">${deliverySteps[state.delivery].title}</p>
    <p class="tracking-summary">${deliverySteps[state.delivery].detail}</p>
    <ol class="tracking-steps">
      ${deliverySteps.map(({ title }, index) => `<li class="${index <= state.delivery ? 'reached' : ''}" ${index === state.delivery ? 'aria-current="step"' : ''}><span aria-hidden="true">${index <= state.delivery ? '✓' : ''}</span>${title}</li>`).join('')}
    </ol>
    ${done && state.mode === 'passport' ? '<p class="earned-message">Passport stamp collected!</p>' : ''}
    ${done ? action(`${{ street: 'Back to the street', plate: 'Build another plate', passport: 'Back to the map' }[state.mode]} ${icon('arrow')}`, 'return') : ''}`;
}

const views = { chooser: chooserView, street: streetView, passport: mapView, meal: mealView, review: reviewView, delivery: deliveryView };
const mark = `<img class="brand-mark" src="${tradeCityMark}" width="35" height="35" alt="">`;

function render(moveFocus = true) {
  root.dataset.view = state.view;
  root.innerHTML = `<header class="topbar">
    <div class="topbar-inner">
      <button type="button" class="brand" data-action="choose" aria-label="TradeCity, choose a restaurant prototype">${mark}<span>TradeCity<span class="brand-period">.</span></span></button>
      <div class="topbar-right">
        <a class="switcher" href="${home.href}">TradeCity home</a>
        ${state.view === 'chooser' ? '' : action('All prototypes', 'choose', { classes: 'switcher' })}
        <span class="demo-label"><i></i> Demo mode</span>
      </div>
    </div>
  </header>${views[state.view]()}`;
  if (state.view === 'street') updateStreet();
  if (moveFocus) {
    window.scrollTo(0, 0);
    root.querySelector('h1').focus({ preventScroll: true });
  }
}

function transition(view) {
  if (state.view === 'street') stopWalking();
  if (state.view === 'delivery') clearTimeout(deliveryTimer);
  draggingSide = false;
  state.view = view;
  render();
}

function start(mode) {
  state.mode = mode;
  if (mode === 'plate') {
    openKitchen('ama');
    return;
  }
  if (mode === 'street') {
    street.x = 49;
    street.direction = 1;
  }
  transition(mode);
}

function openKitchen(id) {
  state.meal = freshMeal(id);
  transition('meal');
}

function updateMeal() {
  root.querySelector('#plate-contents').innerHTML = plateContents();
  root.querySelector('#plate-caption').textContent = plateCaption();
  root.querySelector('#meal-subtotal').textContent = money(subtotal(state.meal));
  root.querySelectorAll('.meal-panel button[aria-pressed]').forEach(button => {
    const { action: type, value } = button.dataset;
    const active = type === 'side' ? state.meal.sides.has(value) : state.meal[type] === value;
    button.setAttribute('aria-pressed', active);
  });
}

function addSide(id, toggle) {
  if (!kitchens[state.meal.kitchenId].sides.includes(id)) return;
  if (toggle && state.meal.sides.has(id)) state.meal.sides.delete(id);
  else state.meal.sides.add(id);
  updateMeal();
}

function placeDemoOrder() {
  state.orderNumber += 1;
  state.delivery = 0;
  transition('delivery');
  function advance() {
    if (state.view !== 'delivery') return;
    state.delivery += 1;
    if (state.delivery < deliverySteps.length - 1) {
      deliveryTimer = window.setTimeout(advance, 1350);
    } else if (state.mode === 'passport') {
      state.stamps.add(state.meal.kitchenId);
    }
    root.querySelector('#tracker').innerHTML = trackerContents();
  }
  deliveryTimer = window.setTimeout(advance, 1350);
}

function nearbyKitchen() {
  return kitchenEntries.find(([, kitchen]) => Math.abs(kitchen.streetX - street.x) <= 9)?.[0];
}

function updateStreet() {
  const walker = root.querySelector('#walker');
  walker.style.setProperty('--x', `${street.x}%`);
  walker.style.setProperty('--direction', street.direction);
  walker.classList.toggle('moving', Boolean(street.target || street.pointer || street.keys.size));
  const nearby = nearbyKitchen();
  if (nearby === street.nearby) return;
  street.nearby = nearby;
  const button = root.querySelector('#enter-door');
  button.disabled = !nearby;
  root.querySelector('#street-hint').textContent = nearby ? `At ${kitchens[nearby].name} · Enter to go inside` : 'Arrow keys or A / D to walk';
  document.querySelectorAll('.door').forEach(door => door.classList.toggle('nearby', door.dataset.value === nearby));
}

function streetTick(time) {
  const elapsed = street.lastTime ? Math.min(40, time - street.lastTime) : 16;
  street.lastTime = time;
  const targetId = street.target;
  if (targetId) {
    const destination = kitchens[targetId].streetX;
    const delta = destination - street.x;
    const step = elapsed * 0.075;
    street.direction = Math.sign(delta) || street.direction;
    if (Math.abs(delta) <= step || reduceMotion.matches) {
      street.x = destination;
      updateStreet();
      openKitchen(targetId);
      return;
    }
    street.x += step * street.direction;
  } else {
    const direction = street.pointer || Number(street.keys.has('right')) - Number(street.keys.has('left'));
    if (direction) {
      street.direction = direction;
      street.x = Math.max(6, Math.min(94, street.x + direction * elapsed * 0.053));
    }
  }
  updateStreet();
  if (street.target || street.pointer || street.keys.size) street.frame = requestAnimationFrame(streetTick);
  else {
    street.frame = 0;
    street.lastTime = 0;
  }
}

function beginWalking() {
  if (!street.frame) street.frame = requestAnimationFrame(streetTick);
}

function stopWalking() {
  cancelAnimationFrame(street.frame);
  street.frame = 0;
  street.lastTime = 0;
  street.pointer = 0;
  street.target = null;
  street.nearby = null;
  street.keys.clear();
}

function tapMove(direction) {
  street.direction = direction;
  street.x = Math.max(6, Math.min(94, street.x + direction * 4));
  updateStreet();
}

const commands = {
  choose: () => transition('chooser'),
  start,
  kitchen: openKitchen,
  'walk-to': id => {
    street.target = id;
    beginWalking();
  },
  enter: () => {
    const id = nearbyKitchen();
    if (id) openKitchen(id);
  },
  'exit-kitchen': () => transition(state.mode),
  side: id => addSide(id, true),
  portion: value => {
    state.meal.portion = value;
    updateMeal();
  },
  heat: value => {
    state.meal.heat = value;
    updateMeal();
  },
  review: () => transition('review'),
  edit: () => transition('meal'),
  confirm: placeDemoOrder,
  return: () => start(state.mode),
};

root.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  if (button.dataset.action) {
    commands[button.dataset.action](button.dataset.value);
  } else if (button.dataset.walk && event.detail === 0) {
    tapMove(Number(button.dataset.walk));
  }
});

root.addEventListener('pointerdown', event => {
  const button = event.target.closest('[data-walk]');
  if (!button || event.button !== 0) return;
  button.setPointerCapture(event.pointerId);
  street.target = null;
  street.pointer = Number(button.dataset.walk);
  tapMove(street.pointer);
  beginWalking();
});

for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  root.addEventListener(eventName, () => { street.pointer = 0; });
}

const movementKeys = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right' };

window.addEventListener('keydown', event => {
  if (state.view !== 'street' || event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = movementKeys[event.key.toLowerCase()];
  if (direction) {
    event.preventDefault();
    street.target = null;
    street.keys.add(direction);
    beginWalking();
  } else if (event.key === 'Enter' && !event.repeat && !event.target.closest('button')) {
    commands.enter();
  }
});

window.addEventListener('keyup', event => {
  const direction = movementKeys[event.key.toLowerCase()];
  if (direction) street.keys.delete(direction);
});

window.addEventListener('blur', () => {
  street.keys.clear();
  street.pointer = 0;
});

root.addEventListener('dragstart', event => {
  const button = event.target.closest('[data-action="side"]');
  if (!button || !event.dataTransfer) return;
  draggingSide = true;
  event.dataTransfer.effectAllowed = 'copy';
  event.dataTransfer.setData('text/plain', button.dataset.value);
  root.querySelector('#plate-drop').classList.add('drop-ready');
});

root.addEventListener('dragover', event => {
  if (!draggingSide || !event.target.closest('#plate-drop')) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'copy';
});

root.addEventListener('drop', event => {
  if (!draggingSide || !event.target.closest('#plate-drop')) return;
  event.preventDefault();
  addSide(event.dataTransfer.getData('text/plain'), false);
  draggingSide = false;
  root.querySelector('#plate-drop').classList.remove('drop-ready');
});

root.addEventListener('dragend', () => {
  draggingSide = false;
  root.querySelector('#plate-drop')?.classList.remove('drop-ready');
});

render(false);
