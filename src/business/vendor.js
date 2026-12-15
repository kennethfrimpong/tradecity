import {vendorWoo} from './woo.js';
import {applicationForm,merchantReport} from './merchant-tools.js';
import { vendorDesk } from './vendor-voice.js';
// TradeCity for vendors: the orders coming in from the street, the products on sale, the
// store's hours, pickup and delivery, and sales. Works on a phone at the counter.
import './business.css';
import '../ui-system.css';
import { themeLabel } from '../ui-theme.js';
import { tradeCityMark } from '../tradecity-mark.js';
import { uploadedThumbnail } from '../store-photos.js';
import './vendor-dashboard.css';
import { api, ago, ask, busy, shopPrice, clear, clock, field, forInput, h, sheet, STATUS, statusChip, toast, toggle, toPesewas, signInBrand, signInCard } from './kit.js';

const app = document.getElementById('app');
document.body.classList.add('vendor-dashboard');
const DAYS = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri'], ['sat', 'Sat'], ['sun', 'Sun']];
const MODES = {
  managed: 'TradeCity collects payments and pays you out.',
  split: 'Paystack pays your share straight to your account; TradeCity’s commission is taken at payment.',
  own: 'Payments go into your own Paystack account. TradeCity sends a monthly statement for its commission.',
};
let me, vendorId, info, tab = 'orders', list = 'new', counts = { new: 0, active: 0 }, heardNew = undefined, timer = null;
let closeDesk, renderVersion=0;
const catalog={query:'',filter:'all'};
const main = h('main');

// ── Start ──────────────────────────────────────────────────────────────────────────────────
async function start() {
  me = await api('/auth/me');
  const apply=me.vendorApplications&&!me.vendors.length;
  if(apply&&me.user&&(!me.preview||me.emailSignIn&&me.user.email&&!me.user.email.endsWith('@example.test'))){
    return applicationForm(app,me,signOut,start);
  }
  if (me.preview && !me.vendors.length) {
    const button = h('button.primary', { onclick: () => busy(button, async () => {
      await api('/auth/preview', { method: 'POST', body: { role: 'vendor' } });
      await start();
    }).catch(() => {}) }, 'Open demo store');
    return clear(app, h('section.signin.board', signInBrand(), h('h1', 'Try the vendor dashboard'),
      h('p', 'This shared demo store receives orders placed in the preview. Use sample details.'),button,
      apply&&me.emailSignIn?h('button.secondary',{onclick:()=>signInCard(app,{title:'Apply for a store',emailOnly:true,intro:'Verify the email that will own this shop.',onSignedIn:start})},'Apply for a store'):null));
  }
  if (!me.user) return signInCard(app, { title: 'Your store on TradeCity', intro: 'Sign in with the phone number or email TradeCity has for your store.', onSignedIn: start });
  const wanted = Number(new URLSearchParams(location.search).get('vendor'));
  vendorId = wanted || me.vendors[0]?.id;
  if (!vendorId) {
    return clear(app, h('section.signin.board', signInBrand(), h('h1', 'No store yet'),
      h('p', `You’re signed in as ${me.user.phone ?? me.user.email}, but no TradeCity store is linked to it. Ask TradeCity to add you, or sign in with another number.`),
      h('button.secondary', { onclick: signOut }, 'Sign out')));
  }
  await loadInfo();
  frame();
  show(tab);
  poll();
}
async function loadInfo() { info = await api(`/vendor/${vendorId}`); }
async function signOut() { await api('/auth/signout', { method: 'POST' }); location.reload(); }

