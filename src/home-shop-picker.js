import { h } from './business/kit.js';
import { shopArrivals } from './shop-arrivals.js';

// "Visit a shop": a search box over a plain list of shops. Each row is a link that spawns you outside the
// shop, with a small button to copy that link. Rows wrap long names instead of clipping them, and a list
// (not a <select>) keeps iPhones from swapping in the system picker wheel.

const searchText = value => value.normalize('NFD').replace(/\p{Diacritic}|['’]/gu, '').toLowerCase();
let storesReady;

export function showShopPicker(dialog, spawnHref) {
  const search = h('input', { type:'search', id:'home-shop-search', autocomplete:'off', enterKeyHint:'go', placeholder:'Name, category or area' });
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
    const link = shareLink(shop.id);
    address.hidden = true;
    try {
      await navigator.clipboard.writeText(link);
      status.textContent = `Link to ${shop.name} copied.`;
    } catch {
      if (!dialog.open) return;
      address.value = link;
      address.hidden = false;
      status.textContent = `Copy this link to share ${shop.name}.`;
      address.focus();
      address.select();
    }
  }

  function row(shop) {
    return h('li',
      h('a.home-shop-row', { href:spawnHref(shop.id) },
        h('strong', shop.name),
        h('small', [shop.category, shop.location].filter(Boolean).join(' · '))),
      h('button.home-shop-copy', { type:'button', 'aria-label':`Copy link to ${shop.name}`, title:'Copy link', onclick:() => copyLink(shop) },
        h('span', { 'aria-hidden':'true' }, 'Copy link')));
  }

  let matches = [];
  function renderShops() {
    const query = searchText(search.value.trim()).split(/\s+/);
    matches = shopArrivals.filter(shop => {
      const description = searchText(`${shop.name} ${shop.category} ${shop.location}`);
      return query.every(word => description.includes(word));
    });
    list.replaceChildren(...matches.map(row));
    list.hidden = !matches.length;
    count.textContent = matches.length ? `${matches.length} ${matches.length === 1 ? 'shop' : 'shops'}` : 'No shops match your search.';
  }

  search.addEventListener('input', renderShops);
  // Enter in the search box goes straight to the first match.
  search.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || !matches.length) return;
    event.preventDefault();
    location.href = spawnHref(matches[0].id);
  });

  dialog.className = 'home-shop-picker';
  dialog.setAttribute('aria-labelledby', 'home-shop-title');
  dialog.replaceChildren(h('header', h('h2', {id:'home-shop-title'}, 'Visit a shop'),
    h('button', { type:'button', onclick:() => dialog.close() }, 'Close')),
  h('div.home-shop-body', h('p', 'Pick a shop to arrive outside its entrance.'),
    h('label.home-shop-search', { htmlFor:search.id }, 'Search shops', search),
    count, list, status, address));
  renderShops();
  dialog.showModal();
  // On phones, focusing the box would pop the keyboard over the list; let people scroll first.
  if (matchMedia('(hover: hover)').matches) search.focus();

  storesReady ??= import('./stores.js').then(({ loadRealStores }) => loadRealStores());
  storesReady.then(() => {
    if (dialog.open && dialog.contains(search)) renderShops();
  }).catch(() => { storesReady = undefined; });
}
