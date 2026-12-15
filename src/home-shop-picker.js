import {openingSoon} from './accra-brand-catalog.js';
import { h } from './business/kit.js';
import { shopArrivals } from './shop-arrivals.js';
import { shopIdentity } from './shop-identity.js';
import { shopReach, shopReachBadge, shopServiceArea } from './shop-reach.js';
import { wooSandboxEnabled, wooSandboxHref, wooSandboxName } from './woo-sandbox.js';

// "Visit a shop": a search box over a plain list of shops. Each row is a link that spawns you outside the
// shop, with a small button to copy that link. Rows wrap long names instead of clipping them, and a list
// (not a <select>) keeps iPhones from swapping in the system picker wheel.

const searchText = value => value.normalize('NFD').replace(/\p{Diacritic}|['’]/gu, '').toLowerCase();
let storesReady;
const linkIcon = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>';

export function showShopPicker(dialog, spawnHref) {
  const shops = wooSandboxEnabled ? [
    { id:'woo-sandbox', name:wooSandboxName, category:'Test checkout', location:'Mango Junction', href:wooSandboxHref, shop:{ id:'woo-sandbox' } },
    ...shopArrivals,
  ] : shopArrivals;
  const search = h('input', { type:'search', autocomplete:'off', enterKeyHint:'go', placeholder:'Search shops', 'aria-label':'Search shops' });
  const count = h('p.home-shop-count', { role:'status' });
  const list = h('ul.home-shop-list', { 'aria-label':'Shops' });
  const status = h('p.home-shop-status', { role:'status' });
  const address = h('input', { type:'url', readOnly:true, hidden:true, 'aria-label':'Shareable shop link' });

  const shareLink = id => {
    const url = new URL('.', location.href);
    url.search = new URLSearchParams({ city:'tradecity', arrival:id, enter:'1' });
    return url.href;
  };

  async function copyLink(shop) {
    const link = shop.href ? new URL(shop.href, location.href).href : shareLink(shop.id);
    address.hidden = true;
    try {
      await navigator.clipboard.writeText(link);
      status.textContent = 'Link copied.';
    } catch {
      if (!dialog.open) return;
      address.value = link;
      address.hidden = false;
      status.textContent = 'Copy this link:';
      address.focus();
      address.select();
    }
  }

  // The shop's logo on its sign colour; shops without a logo show their initials instead.
  function badge(shop) {
    const identity = shopIdentity(shop.shop ?? {});
    const initials = shop.name.replace(/&/g, ' ').split(/\s+/).filter(word => /^\p{L}/u.test(word)).slice(0, 2).map(word => word[0]).join('').toUpperCase();
    return h('span.home-shop-logo', { 'aria-hidden':'true', style:`--logo-bg:${identity.color};--logo-ink:${identity.ink}` },
      identity.logo ? h('img', { src:identity.logo, alt:'', loading:'lazy', decoding:'async' }) : initials);
  }

  function row(shop) {
    if(openingSoon(shop.shop.id))return h('li',h('div.home-shop-row',badge(shop),
      h('span.home-shop-name',h('strong',shop.name),h('small','Opening soon'))));
    return h('li',
      h('a.home-shop-row', { href:shop.href ?? spawnHref(shop.id) },
        badge(shop),
        h('span.home-shop-name', h('strong', shop.name), shop.category && h('small', shop.category), shopReachBadge(shopServiceArea(shop.shop)))),
      h('button.home-shop-copy', { type:'button', 'aria-label':`Copy link to ${shop.name}`, title:'Copy link', onclick:() => copyLink(shop), innerHTML:linkIcon }));
  }

  let matches = [];
  function renderShops() {
    const query = searchText(search.value.trim()).split(/\s+/);
    matches = shops.filter(shop => {
      const reach = shopReach(shopServiceArea(shop.shop));
      const description = searchText(`${shop.name} ${shop.category} ${shop.location} ${reach?.label??''} ${reach?.detail??''}`);
      return query.every(word => description.includes(word));
    });
    list.replaceChildren(...matches.map(row));
    list.hidden = !matches.length;
    count.textContent = matches.length ? '' : 'No shops match.';
  }

  search.addEventListener('input', renderShops);
  // Enter in the search box goes straight to the first match.
  search.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || !matches.length) return;
    event.preventDefault();
    const first=matches.find(m=>!openingSoon(m.shop.id));
    if(first)location.href = first.href ?? spawnHref(first.id);
  });

  dialog.className = 'home-shop-picker';
  dialog.setAttribute('aria-labelledby', 'home-shop-title');
  dialog.replaceChildren(h('header', h('h2', {id:'home-shop-title'}, 'Visit a shop'),
    h('button', { type:'button', onclick:() => dialog.close() }, 'Close')),
  h('div.home-shop-body', search, count, list, status, address));
  renderShops();
  dialog.showModal();
  // On phones, focusing the box would pop the keyboard over the list; let people scroll first.
  if (matchMedia('(hover: hover)').matches) search.focus();

  storesReady ??= import('./stores.js').then(({ loadRealStores }) => loadRealStores());
  storesReady.then(() => {
    if (dialog.open && dialog.contains(search)) renderShops();
  }).catch(() => { storesReady = undefined; });
}
