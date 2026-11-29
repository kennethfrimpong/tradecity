import { money } from './menu.js';

// TradeCity's game loop: a cedi wallet, a stamp for every new spot you reach, and a
// chain of small errands that send you around Mango Junction. Everything is play money
// and lives in this browser only.

const KEY = 'tradecity.progress.v2';
const START_WALLET = 100;
const ADVANCE = 60;          // Abena's mobile-money advance when you run low
const LOW_WALLET = 40;

// Errands are paid runs for people around the Junction. You front the money, they pay
// you back on delivery plus a tip, so the wallet grows steadily and nobody gets stuck.
// A step is ticked by a game event:
//   {type:'place', name, mall}               the visitor walked into a named spot
//   {type:'greet', id}                       the visitor greeted a vendor
//   {type:'purchase', place, total, items}   items: [{name, qty}]
// Steps run in order unless the errand says `anyOrder`. `route` is a map destination.
const at = name => e => e.type === 'place' && e.name === name;
const greet = id => e => e.type === 'greet' && e.id === id;
const buy = (place, ...wanted) => e => e.type === 'purchase' && e.place === place &&
  wanted.every(w => { const [name, qty = 1] = Array.isArray(w) ? w : [w]; return e.items?.some(i => i.name === name && i.qty >= qty); });

export const errands = [
  { id: 'welcome', title: 'Meet the Junction', client: 'The street', tip: 20, anyOrder: true,
    blurb: 'New in Mango Junction? Say hello to the regulars on Junction Road.',
    steps: [
      { label: 'Greet Abena at the Cash Point', route: 'momo', done: greet('momo') },
      { label: 'Greet Yaw at the Frozy cart', route: 'fanmilk', done: greet('fanmilk') },
      { label: 'Greet Akosua the fruit seller', route: 'mall', done: greet('fruit') },
    ] },
  { id: 'lunch-run', title: 'Lunch run', client: 'Kofi', tip: 15,
    blurb: 'Kofi is stuck at the barber’s in Palm Court. Bring him a waakye from Aunty Ama’s.',
    steps: [
      { label: 'Order a waakye at Aunty Ama’s', route: 'ama', done: buy('ama', 'Waakye') },
      { label: 'Take it to Kofi in Palm Court', route: 'cedi-barber', done: at('Palm Court') },
    ] },
  { id: 'phone-trouble', title: 'Phone trouble', client: 'Efua', tip: 20,
    blurb: 'Efua’s phone won’t charge. Get a new cable, then have the port cleaned.',
    steps: [
      { label: 'Buy a charging cable at Ring Ring Mobile', route: 'tech', done: buy('tech', 'Charging cable') },
      { label: 'Charging port clean at Kofi’s Phone Repair', route: 'kofi-repairs', done: buy('kofi-repairs', 'Charging port clean') },
    ] },
  { id: 'market-day', title: 'Market day', client: 'Naa', tip: 15,
    blurb: 'Naa is cooking garden-egg stew. Get the vegetables from Afia on Market Lane.',
    steps: [
      { label: 'Buy garden eggs and tomatoes from Afia', route: 'produce-mat', done: buy('produce-mat', 'Garden eggs', 'Tomatoes') },
      { label: 'Drop them at Naa’s Kitchen', route: 'naa-kitchen', done: at('Naa’s Kitchen') },
    ] },
  { id: 'coffee-run', title: 'Coffee run', client: 'Mall security', tip: 15,
    blurb: 'The mall’s security guards are flagging. Two iced coffees, carried down to the ground floor.',
    steps: [
      { label: 'Buy 2 iced coffees at Junction Coffee', route: 'osu-coffee', done: buy('osu-coffee', ['Iced coffee', 2]) },
      { label: 'Carry them down to the ground floor', route: 'provisions', done: at('Ground Floor') },
    ] },
  { id: 'hem-job', title: 'Hem job', client: 'Kwame', tip: 12,
    blurb: 'Kwame’s trousers drag on the ground. Get them hemmed and buy him a cold sobolo.',
    steps: [
      { label: 'Hem a trouser at Abla’s Alterations', route: 'abla-tailor', done: buy('abla-tailor', 'Hem a trouser') },
      { label: 'Buy a sobolo at Kojo’s Grill', route: 'kojo-grill', done: buy('kojo-grill', 'Sobolo') },
    ] },
  { id: 'birthday', title: 'Birthday surprise', client: 'Maame', tip: 30,
    blurb: 'It’s Maame’s birthday. Pick up two presents at the Garden Exchange and meet her in the park.',
    steps: [
      { label: 'Buy a snake plant at Greenroom Plants', route: 'greenroom', done: buy('greenroom', 'Snake plant') },
      { label: 'Buy a glazed mug at Clay & Cane', route: 'clay-cane', done: buy('clay-cane', 'Glazed mug') },
      { label: 'Meet Maame at Palm Gardens', route: 'palm-gardens', done: at('Palm Gardens') },
    ] },
  { id: 'office-lunch', title: 'Office lunch', client: 'Abena', tip: 25,
    blurb: 'Abena and the Cash Point crew want lunch from the Food Court.',
    steps: [
      { label: 'Hot wings and a chicken pizza at Slice & Wing', route: 'pizzaman', done: buy('pizzaman', 'Hot wings', 'Chicken pizza') },
      { label: 'Hand it to Abena at the Cash Point', route: 'momo', done: greet('momo') },
    ] },
];