function frame() {
  const switcher = me.vendors.length > 1
    ? h('select', { 'aria-label': 'Store', onchange: e => { location.search = `?vendor=${e.target.value}`; } },
      me.vendors.map(v => h('option', { value: v.id, selected: v.id === vendorId }, v.name)))
    : h('span.store', info.store.name);
  const tabs = h('nav.tabs', { 'aria-label': 'Sections' },
    [['orders', 'Orders'], ['products', 'Products'], ['store', 'Store'], ['voice', 'Voice desk'], ['sales', 'Sales'], ['insights','Insights']].map(([key, label]) =>
      h('button', { dataset: { tab: key }, onclick: () => show(key) }, label, key === 'orders' ? h('span.badge', { hidden: true }) : null)));
  clear(app, h('header.topbar', h('div.vendor-topbar-inner',
    h('div.vendor-brand', h('img.vendor-brand-mark', { src: tradeCityMark, alt: '', width: 29, height: 29 }),
      h('div.vendor-brand-copy', h('span.mark', 'TradeCity'), switcher)), chipSlot,
    h('button.theme-switch', { type: 'button', dataset: { themeCycle: '' }, 'aria-label': `Appearance: ${themeLabel()}` }, 'Appearance ', h('b', themeLabel())),
    h('button', { onclick: signOut }, 'Sign out'))), tabs, notice, main);
  paintStatus();
}
// A store in draft or paused isn't visible in the street yet; say so until TradeCity switches it on.
const chipSlot = h('span'), notice = h('div.vendor-notice');
function paintStatus() {
  const live = info.store.status === 'live', paused = info.store.status === 'paused';
  clear(chipSlot, statusChip(live ? 'live' : paused ? 'paused' : 'draft'));
  clear(notice, me.preview && live ? h('div.callout.warn', 'Preview store · Simulated payments') : live ? null : h('div.callout.warn',
    paused ? 'Your store is paused: shoppers can’t order right now. Contact TradeCity to reopen.' : 'Your store isn’t live in the street yet. Add your products and store details; TradeCity will switch it on.'));
}
function show(next) {
  closeDesk?.();closeDesk=null;
  tab = next;
  renderVersion++;
  clear(main,h('p.muted',{role:'status'},'Loading…'));
  if (next !== 'store') loadInfo().then(paintStatus, () => {});
  for (const b of app.querySelectorAll('.tabs button')) b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false');
  const task=({ orders: ordersTab, products: productsTab, store: storeTab, voice: () => { closeDesk=vendorDesk(main,vendorId,text=>{chime();toast(text);}); }, sales: salesTab, insights:()=>merchantReport(main,vendorId,me.preview&&me.emailSignIn&&info.role==='owner'&&me.user.email&&!me.user.email.endsWith('@example.test')) })[tab]();
  const version=renderVersion;
  task?.catch(error=>{
    if(version===renderVersion)clear(main,h('p.empty',{role:'alert'},error.message),h('button.secondary',{onclick:()=>show(next)},'Try again'));
  });
}

// ── New-order alerts ───────────────────────────────────────────────────────────────────────
// Browsers only allow sound after a tap, so the first tap anywhere switches it on.
let audio = null;
addEventListener('pointerdown', () => { audio ??= new AudioContext(); audio.resume(); }, { once: true });
function chime() {
  if (!audio) return;
  const now = audio.currentTime;
  for (const [i, f] of [880, 1175, 1568].entries()) {
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = f; o.type = 'triangle';
    g.gain.setValueAtTime(0, now + i * .14); g.gain.linearRampToValueAtTime(.25, now + i * .14 + .02); g.gain.exponentialRampToValueAtTime(.001, now + i * .14 + .5);
    o.connect(g).connect(audio.destination); o.start(now + i * .14); o.stop(now + i * .14 + .55);
  }
}
let pollVersion=0;
async function poll() {
  const version=++pollVersion;
  clearTimeout(timer);
  try {
    const r = await api(`/vendor/${vendorId}/queue`);
    if(version!==pollVersion)return;
    const arrived=heardNew!==undefined&&r.latest&&r.latest!==heardNew&&r.counts.new>0;
    const changed=counts.new!==r.counts.new||counts.active!==r.counts.active;
    counts=r.counts;
    heardNew=r.latest;
    if(arrived){chime();toast(`New order! ${counts.new} waiting.`);}
    if((changed||arrived)&&tab==='orders')void ordersTab().catch(error=>toast(error.message,'error'));
    const badge = app.querySelector('.tabs .badge');
    if (badge) { badge.textContent = counts.new; badge.hidden = !counts.new; }
    document.title = counts.new ? `(${counts.new}) New orders · TradeCity` : 'TradeCity for vendors';
  } catch (error) { if (error.status === 401) return location.reload(); }
  if(version===pollVersion)timer = setTimeout(poll, 10_000);
}

