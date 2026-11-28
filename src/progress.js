import { money } from './menu.js';

// TradeCity's game loop: a cedi wallet, a stamp for every new spot you reach, and a
// chain of small errands that send you around Mango Junction. Everything is play money
// and lives in this browser only.

const KEY = 'tradecity.progress.v1';
const START_WALLET = 150;

// Each errand is a short checklist. A step is ticked by a game event:
//   {type:'place', name, mall}    the visitor walked into a named spot
//   {type:'greet', id}            the visitor greeted a vendor
//   {type:'purchase', place, where, total}
// `route` is a map destination the errand card can guide to.
export const errands = [
  { id: 'lunch-run', title: 'Lunch run', reward: 40,
    blurb: 'Kofi is starving. Get to Aunty Ama’s and order before the waakye runs out.',
    steps: [
      { label: 'Walk to Aunty Ama’s', route: 'ama', done: e => e.type === 'place' && e.name === 'Aunty Ama’s Waakye' },
      { label: 'Order at the counter', route: 'ama', done: e => e.type === 'purchase' && e.place === 'ama' },
    ] },
  { id: 'cool-down', title: 'Cool down', reward: 15,
    blurb: 'It’s hot on Junction Road. Find Yaw’s Frozy cart and say hello.',
    steps: [
      { label: 'Greet Yaw at the Frozy cart', route: 'fanmilk', done: e => e.type === 'greet' && e.id === 'fanmilk' },
    ] },
  { id: 'phone-trouble', title: 'Phone trouble', reward: 50,
    blurb: 'Your charger just died. Ring Ring Mobile in the arcade sells cables.',
    steps: [
      { label: 'Head into Junction Arcade', route: 'tech', done: e => e.type === 'place' && e.mall },
      { label: 'Buy at Ring Ring Mobile', route: 'tech', done: e => e.type === 'purchase' && e.place === 'tech' },
    ] },
  { id: 'cash-point', title: 'Top up', reward: 20,
    blurb: 'Abena runs the Cash Point by the waakye joint. Stop by and say hello.',
    steps: [
      { label: 'Greet Abena at the Cash Point', route: 'momo', done: e => e.type === 'greet' && e.id === 'momo' },
    ] },
  { id: 'market-day', title: 'Market day', reward: 30,
    blurb: 'Afia has fresh garden eggs on Market Lane. Pick some up for dinner.',
    steps: [
      { label: 'Walk to Market Lane', route: 'produce-mat', done: e => e.type === 'place' && e.name === 'Market Lane' },
      { label: 'Buy from Afia’s produce', route: 'produce-mat', done: e => e.type === 'purchase' && e.place === 'produce-mat' },
    ] },
  { id: 'garden-stroll', title: 'Garden stroll', reward: 25,
    blurb: 'Take a break. Walk down to Palm Gardens past the Garden Exchange.',
    steps: [
      { label: 'Reach the Garden Exchange', route: 'garden-exchange', done: e => e.type === 'place' && e.name === 'Garden Exchange' },
      { label: 'Find Palm Gardens', route: 'palm-gardens', done: e => e.type === 'place' && e.name === 'Palm Gardens' },
    ] },
];

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved.wallet === 'number') return { stamps: {}, done: [], errand: 0, step: 0, ...saved };
  } catch {}
  return { wallet: START_WALLET, stamps: {}, done: [], errand: 0, step: 0 };
}

const state = load();
const listeners = new Set();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
const emit = news => { save(); for (const fn of listeners) fn(news); };

const current = () => errands[state.errand % errands.length];

function advance(event) {
  const errand = current();
  const step = errand.steps[state.step];
  if (!step?.done(event)) return null;
  state.step++;
  if (state.step < errand.steps.length) return { kind: 'step', errand, label: step.label };
  state.wallet += errand.reward;
  state.done.push(errand.id);
  state.errand = (state.errand + 1) % errands.length;
  state.step = 0;
  return { kind: 'errand', errand };
}

export const progress = {
  get wallet() { return state.wallet; },
  get stampCount() { return Object.keys(state.stamps).length; },
  errand: () => ({ ...current(), step: state.step }),
  canAfford: total => total <= state.wallet,
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  place(name, extra = {}) {
    if (!name) return;
    const news = [];
    if (!state.stamps[name]) { state.stamps[name] = Date.now(); news.push({ kind: 'stamp', name }); }
    const step = advance({ type: 'place', name, ...extra });
    if (step) news.push(step);
    if (news.length) emit(news);
  },

  greet(id) {
    const news = [];
    let line = null;
    // Abena cashes out a little play money whenever the wallet runs low.
    if (id === 'momo' && state.wallet < 60) {
      state.wallet += 100;
      line = `Akwaaba! Here’s ${money(100)} from your mobile money.`;
      news.push({ kind: 'cash', amount: 100 });
    }
    const step = advance({ type: 'greet', id });
    if (step) news.push(step);
    if (news.length) emit(news);
    return line;
  },

  purchase(place, total, where = '') {
    if (!this.canAfford(total)) return false;
    state.wallet -= total;
    const news = [{ kind: 'paid', amount: total }];
    const step = advance({ type: 'purchase', place, where, total });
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
    const steps = errand.steps.map((s, i) => `<li class="${i < errand.step ? 'is-done' : i === errand.step ? 'is-now' : ''}">
      <span class="errand-check">${i < errand.step ? icon.tick : ''}</span><span>${s.label}</span></li>`).join('');
    card.classList.toggle('is-open', open);
    card.innerHTML = `<button class="errand-tag" type="button" aria-expanded="${open}">Today’s errand</button>
      <div class="errand-body">
        <strong class="errand-title">${errand.title}</strong>
        <p>${errand.blurb}</p>
        <ul>${steps}</ul>
        <div class="errand-foot">
          <span class="errand-reward">+${money(errand.reward)}</span>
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
      const step = errand.steps[errand.step];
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
        announce('errand', `${icon.star}<span>Errand done · ${n.errand.title}</span><b>+${money(n.errand.reward)}</b>`);
      }
    }
  });

  renderWallet();
  renderCard();
}