function blank() {
  return { wallet: START_WALLET, stamps: {}, done: [], errand: 0, ticks: [], spent: 0 };
}
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved.wallet === 'number') return { ...blank(), ...saved };
  } catch {}
  return blank();
}

const state = load();
const listeners = new Set();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
const emit = news => { save(); for (const fn of listeners) fn(news); };

const current = () => errands[state.errand % errands.length];
const ticked = i => Boolean(state.ticks[i]);
const nextStep = errand => errand.steps.findIndex((_, i) => !ticked(i));

function advance(event) {
  const errand = current();
  const open = errand.anyOrder ? errand.steps.map((_, i) => i).filter(i => !ticked(i)) : [nextStep(errand)];
  const index = open.find(i => i >= 0 && errand.steps[i].done(event));
  if (index === undefined) return null;
  state.ticks[index] = true;
  if (event.type === 'purchase') state.spent += event.total;
  if (nextStep(errand) >= 0) return { kind: 'step', errand, label: errand.steps[index].label };
  const payback = state.spent, pay = payback + errand.tip;
  state.wallet += pay;
  state.done.push(errand.id);
  state.errand = (state.errand + 1) % errands.length;
  state.ticks = [];
  state.spent = 0;
  return { kind: 'errand', errand, payback, pay };
}

export const progress = {
  get wallet() { return state.wallet; },
  get stampCount() { return Object.keys(state.stamps).length; },
  get completed() { return state.done.length; },
  errand: () => { const e = current(); return { ...e, ticks: e.steps.map((_, i) => ticked(i)), now: nextStep(e), spent: state.spent }; },
  canAfford: total => total <= state.wallet,
  lastBought: place => state.bought?.[place] ?? null,
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  place(name, extra = {}) {
    if (!name) return;
    const news = [];
    if (!state.stamps[name]) { state.stamps[name] = Date.now(); news.push({ kind: 'stamp', name }); }
    const step = advance({ type: 'place', name, ...extra });
    if (step) news.push(step);
    if (news.length) emit(news);
  },

  // Returns the id of a spoken reply (src/voice-lines.js), if the vendor says something special.
  greet(id) {
    const news = [];
    let line = null;
    const step = advance({ type: 'greet', id });
    if (step?.kind === 'errand' && step.errand.id === 'office-lunch') line = 'abena-lunch';
    // Abena advances a little play money from your mobile money when you run low.
    else if (id === 'momo' && state.wallet < LOW_WALLET) {
      state.wallet += ADVANCE;
      line = 'abena-advance';
      news.push({ kind: 'cash', amount: ADVANCE });
    }
    if (step) news.push(step);
    if (news.length) emit(news);
    return line;
  },

  // items: [{name, qty}] of what was bought
  purchase(place, total, items = []) {
    if (!this.canAfford(total)) return false;
    state.wallet -= total;
    // Shop staff remember what you had last time.
    if (items[0]?.name) state.bought = { ...state.bought, [place]: items[0].name };
    const news = [{ kind: 'paid', amount: total }];
    const step = advance({ type: 'purchase', place, total, items });
    if (step) news.push(step);
    emit(news);
    return true;
  },
};

