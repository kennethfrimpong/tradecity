// Local progress for fictional shops. Vendor checkout has its own payment and order state.
const KEY = 'tradecity.progress.v2';
const START_WALLET = 100;
const ADVANCE = 60;          // Abena's mobile-money advance when you run low
const LOW_WALLET = 40;

function blank() {
  return { wallet: START_WALLET, stamps: {} };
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

export const progress = {
  get wallet() { return state.wallet; },
  canAfford: total => total <= state.wallet,
  lastBought: place => state.bought?.[place] ?? null,
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  place(name) {
    if (!name || state.stamps[name]) return;
    state.stamps[name] = Date.now();
    save();
  },

  // Returns the id of a spoken reply (src/voice-lines.js), if the vendor says something special.
  greet(id) {
    if (id !== 'momo' || state.wallet >= LOW_WALLET) return null;
    state.wallet += ADVANCE;
    emit([{ kind: 'cash', amount: ADVANCE }]);
    return 'abena-advance';
  },

  // items: [{name, qty}] of what was bought
  purchase(place, total, items = []) {
    if (!this.canAfford(total)) return false;
    state.wallet -= total;
    // Shop staff remember what you had last time.
    if (items[0]?.name) state.bought = { ...state.bought, [place]: items[0].name };
    emit([{ kind: 'paid', amount: total }]);
    return true;
  },
};