// ── Orders ─────────────────────────────────────────────────────────────────────────────────
let fulfilment='',offset=0;
async function ordersTab() {
  if(tab!=='orders')return;
  const version=++renderVersion;
  const r = await api(`/vendor/${vendorId}/orders?list=${list}&fulfilment=${fulfilment}&offset=${offset}`);
  if(version!==renderVersion)return;
  counts = r.counts;
  const seg = h('div.segmented', { role: 'group', 'aria-label': 'Which orders' },
    [['new', `New${counts.new ? ` (${counts.new})` : ''}`], ['active', `In progress${counts.active ? ` (${counts.active})` : ''}`], ['done', 'Done']].map(([key, label]) =>
      h('button', { 'aria-pressed': String(list === key), onclick: () => { list = key; offset=0; ordersTab(); } }, label)));
  const empty = { new: 'No new orders right now. They’ll appear here with a chime.', active: 'Nothing in progress.', done: 'No finished orders yet.' }[list];
  const channel=h('select',{'aria-label':'Fulfilment',onchange:e=>{fulfilment=e.target.value;offset=0;ordersTab();}},
    [['','All orders'],['pickup','Pickup'],['delivery','Delivery']].map(([value,label])=>h('option',{value,selected:value===fulfilment},label)));
  const nav=h('div.vendor-queue-tools',channel,
    offset?h('button.secondary',{onclick:()=>{offset=Math.max(0,offset-100);ordersTab();}},'Previous'):null,
    r.more?h('button.secondary',{onclick:()=>{offset+=100;ordersTab();}},'Next 100'):null);
  clear(main, seg, nav, r.orders.length ? h('div.cards', r.orders.map(o =>
    h(`button.card${o.status === 'paid' ? '.new' : ''}`, { onclick: () => openOrder(o.code) },
      h('div.row', h('strong', o.code), h('b', shopPrice(o.total))),
      h('div.row', h('span', `${o.items} item${o.items === 1 ? '' : 's'} · ${o.fulfilment === 'pickup' ? 'Pickup' : `Delivery${o.zone ? ' · ' + o.zone : ''}`}`), statusChip(o.status)),
      h('small.muted', `Paid ${o.paidAt ? ago(o.paidAt) : '—'}`)))) : h('p.empty', empty));
}

