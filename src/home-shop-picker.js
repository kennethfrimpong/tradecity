import { h } from './business/kit.js';
import { shopArrivals } from './shop-arrivals.js';

const searchText = value => value.normalize('NFD').replace(/\p{Diacritic}|['’]/gu, '').toLowerCase();
let storesReady;

export function showShopPicker(dialog, spawnHref) {
  const search = h('input', { type:'search', id:'home-shop-search', autocomplete:'off', placeholder:'Name, category or area' });
  const choices = h('select', { size:7, 'aria-label':'Shops' });
  const empty = h('p.home-shop-empty', { hidden:true, role:'status' }, 'No shops match your search.');
  const visit = h('a.home-shop-visit', 'Visit shop');
  const copy = h('button', { type:'button' }, 'Copy shop link');
  const actions = h('div.home-shop-actions', copy, visit);
  const status = h('p.home-shop-status', { role:'status' });
  const address = h('input', { type:'url', readOnly:true, hidden:true, 'aria-label':'Shareable shop link' });

  function updateActions() {
    actions.hidden = !choices.value;
    address.hidden = true;
    status.textContent = '';
    if (choices.value) visit.href = spawnHref(choices.value);
    else visit.removeAttribute('href');
  }

  function renderShops() {
    const selected = choices.value;
    const query = searchText(search.value.trim()).split(/\s+/);
    const matches = shopArrivals.filter(shop => {
      const description = searchText(`${shop.name} ${shop.category} ${shop.location}`);
      return query.every(word => description.includes(word));
    });
    choices.replaceChildren(...matches.map(shop => h('option', { value:shop.id }, `${shop.name} · ${shop.location}`)));
    choices.value = matches.some(shop => shop.id === selected) ? selected : matches[0]?.id ?? '';
    choices.hidden = !matches.length;
    empty.hidden = Boolean(matches.length);
    if (choices.value !== selected || !visit.hasAttribute('href')) updateActions();
  }

  search.addEventListener('input', renderShops);
  choices.addEventListener('change', updateActions);
  copy.addEventListener('click', async () => {
    const selected = choices.value;
    const url = new URL('.', location.href);
    url.search = new URLSearchParams({ city:'tradecity', arrival:selected, enter:'1' });
    try {
      await navigator.clipboard.writeText(url.href);
      if (choices.value === selected) status.textContent = 'Shop link copied.';
    } catch {
      if (!dialog.open || choices.value !== selected) return;
      address.value = url.href;
      address.hidden = false;
      status.textContent = 'Copy the selected link to share this shop.';
      address.focus();
      address.select();
    }
  });

  dialog.className = 'home-shop-picker';
  dialog.setAttribute('aria-labelledby', 'home-shop-title');
  dialog.replaceChildren(h('header', h('h2', {id:'home-shop-title'}, 'Visit a shop'),
    h('button', { type:'button', onclick:() => dialog.close() }, 'Close')),
  h('div.home-shop-body', h('p', 'Choose a shop to arrive outside its entrance.'),
    h('label.home-shop-search', { htmlFor:search.id }, 'Search shops', search),
    choices, empty, actions, status, address));
  renderShops();
  dialog.showModal();
  search.focus();

  storesReady ??= import('./stores.js').then(({ loadRealStores }) => loadRealStores());
  storesReady.then(() => {
    if (dialog.open && dialog.contains(search)) renderShops();
  }).catch(() => { storesReady = undefined; });
}