// ---------------------------------------------------------------------------
// HUD: wallet tag, errand card and the toast that announces stamps and rewards.

const icon = {
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.6 6.3L21 9l-5 4.4L17.5 20 12 16.6 6.5 20 8 13.4 3 9l6.4-.7z"/></svg>',
  tick: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l5 5L20 6"/></svg>',
};

export function mountProgressHud({ hud, stage, routeTo }) {
  const wallet = document.createElement('span');
  wallet.className = 'hud-wallet';
  wallet.innerHTML = '<small>Cedi wallet</small><b></b>';
  hud.querySelector('.hud-actions').prepend(wallet);

  const card = document.createElement('aside');
  card.className = 'errand-card';
  card.setAttribute('aria-label', 'Today’s errand');
  stage.append(card);

  const toast = document.createElement('div');
  toast.className = 'tc-toast';
  toast.setAttribute('role', 'status');
  toast.hidden = true;
  (stage.querySelector('.visit-stage-note') ?? stage).prepend(toast);

  const phone = matchMedia('(max-width: 700px)');
  let open = !phone.matches, queue = [], showing = false;

  function renderCard() {
    const errand = progress.errand();
    const steps = errand.steps.map((st, i) => `<li class="${errand.ticks[i] ? 'is-done' : i === errand.now || (errand.anyOrder && !errand.ticks[i]) ? 'is-now' : ''}">
      <span class="errand-check">${errand.ticks[i] ? icon.tick : ''}</span><span>${st.label}</span></li>`).join('');
    card.classList.toggle('is-open', open);
    card.innerHTML = `<button class="errand-tag" type="button" aria-expanded="${open}">Today’s errand</button>
      <div class="errand-body">
        <span class="errand-client">For ${errand.client}</span>
        <strong class="errand-title">${errand.title}</strong>
        <p>${errand.blurb}</p>
        <ul>${steps}</ul>
        <div class="errand-foot">
          <span class="errand-reward">${errand.spent ? 'Owed ' + money(errand.spent) + ' + ' : ''}${money(errand.tip)} tip</span>
          <span class="errand-stamps">${progress.stampCount} stamp${progress.stampCount === 1 ? '' : 's'}</span>
          <button type="button" class="errand-go">Show the way</button>
        </div>
      </div>`;
  }
  function renderWallet() { wallet.lastElementChild.textContent = money(progress.wallet); }

  function show(item) {
    showing = true;
    toast.className = 'tc-toast is-' + item.kind;
    toast.innerHTML = item.html;
    toast.hidden = false;
    requestAnimationFrame(() => toast.classList.add('is-in'));
    setTimeout(() => {
      toast.classList.remove('is-in');
      setTimeout(() => { toast.hidden = true; showing = false; if (queue.length) show(queue.shift()); }, 260);
    }, item.kind === 'errand' ? 3600 : 2400);
  }
  function announce(kind, html) { const item = { kind, html }; if (showing) queue.push(item); else show(item); }

  card.addEventListener('click', e => {
    if (e.target.closest('.errand-tag')) { open = !open; renderCard(); return; }
    if (e.target.closest('.errand-go')) {
      const errand = progress.errand();
      const step = errand.steps[errand.now];
      if (step?.route) routeTo(step.route);
      e.target.closest('button').blur();
    }
  });

  progress.subscribe(news => {
    renderWallet();
    renderCard();
    for (const n of news) {
      if (n.kind === 'stamp') announce('stamp', `${icon.star}<span>New spot · ${n.name}</span><b>+1 stamp</b>`);
      if (n.kind === 'cash') announce('cash', `<span>Cash out</span><b>+${money(n.amount)}</b>`);
      if (n.kind === 'paid') announce('paid', `<span>Paid</span><b>−${money(n.amount)}</b>`);
      if (n.kind === 'step') announce('step', `${icon.tick}<span>${n.label}</span>`);
      if (n.kind === 'errand') {
        wallet.classList.remove('is-bump'); void wallet.offsetWidth; wallet.classList.add('is-bump');
        announce('errand', `${icon.star}<span>${n.errand.client} paid you${n.payback ? ' back' : ''}</span><b>+${money(n.pay)}</b>`);
      }
    }
  });

  renderWallet();
  renderCard();
}