async function openOrder(code) {
  const body = h('div');
  const dialog = sheet(`Order ${code}`, body);
  async function draw() {
    const { order: o } = await api(`/vendor/${vendorId}/orders/${code}`);
    const move = (to, label, kind = 'primary', why = null) => h(`button.${kind}`, { onclick: async e => {
      const button = e.currentTarget;
      let note;
      if (why) { note = await ask(label, why, label); if (note === null) return; }
      await busy(button, async () => {
        const r = await api(`/vendor/${vendorId}/orders/${code}/status`, { method: 'POST', body: { to, note: note || undefined } });
        toast(r.refunded === false ? 'Done — but the refund didn’t go through. TradeCity will retry it.' : `Order ${STATUS[r.status].toLowerCase()}.`, r.refunded === false ? 'error' : 'ok');
        await draw(); ordersTab(); poll();
      });
    } }, label);
    const actions = {
      paid: [move('accepted', 'Accept order'), move('declined', 'Decline', 'danger', 'Why can’t you take it? The shopper will be refunded in full.')],
      accepted: [o.fulfilment === 'pickup' ? move('ready', 'Ready for pickup') : move('out_for_delivery', 'Out for delivery'), move('cancelled', 'Cancel order', 'danger', 'Why are you cancelling? The shopper will be refunded in full.')],
      ready: [move('completed', 'Collected')],
      out_for_delivery: [move('completed', 'Delivered')],
    }[o.status] ?? [];
    clear(body,
      h('div.row', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:12px' }, statusChip(o.status), h('small.muted', `Placed ${clock(o.createdAt)}`)),
      h('ul.lines', o.items.map(i => h('li', h('span', `${i.qty} × ${i.name}${i.unit ? ` (${i.unit})` : ''}`), h('span', shopPrice(i.price * i.qty)))),
        o.deliveryFee ? h('li', h('span', `Delivery · ${o.zone}`), h('span', shopPrice(o.deliveryFee))) : null,
        h('li.total', h('span', 'Total paid'), h('span', shopPrice(o.total)))),
      o.vendorShare !== null ? h('p.muted', { style: 'margin-top:8px' }, `You receive ${shopPrice(o.vendorShare)} (TradeCity commission ${shopPrice(o.commission)}${o.fees ? `, Paystack fee ${shopPrice(o.fees)}` : ''}).`) : null,
      h('div.contact',
        h('b', o.fulfilment === 'pickup' ? 'Pickup at your store' : `Deliver to ${o.zone}`),
        o.address ? h('span', o.address) : null,
        h('span', o.shopper.name ? `${o.shopper.name} · ` : '', h('a', { href: `tel:${o.contactPhone}` }, o.contactPhone)),
        o.note ? h('span', h('i', `“${o.note}”`)) : null),
      actions.length ? h('div.actions', actions) : null,
      o.refund ? h('p.muted', { style: 'margin-top:12px' }, `Refund: ${o.refund}`) : null,
      h('h3', { style: 'margin-top:18px' }, 'History'),
      h('ol.timeline', o.events.map(e => h('li', h('b', STATUS[e.status] ?? e.status), ' · ', h('small.muted', clock(e.at)), e.note ? h('div', h('small', e.note)) : null))));
  }
  try { await draw(); } catch (error) { toast(error.message, 'error'); dialog.close(); }
}

// ── Products ───────────────────────────────────────────────────────────────────────────────
async function productsTab() {
  if(tab!=='products')return;
  const version=++renderVersion;
  const { products } = await api(`/vendor/${vendorId}/products`);
  if(version!==renderVersion)return;
  const matches=h('div'),count=h('small.muted',{role:'status'});
  const search=h('input',{type:'search',placeholder:'Search products','aria-label':'Search products',value:catalog.query,oninput:refresh});
  const filters=[['all','All products',()=>true],['low','Low stock',p=>p.active&&p.stock>0&&p.stock<=5],
    ['empty','Sold out',p=>p.active&&p.stock===0],['hidden','Hidden',p=>!p.active]];
  const filter=h('select',{'aria-label':'Stock status',onchange:refresh},filters.map(([key,label,test])=>
    h('option',{value:key,selected:key===catalog.filter},label+' ('+products.filter(test).length+')')));
  clear(main,
    h('div.section-head', h('h2', 'Products'), h('button.primary', { onclick: () => editProduct(null) }, '+ Add product')),
    products.length?h('div.catalog-tools',search,filter,count):null,matches);
  function refresh(){
    catalog.query=search.value;catalog.filter=filter.value;
    const test=filters.find(([key])=>key===filter.value)[2];
    const visible=products.filter(p=>test(p)&&p.name.toLowerCase().includes(search.value.trim().toLowerCase()));
    count.textContent=visible.length+' of '+products.length;
    clear(matches,visible.length ? h('div.cards', visible.map(p => h(`button.card.product${p.active ? '' : '.off'}`, { onclick: () => editProduct(p) },
      p.photoUrl ? h('img', { loading: 'lazy', decoding: 'async', src: uploadedThumbnail(p.photoUrl), alt: '' }) : h('span.noimg'),
      h('div', h('strong', p.name), h('div.muted', [p.unit, p.stock === null ? null : `${p.stock} in stock`, p.active ? null : 'hidden'].filter(Boolean).join(' · '))),
      h('b', shopPrice(p.price))))) : products.length?
      h('p.empty','No matching products. ',h('button.link',{onclick:()=>{search.value='';filter.value='all';refresh();}},'Clear filters')):
      h('p.empty','Add a product to put it on your shop’s menu board.'));
  }
  refresh();
}

// Shrinks a photo in the browser to WebP under ~300 KB before it's uploaded.
async function shrink(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  for (let quality = .85; ; quality -= .1) {
    const blob = await new Promise(done => canvas.toBlob(done, 'image/webp', quality));
    if (blob.size < 300_000 || quality < .45) return new File([blob], 'photo.webp', { type: 'image/webp' });
  }
}

function editProduct(p) {
  let photo = p?.photo ?? null;
  const preview = h('img', { src: p?.photoUrl ?? '', alt: '', hidden: !p?.photoUrl });
  const pick = h('input', { type: 'file', accept: 'image/*', onchange: async e => {
    const file = e.target.files[0]; if (!file) return;
    await busy(null, async () => {
      const form = new FormData(); form.append('file', await shrink(file));
      const r = await api(`/vendor/${vendorId}/media`, { method: 'POST', form });
      photo = r.id; preview.src = r.url; preview.hidden = false;
    });
  } });
  const name = h('input', { type: 'text', value: p?.name ?? '', maxLength: 80, required: true });
  const unit = h('input', { type: 'text', value: p?.unit ?? '', maxLength: 40, placeholder: 'e.g. One heap, 1 kg, Large' });
  const price = h('input', { type: 'text', inputMode: 'decimal', value: forInput(p?.price), placeholder: '0.00', required: true });
  const tracked = h('input', { type: 'checkbox', checked: p ? p.stock !== null : false });
  const stock = h('input', { type: 'number', min: 0, value: p?.stock ?? '', disabled: !tracked.checked });
  tracked.onchange = () => { stock.disabled = !tracked.checked; if (tracked.checked && stock.value === '') stock.value = 10; };
  const kind = h('select', [['goods', 'Goods'], ['food', 'Food & drink'], ['service', 'Service / appointment']].map(([v, l]) => h('option', { value: v, selected: (p?.kind ?? 'goods') === v }, l)));
  const description = h('textarea', { maxLength: 500, value: p?.description ?? '' });
  const active = h('input', { type: 'checkbox', checked: p?.active ?? true });
  const save = h('button.primary', { type: 'submit' }, p ? 'Save' : 'Add product');
  const form = h('form.stack', { onsubmit: async e => {
    e.preventDefault();
    const pesewas = toPesewas(price.value);
    if (!pesewas) return toast('Enter the price in GHS, like 12 or 12.50.', 'error');
    const body = { name: name.value, unit: unit.value, price: pesewas, stock: tracked.checked ? Number(stock.value || 0) : null, kind: kind.value,
      description: description.value || null, active: active.checked, photo };
    await busy(save, async () => {
      if (p) await api(`/vendor/${vendorId}/products/${p.id}`, { method: 'PATCH', body });
      else await api(`/vendor/${vendorId}/products`, { method: 'POST', body });
      dialog.close(); toast(p ? 'Saved.' : 'Product added.'); productsTab();
    });
  } },
    h('div.photo-pick', preview, field('Photo', pick, 'A clear photo sells. It’s resized for you.')),
    field('Name', name), h('div.grid2', field('Price (GHS)', price), field('Size or unit', unit)),
    h('div.grid2', h('div.stack', h('label.toggle', tracked, h('span', 'Track stock')), stock), field('Type', kind)),
    field('Description (optional)', description),
    h('label.toggle', active, h('span', 'On sale (shown in the street)')),
    h('div.actions', save, p ? h('button.danger', { type: 'button', onclick: async e => {
      if (!confirm(`Remove ${p.name}?`)) return;
      await busy(e.currentTarget, async () => {
        const r = await api(`/vendor/${vendorId}/products/${p.id}`, { method: 'DELETE' });
        dialog.close(); toast(r.hidden ? 'Hidden (it’s in past orders, so it’s kept for your records).' : 'Removed.'); productsTab();
      });
    } }, 'Remove') : null));
  const dialog = sheet(p ? 'Edit product' : 'New product', form);
}

// ── Store ──────────────────────────────────────────────────────────────────────────────────
async function storeTab() {
  if(tab!=='store')return;
  const version=++renderVersion;
  await loadInfo();
  if(version!==renderVersion)return;
  paintStatus();
  const s = info.store, owner = info.role === 'owner' || info.role === 'admin';
  const settings = body => api(`/vendor/${vendorId}/settings`, { method: 'PATCH', body });

  const scope = h('select', { onchange: updateArea },
    [['','Unspecified'],['global','Global · international shipping'],['country','One country'],['city','One city']]
      .map(([value,label])=>h('option',{value,selected:value===(s.serviceArea?.scope??'')},label)));
  const areaName = h('input',{type:'text',value:s.serviceArea?.name??'',maxLength:64});
  const areaLabel = h('span');
  const areaField = h('label.field',areaLabel,areaName);
  function updateArea(){
    const local=scope.value==='country'||scope.value==='city';
    areaField.hidden=!local;
    areaName.required=local;
    areaLabel.textContent=scope.value==='country'?'Country name':'City name';
  }
  updateArea();
  const coverage=h('form.board.stack',{async onsubmit(event){
    event.preventDefault();
    const value=scope.value;
    const serviceArea=!value?null:value==='global'?{scope:value}:{scope:value,name:areaName.value.trim()};
    if(serviceArea?.name==='')return toast('Enter the area you serve.','error');
    await busy(event.submitter,async()=>{await settings({serviceArea});toast('Store reach saved.');});
  }},field('Where you serve',scope),areaField,
    h('p.muted','This label appears on your storefront. Configure checkout delivery areas and fees below.'),
    h('div',h('button.secondary',{type:'submit'},'Save store reach')));

  const accepting = toggle('Taking orders now', s.acceptingOrders, async e => {
    await busy(null, async () => { await settings({ acceptingOrders: e.target.checked }); toast(e.target.checked ? 'You’re taking orders.' : 'Orders paused. Shoppers see you’re not taking orders.'); });
  });

  // Hours: one opening per day keeps it simple; no hours at all means always open.
  const rows = DAYS.map(([key, label]) => {
    const [from, to] = s.hours[key]?.[0] ?? ['08:00', '18:00'];
    const open = h('input', { type: 'checkbox', checked: Boolean(s.hours[key]?.length) || !Object.keys(s.hours).length });
    const a = h('input', { type: 'time', value: from }), b = h('input', { type: 'time', value: to });
    return { key, open, a, b, el: h('div.day', h('b', label), open, a, b) };
  });
  const saveHours = h('button.secondary', { onclick: async e => {
    const hours = {};
    for (const r of rows) if (r.open.checked) { if (r.a.value >= r.b.value) return toast(`${r.key}: closing time must be after opening time.`, 'error'); hours[r.key] = [[r.a.value, r.b.value]]; }
    await busy(e.currentTarget, async () => { await settings({ hours }); toast('Hours saved.'); });
  } }, 'Save hours');

  const pickupOn = h('input', { type: 'checkbox', checked: s.pickup.enabled });
  const pickupAddress = h('input', { type: 'text', value: s.pickup.address ?? '', placeholder: 'Where shoppers collect' });
  const pickupNotes = h('input', { type: 'text', value: s.pickup.notes ?? '', placeholder: 'e.g. Ask for Afia at stall 4' });
  const deliveryOn = h('input', { type: 'checkbox', checked: s.delivery.enabled });
  const minOrder = h('input', { type: 'text', inputMode: 'decimal', value: forInput(s.minOrder) });
  const notify = h('input', { type: 'tel', value: info.notifyPhone ?? '', placeholder: '024 123 4567' });
  const saveOrdering = h('button.secondary', { onclick: async e => {
    const min = minOrder.value.trim() ? toPesewas(minOrder.value) : 0;
    if (min === null) return toast('Enter the minimum order in GHS.', 'error');
    await busy(e.currentTarget, async () => {
      await settings({ pickupEnabled: pickupOn.checked, pickupAddress: pickupAddress.value || null, pickupNotes: pickupNotes.value || null,
        deliveryEnabled: deliveryOn.checked, minOrder: min, notifyPhone: notify.value || null });
      toast('Saved.'); storeTab();
    });
  } }, 'Save');

  const team=owner?await teamSection():null;
  if(version!==renderVersion)return;
  const zones = h('div.cards', s.delivery.zones.map(z => h('button.card', { onclick: () => editZone(z) },
    h('div.row', h('strong', z.name), h('b', shopPrice(z.fee))), h('small.muted', [z.eta, z.active ? null : 'off'].filter(Boolean).join(' · ') || ' '))));

  clear(main,
    h('section.board.stack', h('h2', 'Orders'), accepting, h('p.muted', s.open ? 'Open now by your hours.' : 'Closed now by your hours — shoppers can browse but not order.')),
    h('h2.section-head', 'Opening hours'),
    h('section.board.stack', h('div.hours', rows.map(r => r.el)), h('small.muted', 'Untick a day you’re closed. Times are Ghana time.'), h('div', saveHours)),
    h('h2.section-head', 'Store reach'),coverage,
    h('h2.section-head', 'Pickup and delivery'),
    h('section.board.stack',
      h('label.toggle', pickupOn, h('span', 'Shoppers can collect from the store')), field('Pickup address', pickupAddress), field('Pickup note', pickupNotes),
      h('label.toggle', deliveryOn, h('span', 'You deliver')),
      h('div.section-head', h('h3', 'Delivery areas and fees'), h('button.link', { onclick: () => editZone(null) }, '+ Add area')),
      s.delivery.zones.length ? zones : h('p.empty', 'No delivery areas yet.'),
      h('div.grid2', field('Minimum order (GHS)', minOrder, 'Leave empty for none'), field('Text new orders to', notify, 'A Ghana number')),
      h('div', saveOrdering)),
    owner ? profileSection() : null, owner ? vendorWoo(vendorId) : null,
    team,
    h('h2.section-head', 'Getting paid'),
    h('section.board.stack', h('p', MODES[s.payoutMode]),
      info.webhookUrl ? h('div.stack', h('p', 'In your Paystack dashboard (Settings → API Keys & Webhooks), set the webhook URL to:'), h('code.copy', info.webhookUrl)) : null,
      h('small.muted', `TradeCity commission: ${info.business.commissionBps / 100}% of goods (not delivery). Paystack’s fee is paid by ${info.business.feeBearer === 'vendor' ? 'you' : 'TradeCity'}.`)));
}

function profileSection() {
  const tagline = h('input', { type: 'text', value: info.store.tagline ?? '', maxLength: 80, placeholder: 'Shown under your sign' });
  const category = h('input', { type: 'text', value: info.store.category ?? '', maxLength: 60 });
  return [h('h2.section-head', 'Your shop sign'), h('section.board.stack',
    h('p.muted', `Sign: ${info.store.name}. To change the name on your sign, ask TradeCity.`),
    field('Tagline', tagline), field('Category', category),
    h('div', h('button.secondary', { onclick: async e => busy(e.currentTarget, async () => {
      await api(`/vendor/${vendorId}/profile`, { method: 'PATCH', body: { tagline: tagline.value || null, category: category.value || null } }); toast('Saved.');
    }) }, 'Save')))];
}

async function teamSection() {
  const { members } = await api(`/vendor/${vendorId}/members`);
  const address = h('input', { type: 'text', placeholder: 'Phone or email' });
  const role = h('select', h('option', { value: 'staff' }, 'Staff (orders and products)'), h('option', { value: 'owner' }, 'Owner (everything)'));
  return [h('h2.section-head', 'Team'), h('section.board.stack',
    h('ul.lines', members.map(m => h('li', h('span', `${m.name ? m.name + ' · ' : ''}${m.phone ?? m.email}`), h('span', m.role,
      m.id !== me.user.id ? h('button.link', { style: 'margin-left:10px', onclick: async e => {
        if (!confirm(`Remove ${m.phone ?? m.email}?`)) return;
        await busy(e.currentTarget, async () => { await api(`/vendor/${vendorId}/members/${m.id}`, { method: 'DELETE' }); storeTab(); });
      } }, 'Remove') : null)))),
    h('div.grid2', field('Add someone', address), field('Role', role)),
    h('div', h('button.secondary', { onclick: async e => busy(e.currentTarget, async () => {
      await api(`/vendor/${vendorId}/members`, { method: 'POST', body: { address: address.value, role: role.value } });
      toast('Added. They sign in here with that number or email.'); storeTab();
    }) }, 'Add to team')))];
}

function editZone(z) {
  const name = h('input', { type: 'text', value: z?.name ?? '', placeholder: 'e.g. Osu, East Legon', required: true });
  const fee = h('input', { type: 'text', inputMode: 'decimal', value: forInput(z?.fee ?? null), placeholder: '0.00', required: true });
  const eta = h('input', { type: 'text', value: z?.eta ?? '', placeholder: 'e.g. Within 2 hours' });
  const active = h('input', { type: 'checkbox', checked: z?.active ?? true });
  const save = h('button.primary', { type: 'submit' }, 'Save');
  const dialog = sheet(z ? 'Delivery area' : 'New delivery area', h('form.stack', { onsubmit: async e => {
    e.preventDefault();
    const pesewas = toPesewas(fee.value);
    if (pesewas === null) return toast('Enter the delivery fee in GHS.', 'error');
    const body = { name: name.value, fee: pesewas, eta: eta.value || null, active: active.checked };
    await busy(save, async () => {
      if (z) await api(`/vendor/${vendorId}/zones/${z.id}`, { method: 'PATCH', body });
      else await api(`/vendor/${vendorId}/zones`, { method: 'POST', body });
      dialog.close(); storeTab();
    });
  } }, field('Area', name), h('div.grid2', field('Delivery fee (GHS)', fee), field('How long', eta)), h('label.toggle', active, h('span', 'Delivering here')),
    h('div.actions', save, z ? h('button.danger', { type: 'button', onclick: async e => busy(e.currentTarget, async () => {
      await api(`/vendor/${vendorId}/zones/${z.id}`, { method: 'DELETE' }); dialog.close(); storeTab();
    }) }, 'Delete') : null)));
}

// ── Sales ──────────────────────────────────────────────────────────────────────────────────
async function salesTab() {
  if(tab!=='sales')return;
  const version=++renderVersion;
  const s = await api(`/vendor/${vendorId}/sales`);
  if(version!==renderVersion)return;
  const stat = (label, value, cls = '') => h(`div.stat${cls}`, h('small', label), h('b', value));
  clear(main,
    h('h2', 'Sales'),
    h('div.stats', stat('Orders', s.orders), stat('Shoppers paid', shopPrice(s.gross)), stat('Commission', shopPrice(s.commission)), stat('Paystack fees', shopPrice(s.fees)), stat('Yours', shopPrice(s.share), '.sun')),
    s.managed.earned || s.managed.payouts.length ? [
      h('h2.section-head', 'Payouts from TradeCity'),
      h('div.stats', stat('Earned', shopPrice(s.managed.earned)), stat('Paid to you', shopPrice(s.managed.paidOut)), stat('Owed to you', shopPrice(s.managed.owed), '.sun')),
      s.managed.payouts.length ? h('ul.lines', { style: 'margin-top:12px' }, s.managed.payouts.map(p => h('li', h('span', `${clock(p.paidAt)} · ${p.method}${p.reference ? ' · ' + p.reference : ''}`), h('b', shopPrice(p.amount))))) : null,
    ] : null,
    s.statements.length ? [
      h('h2.section-head', 'Commission statements'),
      h('p.muted', 'Payments went to your own Paystack account. This is TradeCity’s commission on them, month by month.'),
      h('ul.lines', s.statements.map(st => h('li', h('span', st.period, ' ', h('span.chip', { 'aria-label': 'Statement status' }, { open: 'Open', invoiced: 'Invoiced', paid: 'Paid' }[st.status] ?? st.status)), h('b', shopPrice(st.amount))))),
    ] : null,
    info.store.payoutMode === 'split' ? h('p.muted', { style: 'margin-top:14px' }, 'Paystack settles your share straight to your account, usually the next working day.') : null);
}

start().catch(error => { clear(app, h('section.signin.board', h('h1', 'Something went wrong'), h('p', error.message), h('button.primary', { onclick: () => location.reload() }, 'Try again'))); });
