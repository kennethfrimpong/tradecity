import {unitScale} from './woo-money.js';
import { pavementTraders } from './pavement-layout.js';
// Real stores in the street. A vendor TradeCity has onboarded takes over one of the game's
// shops (its slot): before the world is built, their name, tagline and products replace the
// made-up ones, so the sign, menu board, map search and counter all show the real store.
// With no connection to the commerce service the street keeps its demo shops.
import { courtyard, places, stalls, waakyeShop } from './district.js';
import { mallShops } from './mall-layout.js';
import { businesses } from './high-street.js';
import { exchangeShops } from './garden-layout.js';
import { refreshDestinations } from './atlas-catalog.js';
import { terraceShops } from './terrace-shops.js';

export const realStores = new Map();   // slot id → store from GET /api/stores
const serviceAreas = new Map();

export async function loadRealStores(timeout = 2500) {
  try {
    const signal = AbortSignal.timeout(timeout);
    const [res,mode] = await Promise.all([
      fetch('/api/stores', {signal}),
      fetch('/api/auth/me', {signal}).then(res=>res.ok?res.json():null).catch(()=>null),
    ]);
    if (!res.ok) return realStores;
    const { stores } = await res.json();
    serviceAreas.clear();
    for (const store of stores) if (store.slot) {
      serviceAreas.set(store.slot,store.serviceArea);
      if (!store.products.length) continue;
      // Only the server says a store is a demo. A failed /auth/me must never label a real-money
      // shop "Demo orders"; the seeded demo store counts as one only in local development.
      const seededDemo = import.meta.env.DEV && store.slot === 'produce-mat' && store.name === 'Market Lane Demo Store';
      realStores.set(store.slot, {...store, preview: !store.woo&&(mode?.preview === true || seededDemo)});
    }
    applyRealStores();
  } catch {}
  return realStores;
}

// Shouty signs stay shouty: "KOJO’S GRILL" style signs get the real name in capitals too.
const like = (old, text) => old && old === old.toUpperCase() ? text.toUpperCase() : text;

function applyRealStores() {
  const everywhere = [[waakyeShop], stalls, pavementTraders, mallShops, businesses, courtyard, exchangeShops, terraceShops, places];
  for (const list of everywhere) for (const shop of list) {
    shop.serviceArea = serviceAreas.get(shop.id) ?? null;
    const store = realStores.get(shop.id);
    if (!store) continue;
    shop.real = store;
    shop.name = store.name;
    if (shop.sign) shop.sign = like(shop.sign, store.name);
    if (store.tagline && shop.tagline) shop.tagline = like(shop.tagline, store.tagline);
    if (store.category) shop.category = store.category;
    // The game's own shape for products: [name, unit, price in cedis].
    shop.products = store.products.map(p => [p.name, p.unit ?? '', p.price / (store.woo?unitScale(store.currency):100)]);
    if (shop.keywords !== undefined) shop.keywords = `${shop.keywords} ${store.name} ${store.products.map(p => p.name).join(' ')}`;
  }
  refreshDestinations();
}
