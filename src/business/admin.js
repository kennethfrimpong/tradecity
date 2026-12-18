import {wooEditor} from './woo.js';
import { kitchen } from './test-kitchen.js';
import { adPlacements } from './ad-placements.js';
import { engagement } from './engagement.js';
// TradeCity admin: onboarding vendors by hand into shops in the street, how each gets paid,
// every order, money owed both ways, and the (closed) vendor applications.
import './business.css';
import '../ui-system.css';
import { themeLabel } from '../ui-theme.js';
import { tradeCityMark } from '../tradecity-mark.js';
import './admin.css';
import { api, ask, busy, shopPrice, clear, clock, field, forInput, h, sheet, STATUS, statusChip, toast, toPesewas, signInBrand, signInCard } from './kit.js';
import { openButton, overview, pagination, people, rowLink, search, section, select, system, table } from './operations.js';
import { rooms } from './rooms.js';
import {homepageEditor} from './homepage.js';
import { platformFeatures } from './features.js';
import { voiceModeration } from './voice-moderation.js';

const app = document.getElementById('app');
document.body.classList.add('admin-studio');
const main = h('main.ops-main', { id: 'ops-main' });
const MODE_LABEL = { managed: 'TradeCity collects', split: 'Split (subaccount)', own: 'Own Paystack' };
const pages = {
  overview: ['Overview', '▤', 'Commerce activity, queues and service health.'],
  audience: ['Audience', '◉', 'Where people enter the city and what they do during their visit.'],
  people: ['People', '◎', 'Commerce accounts, store access and open sessions.'],
  woo: ['WooCommerce', '▣', 'Connect a merchant, check inventory and publish a collection.'],
  homepage: ['Homepage', '▤', 'Choose the storefronts and activities visitors see worldwide or in one country.'],
  features: ['Features', '◇', 'Set feature availability and messages shown to players.'],
  rooms: ['Rooms', '▧', 'Inspect live rosters, moderate connections and plan room capacity.'],
  voice: ['Voice safety', '◉', 'Review voice reports and appeals, and manage the vendor voice pilot.'],
  ads: ['Ads', '▱', 'Manage game sponsorships and street ad boards.'],
  analytics: ['Analytics', '▥', 'See store visits, counter activity and ad-board impressions.'],
  stores: ['Stores', '▦', 'Vendor onboarding, shop assignments and storefront status.'],
  orders: ['Orders', '□', 'Track fulfilment, payment and refund status across stores.'],
  money: ['Money', '$', 'Review vendor balances, payouts and commission statements.'],
  applications: ['Applications', '◇', 'Review requests to open a TradeCity store.'],
  system: ['System', '◈', 'Service availability and multiplayer server metrics.'],
};
let me, tab = 'overview', view, vendors = [], slots = null, days = 7;
let peopleFilter = { page: 1 }, storeFilter = { q: '', status: '' }, orderFilter = { page: 1 };

async function start() {
  me = await api('/auth/me');
  if (!me.user && me.preview) return clear(app, h('section.signin.board', signInBrand(), h('h1', 'Open TradeCity Studio'),
    h('p', 'Start a private admin session from this Mac to access the preview workspace.'),
    h('code.copy', 'node tools/open-preview-admin.mjs <your-email>')));
  if (!me.user) return signInCard(app, { title: 'TradeCity admin', intro: 'Sign in with your admin phone number or email.', onSignedIn: start });
  if (!me.user.isAdmin) return clear(app, h('section.signin.board', signInBrand(), h('h1', 'Admin access required'), h('p', 'Sign in with an administrator account.'),
    h('button.secondary', { onclick: signOut }, 'Sign out')));
  pages.bookings=['Enquiries','▦','Follow up on store and ad enquiries.'];
  pages.usernames=['Usernames','@','Reserve names and prevent impersonation.'];
  pages.sms=['Order SMS','✉','Manage Ghana order updates.'];
  if(me.preview)pages.kitchen=['Test kitchen','◷','Simulated orders only. Accept, prepare and hand off each ticket.'];
  const nav = key => h('a.ops-nav-link', { href: `#${key}`, dataset: { tab: key }, onclick: event => {
    event.preventDefault(); go(key);
  } }, h('span.ops-nav-icon', { 'aria-hidden': 'true' }, pages[key][1]), pages[key][0]);
  const signedIn = me.user.email ?? me.user.phone;
  const brand = h('a.ops-brand', { href: '#overview', onclick: event => { event.preventDefault(); go('overview'); } },
    h('img.ops-brand-mark', { src: tradeCityMark, alt: '', width: 35, height: 35 }), h('span', 'TradeCity', h('small', 'Studio')));
  const sidebar = h('aside.ops-sidebar', h('div.ops-sidebar-head', brand,
    h('button.ops-mobile-nav', { type: 'button', 'aria-controls': 'ops-navigation', 'aria-expanded': 'false',
      onclick: event => {
        const button = event.currentTarget;
        button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'));
      } }, 'Sections')),
  h('nav.ops-nav', { id: 'ops-navigation', 'aria-label': 'Studio navigation' }, nav('overview'),
    h('div.ops-nav-group', h('span', 'Platform'), nav('audience'), nav('people'), nav('usernames'), nav('rooms'), nav('voice'), nav('features'), nav('system')),
    h('div.ops-nav-group', h('span', 'Commerce'), nav('stores'), nav('analytics'), nav('homepage'), nav('woo'), nav('ads'), nav('bookings'), nav('sms'), nav('orders'), me.preview?nav('kitchen'):null, nav('money'), nav('applications'))),
  h('footer.ops-account', h('span.ops-avatar', { 'aria-hidden': 'true' }, (me.user.name ?? signedIn).slice(0, 2).toUpperCase()),
    h('div', h('strong', 'Administrator'), h('small', { title: signedIn }, signedIn))));
  const topbar = h('header.ops-topbar',
    h('span.ops-environment', h('i', { 'aria-hidden': 'true' }), me.preview ? 'Friends preview' : 'Commerce'),
    h('span.ops-test-label', me.preview ? 'Test payments' : ''),
    h('button.ops-theme', { type: 'button', dataset: { themeCycle: '' }, 'aria-label': `Appearance: ${themeLabel()}` }, 'Appearance ', h('b', themeLabel())),
    h('button.ops-signout', { type: 'button', onclick: signOut }, 'Sign out'));
  clear(app, h('a.ops-skip', { href: '#ops-main' }, 'Skip to content'), h('div.ops-shell', sidebar, h('div.ops-workspace-body', topbar, main)));
  sidebar.addEventListener('keydown', event => {
    const toggle = sidebar.querySelector('.ops-mobile-nav[aria-expanded="true"]');
    if (event.key !== 'Escape' || !toggle) return;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.focus();
  });
  window.addEventListener('hashchange', () => { if (location.hash !== '#ops-main') show(sectionFromLocation()); });
  show(sectionFromLocation());
}
async function signOut() {
  if (me.cloudflareAccess) { location.assign('/cdn-cgi/access/logout'); return; }
  await api('/auth/signout', { method: 'POST' });
  location.reload();
}
function sectionFromLocation() {
  const page = location.hash.slice(1);
  return page === 'vendors' ? 'stores' : Object.hasOwn(pages, page) ? page : 'overview';
}
function go(next, filter) {
  if (next === 'orders') orderFilter = { page: 1, ...filter };
  if (location.hash !== `#${next}`) history.pushState(null, '', `#${next}`);
  show(next, true);
}
function show(next, moveFocus = false) {
  tab = next;
  app.querySelector('.ops-mobile-nav')?.setAttribute('aria-expanded', 'false');
  for (const item of app.querySelectorAll('.ops-nav-link')) item.setAttribute('aria-current', item.dataset.tab === tab ? 'page' : 'false');
  const target = h('div.ops-view', h('div.ops-loading', { role: 'status' }, 'Loading…'));
  view = target;
  const title = h('h1', { tabIndex: -1 }, pages[tab][0]);
  const refreshButton=h('button.secondary',{type:'button',onclick:tab==='audience'?undefined:()=>show(tab)},'Refresh');
  clear(main, h('div.ops-page-head', h('div', title, h('p', pages[tab][2])),
    h('div.ops-page-actions', ['overview', 'analytics'].includes(tab) ? select('Reporting period', days, [[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days']], value => {
      days = Number(value); show(tab);
    }) : null, refreshButton)), target);
  if (moveFocus) { window.scrollTo(0, 0); title.focus({ preventScroll: true }); }
  const loaders = {
    overview: () => overview(target, { days, go, openOrder }),
    audience: async () => (await import('./audience.js')).audience(target,refreshButton),
    people: () => people(target, peopleFilter, { openOrder, openStore: openVendor }),
    rooms: () => rooms(target),
    voice: () => voiceModeration(target),
    woo: async () => wooEditor(target,await shopSlots()),
    homepage: () => homepageEditor(target),
    features: () => platformFeatures(target),
    stores: () => vendorsTab(target),
    analytics: () => engagement(target, days),
    ads: () => adPlacements(target),
    bookings: async () => (await import('./launch.js')).inbox(target),
    usernames: async () => (await import('./usernames.js')).usernames(target),
    sms: async () => (await import('./launch.js')).smsSettings(target),
    orders: () => ordersTab(target),
    kitchen: () => kitchen(target,openOrder),
    money: () => moneyTab(target),
    applications: () => applicationsTab(target),
    system: () => system(target),
  };
  loaders[tab]().catch(error => clear(target, h('p.empty', { role: 'alert' }, error.message),
    h('button.secondary', { onclick: () => show(next) }, 'Try again')));
}

// The shops in the street a vendor can take over: every place in the game with a catalogue.
async function shopSlots() {
  if (slots) return slots;
  const { places } = await import('../district.js');
  const seen = new Set();
  slots = places.filter(p => p.products?.length && !seen.has(p.id) && seen.add(p.id))
    .map(p => ({ id: p.id, name: p.name, category: p.category, location: p.location })).sort((a, b) => a.name.localeCompare(b.name));
  return slots;
}
async function slotSelect(current, vendorId, country) {
  const taken = new Map();
  const options=await shopSlots();
  const field=h('select');
  function draw(value){
    taken.clear();
    for(const v of vendors)if(v.id!==vendorId&&v.slot_id&&(v.market_country||'')===country.value)taken.set(v.slot_id,v.display_name);
    if(country.value)for(const id of ['ama','skin-gourmet'])taken.set(id,'Branded interior · worldwide only');
    clear(field,h('option',{value:''},'Unassigned'),options.map(s=>h('option',{
      value:s.id,selected:s.id===value&&!taken.has(s.id),disabled:taken.has(s.id)
    },[s.name,s.category,s.location,taken.get(s.id)].filter(Boolean).join(' · '))));
    field.required=!!country.value;
  }
  draw(current);
  country.onchange=()=>draw(field.value);
  return field;
}
async function marketSelect(current){
  const countries=Object.values((await import('../../commerce/src/regions.json')).default).flat();
  const names=new Intl.DisplayNames(['en'],{type:'region'});
  return h('select',h('option',{value:''},'Worldwide fallback'),
    countries.sort((a,b)=>names.of(a).localeCompare(names.of(b))).map(code=>h('option',{value:code,selected:current===code},names.of(code))));
}
const slotName = id => slots?.find(s => s.id === id)?.name ?? id;

// ── Vendors ────────────────────────────────────────────────────────────────────────────────
async function vendorsTab(target = view) {
  ({ vendors } = await api('/admin/vendors'));
  await shopSlots();
  function render() {
    const { q, status } = storeFilter;
    const matching = vendors.filter(v => (!status || v.status === status) &&
      [v.display_name, v.business_name, v.category, slotName(v.slot_id)].some(value => value?.toLowerCase().includes(q.toLowerCase())));
    const filters = h('div.ops-table-toolbar', search('Find a store or shop', q, value => { storeFilter.q = value; render(); }),
      select('Store status', status, [['', 'All statuses'], ['live', 'Live'], ['draft', 'Draft'], ['paused', 'Paused']], value => { storeFilter.status = value; render(); }));
    clear(target, section('Store directory', h('button.primary', { onclick: newVendor }, 'Onboard vendor'), filters,
      table('Store directory', ['Store', 'Status', 'Shop assignment', 'Products', 'Orders', 'Payout'], matching.map(v => [
        rowLink(v.display_name, () => openVendor(v.id)), statusChip(v.status), v.slot_id?(slotName(v.slot_id)+' · '+(v.market_country||'World')):'Unassigned', v.products, v.orders,
        payoutReady(v) ? MODE_LABEL[v.payout_mode] : 'Setup needed',
      ]), 'No stores match these filters.')));
  }
  render();
}
const payoutReady = v => v.payout_mode === 'managed' ? Boolean(v.payout_details) : v.payout_mode === 'split' ? Boolean(v.paystack_subaccount) : v.has_own_key;

function vendorForm(v = {}) {
  const f = {
    businessName: h('input', { type: 'text', value: v.business_name ?? '', required: true, maxLength: 120, placeholder: 'Registered business name' }),
    displayName: h('input', { type: 'text', value: v.display_name ?? '', required: true, maxLength: 40, placeholder: 'Name on the shop sign' }),
    tagline: h('input', { type: 'text', value: v.tagline ?? '', maxLength: 80 }),
    category: h('input', { type: 'text', value: v.category ?? '', maxLength: 60 }),
    contactPhone: h('input', { type: 'tel', value: v.contact_phone ?? '' }),
    contactEmail: h('input', { type: 'email', value: v.contact_email ?? '' }),
    commission: h('input', { type: 'number', min: 0, max: 50, step: .5, value: (v.commission_bps ?? 1000) / 100 }),
    feeBearer: h('select', h('option', { value: 'vendor', selected: v.fee_bearer !== 'tradecity' }, 'Vendor pays Paystack’s fee'), h('option', { value: 'tradecity', selected: v.fee_bearer === 'tradecity' }, 'TradeCity pays Paystack’s fee')),
  };
  const values = () => ({
    businessName: f.businessName.value, displayName: f.displayName.value, tagline: f.tagline.value || null, category: f.category.value || null,
    contactPhone: f.contactPhone.value || null, contactEmail: f.contactEmail.value || null,
    commissionBps: Math.round(Number(f.commission.value) * 100), feeBearer: f.feeBearer.value,
  });
  const fields = [h('div.grid2', field('Business name', f.businessName), field('Sign name', f.displayName)),
    h('div.grid2', field('Tagline', f.tagline), field('Category', f.category)),
    h('div.grid2', field('Contact phone', f.contactPhone), field('Contact email', f.contactEmail)),
    h('div.grid2', field('Commission (%)', f.commission, 'Of goods, not delivery'), field('Paystack fee', f.feeBearer))];
  return { fields, values };
}

async function newVendor() {
  const { fields, values } = vendorForm();
  const market=await marketSelect();
  const slot = await slotSelect(null,null,market);
  const owner = h('input', { type: 'text', required: true, placeholder: '024 123 4567 or owner@example.com' });
  const save = h('button.primary', { type: 'submit' }, me.preview ? 'Create preview vendor' : 'Create and invite owner');
  const dialog = sheet('Onboard a vendor', h('form.stack', { onsubmit: async e => {
    e.preventDefault();
    await busy(save, async () => {
      const r = await api('/admin/vendors', { method: 'POST', body: { ...values(), market:market.value||null, slot: slot.value || null, owner: owner.value } });
      dialog.close(); toast(me.preview ? 'Preview vendor created.' : 'Vendor created and the owner invited.'); show(tab); openVendor(r.id);
    });
  } }, fields, field('Storefront audience',market,'A live local shop takes priority over the worldwide shop. Delivery areas are separate.'),field('Shop in the street', slot), field('Owner', owner, me.preview ? 'This sets the account on the test store.' : 'They get a text or email inviting them to sign in at vendor.html.'),
    h('p.muted', 'The store starts as a draft. Set up payouts next, then take it live once it has products.'), h('div.actions', save)));
}

async function openVendor(vendorId) {
  const body = h('div');
  const dialog = sheet('Vendor', body);
  async function draw() {
    ({ vendors } = await api('/admin/vendors'));
    const v = vendors.find(x => x.id === vendorId);
    if (!v) return dialog.close();
    dialog.querySelector('header h2').textContent = v.display_name;
    const { fields, values } = vendorForm(v);
    const market=await marketSelect(v.market_country);
    const slot = await slotSelect(v.slot_id, v.id,market);
    const save = h('button.secondary', { type: 'submit' }, 'Save details');
    const setStatus = status => h(`button.${status === 'live' ? 'primary' : 'secondary'}`, { disabled: v.status === status, onclick: async e => busy(e.currentTarget, async () => {
      await api(`/admin/vendors/${v.id}`, { method: 'PATCH', body: { status } }); toast(`${v.display_name} is ${status}.`); await draw(); show(tab);
    }).catch(() => {}) }, { live: 'Go live', paused: 'Pause', draft: 'Back to draft' }[status]);
    clear(body,
      h('div.row', { style: 'display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:14px' }, statusChip(v.status),
        h('a.link', { href: `/vendor.html?vendor=${v.id}`, target: '_blank' }, 'Open their dashboard ↗')),
      h('div.actions', setStatus('live'), setStatus('paused'), setStatus('draft')),
      h('h3', { style: 'margin-top:20px' }, 'Getting paid'), payoutSection(v, draw),
      h('h3', { style: 'margin-top:20px' }, 'Details'),
      h('form.stack', { onsubmit: async e => {
        e.preventDefault();
        await busy(save, async () => { await api(`/admin/vendors/${v.id}`, { method: 'PATCH', body: { ...values(), market:market.value||null, slot: slot.value || null } }); toast('Saved.'); await draw(); show(tab); });
      } }, fields, field('Storefront audience',market,'A live local shop takes priority over the worldwide shop. Delivery areas are separate.'),field('Shop in the street', slot), h('div', save)),
      h('h3', { style: 'margin-top:20px' }, 'Team'),
      h('ul.lines', v.members.map(m => h('li', h('span', m.phone ?? m.email), h('span', m.role)))));
  }
  try { await draw(); } catch (error) { toast(error.message, 'error'); dialog.close(); }
}

// One of three ways a vendor is paid: TradeCity collects and pays out (managed), Paystack
// splits each payment to their account (split), or their own Paystack account (own).
function payoutSection(v, redraw) {
  const box = h('div.stack');
  const current = h('p', payoutReady(v) ? [h('b', MODE_LABEL[v.payout_mode]), ' · ', describe(v)] : h('span.muted', 'Not set up yet — the store can’t go live until it is.'));
  let mode = v.payout_mode;
  const seg = h('div.segmented', { role: 'group' }, Object.entries(MODE_LABEL).map(([key, label]) =>
    h('button', { type: 'button', 'aria-pressed': String(mode === key), onclick: e => { mode = key; for (const b of seg.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); form(); } }, label)));
  const area = h('div.stack');
  const put = async (button, body, done) => busy(button, async () => {
    const r = await api(`/admin/vendors/${v.id}/payout`, { method: 'PUT', body });
    toast(done(r)); await redraw(); show(tab);
  }).catch(() => {});

  function form() {
    if (mode === 'managed') {
      const d = v.payout_details ?? {};
      const method = h('select', h('option', { value: 'momo', selected: d.method !== 'bank' }, 'Mobile money'), h('option', { value: 'bank', selected: d.method === 'bank' }, 'Bank account'));
      const provider = h('input', { type: 'text', value: d.provider ?? '', placeholder: 'MTN, Telecel, AT, or the bank' });
      const accountName = h('input', { type: 'text', value: d.accountName ?? '' });
      const accountNumber = h('input', { type: 'text', value: d.accountNumber ?? '' });
      const save = h('button.secondary', { type: 'button', onclick: () => put(save, { mode, method: method.value, provider: provider.value, accountName: accountName.value, accountNumber: accountNumber.value }, () => 'Payout details saved.') }, 'Save');
      clear(area, h('p.muted', 'TradeCity’s Paystack takes the payment; you pay the vendor out and record it under Money.'),
        h('div.grid2', field('Pay by', method), field('Provider', provider)), h('div.grid2', field('Account name', accountName), field('Number', accountNumber)), h('div', save));
    } else if (mode === 'split') {
      const type = h('select', h('option', { value: 'mobile_money' }, 'Mobile money'), h('option', { value: 'ghipss' }, 'Bank'));
      const bank = h('select', h('option', { value: '' }, 'Loading…'));
      const number = h('input', { type: 'text', placeholder: 'Account or MoMo number' });
      const name = h('p.muted');
      const load = async () => {
        try { const { banks } = await api(`/admin/paystack/banks?type=${type.value}`); clear(bank, banks.map(b => h('option', { value: b.code }, b.name))); }
        catch (error) { clear(bank, h('option', { value: '' }, 'Couldn’t load')); name.textContent = error.message; }
      };
      type.onchange = load; load();
      const check = h('button.secondary', { type: 'button', onclick: async () => busy(check, async () => {
        const r = await api(`/admin/paystack/resolve?bank=${encodeURIComponent(bank.value)}&account=${encodeURIComponent(number.value)}`);
        name.textContent = `Paystack says this account belongs to: ${r.accountName}`; create.disabled = false;
      }).catch(() => {}) }, 'Check name');
      const create = h('button.primary', { type: 'button', disabled: true, onclick: () => put(create, { mode, bankCode: bank.value, accountNumber: number.value }, r => `Subaccount ${r.subaccount} created for ${r.accountName}.`) }, 'Create subaccount');
      number.oninput = () => { create.disabled = true; name.textContent = ''; };
      clear(area, h('p.muted', 'Paystack settles the vendor’s share to this account automatically; TradeCity’s commission is taken at payment.'),
        h('div.grid2', field('Type', type), field('Provider', bank)), field('Number', number), name, h('div.actions', check, create));
    } else {
      const pk = h('input', { type: 'text', value: v.own_public_key ?? '', placeholder: 'pk_test_…', autocomplete: 'off' });
      const sk = h('input', { type: 'password', placeholder: v.has_own_key ? 'Stored — enter again to replace' : 'sk_test_…', autocomplete: 'off' });
      const save = h('button.secondary', { type: 'button', onclick: () => put(save, { mode, publicKey: pk.value.trim(), secretKey: sk.value.trim() }, r => { sk.value = ''; return `Keys checked and stored. Webhook: ${r.webhookUrl}`; }) }, 'Check and save keys');
      clear(area, h('p.muted', 'Payments go into the vendor’s own Paystack account. The secret key is stored encrypted. TradeCity’s commission goes on a monthly statement.'),
        field('Public key', pk), field('Secret key', sk), h('div', save));
    }
  }
  form();
  return clear(box, current, seg, area);
}
function describe(v) {
  if (v.payout_mode === 'managed') { const d = v.payout_details; return `${d.provider} ${d.accountNumber} (${d.accountName})`; }
  if (v.payout_mode === 'split') return `Subaccount ${v.paystack_subaccount}`;
  return `Key ${v.own_public_key?.slice(0, 12)}…`;
}

// ── Orders ─────────────────────────────────────────────────────────────────────────────────
async function ordersTab(target) {
  ({ vendors } = await api('/admin/vendors'));
  const results = h('div', h('p.ops-loading', 'Loading orders…'));
  let revision = 0;
  function apply(update) { Object.assign(orderFilter, { page: 1 }, update); void render(); }
  async function render() {
    const request = ++revision;
    const q = new URLSearchParams(Object.entries(orderFilter).filter(([, v]) => v));
    results.setAttribute('aria-busy', 'true');
    try {
      const result = await api(`/admin/orders?${q}`);
      if (request !== revision) return;
      clear(results, table('Order directory', ['Order', 'Store', 'Status', 'Fulfilment', 'Total', 'Commission', 'Placed'], result.orders.map(o => [
        rowLink(o.code, () => openOrder(o.code)), o.store,
        h('div.ops-cell-stack', statusChip(o.status), o.refund ? h('small.muted', `Refund ${o.refund}`) : null),
        o.fulfilment === 'pickup' ? 'Pickup' : 'Delivery', shopPrice(o.total), shopPrice(o.commission), clock(o.createdAt),
      ]), 'No orders match these filters.'), pagination(result, result.orders.length, page => apply({ page })));
    } catch (error) {
      if (request === revision) clear(results, h('p.empty', { role: 'alert' }, error.message));
    } finally { if (request === revision) results.setAttribute('aria-busy', 'false'); }
  }
  clear(target, h('section.ops-panel', h('div.ops-table-toolbar',
    search('Find an order or store', orderFilter.q, q => apply({ q })),
    select('Order status', orderFilter.status ?? '', [['', 'Current orders'], ['all', 'All statuses'], ...Object.entries(STATUS)], status => apply({ status })),
    select('Store', orderFilter.vendor ?? '', [['', 'All stores'], ...vendors.map(v => [v.id, v.display_name])], vendor => apply({ vendor })),
    select('Refund status', orderFilter.refund ?? '', [['', 'Any refund status'], ['failed', 'Failed refunds'], ['pending', 'Pending refunds']], refund => apply({ refund }))), results));
  await render();
}

async function openOrder(code) {
  const body = h('div');
  const dialog = sheet(`Order ${code}`, body);
  async function draw() {
    const { order: o } = await api(`/admin/orders/${code}`);
    const move = (to, label, kind = 'secondary') => h(`button.${kind}`, { onclick: async e => {
      const button = e.currentTarget;
      const note = ['declined', 'cancelled'].includes(to) ? await ask(label, 'Reason (the shopper is refunded in full)', label) : undefined;
      if (note === null) return;
      await busy(button, async () => {
        const r = await api(`/admin/orders/${code}/status`, { method: 'POST', body: { to, note: note || undefined } });
        toast(r.refunded === false ? 'Moved, but the refund failed — retry it.' : `Order ${STATUS[r.status].toLowerCase()}.`, r.refunded === false ? 'error' : 'ok');
        await draw(); show(tab);
      }).catch(() => {});
    } }, label);
    const actions = {
      paid: [move('accepted', 'Accept for the store'), move('declined', 'Decline', 'danger'), move('cancelled', 'Cancel', 'danger')],
      accepted: [move(o.fulfilment === 'pickup' ? 'ready' : 'out_for_delivery', o.fulfilment === 'pickup' ? 'Ready' : 'Out for delivery'), move('cancelled', 'Cancel', 'danger')],
      ready: [move('completed', 'Completed')], out_for_delivery: [move('completed', 'Completed')],
    }[o.status] ?? [];
    if (['declined', 'cancelled'].includes(o.status) && o.refund !== 'processed' && o.refund !== 'pending')
      actions.push(h('button.primary', { onclick: async e => busy(e.currentTarget, async () => {
        const r = await api(`/admin/orders/${code}/refund`, { method: 'POST' }); toast(r.refunded ? 'Refund sent.' : 'Refund failed again.', r.refunded ? 'ok' : 'error'); await draw(); show(tab);
      }).catch(() => {}) }, 'Retry refund'));
    clear(body,
      h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:12px' }, statusChip(o.status), h('small.muted', `${o.store} · ${MODE_LABEL[o.payoutMode]}`)),
      h('ul.lines', o.items.map(i => h('li', h('span', `${i.qty} × ${i.name}`), h('span', shopPrice(i.price * i.qty)))),
        o.deliveryFee ? h('li', h('span', `Delivery · ${o.zone}`), h('span', shopPrice(o.deliveryFee))) : null,
        h('li.total', h('span', 'Total'), h('span', shopPrice(o.total)))),
      h('p.muted', { style: 'margin-top:8px' }, `Commission ${shopPrice(o.commission)} · Paystack fee ${shopPrice(o.fees)} · vendor ${shopPrice(o.vendorShare)}${o.refund ? ` · refund ${o.refund}` : ''}`),
      h('div.contact', h('b', o.fulfilment === 'pickup' ? 'Pickup' : `Delivery to ${o.zone}`), o.address ? h('span', o.address) : null,
        h('span', [o.shopper.name, o.shopper.phone ?? o.shopper.email].filter(Boolean).join(' · ')), h('span', 'Contact: ', h('a', { href: `tel:${o.contactPhone}` }, o.contactPhone)),
        o.note ? h('span', h('i', `“${o.note}”`)) : null),
      actions.length ? h('div.actions', actions) : null,
      h('h3', { style: 'margin-top:18px' }, 'History'),
      h('ol.timeline', o.events.map(e => h('li', h('b', STATUS[e.status] ?? e.status), ` · ${e.actor} · `, h('small.muted', clock(e.at)), e.note ? h('div', h('small', e.note)) : null))));
  }
  try { await draw(); } catch (error) { toast(error.message, 'error'); dialog.close(); }
}

// ── Money ──────────────────────────────────────────────────────────────────────────────────
async function moneyTab(target) {
  const [{balances},digital]=await Promise.all([api('/admin/balances'),api('/admin/digital-sales').catch(()=>null)]);
  const owed = balances.filter(b => b.payoutMode === 'managed'), due = balances.filter(b => b.payoutMode === 'own');
  const stat = (label, value) => h('div.stat', h('small', label), h('b', value));
  clear(target,
    h('div.stats', stat('Owed to managed vendors', shopPrice(owed.reduce((s, b) => s + b.owed, 0))), stat('Commission due from own-Paystack vendors', shopPrice(due.reduce((s, b) => s + b.commissionDue, 0)))),
    section('TradeCity digital sales · Paystack',null,digital?[
      h('div.stats',stat('Pets and transport',digital.items?'Enabled':'Off'),stat('Private rooms',digital.hosting?'Enabled':'Off'),
        stat('Sales before fees',shopPrice(digital.rows.reduce((sum,row)=>sum+row.gross,0)))),
      h('p.muted','Checkouts started in the last 30 days. Paid sales exclude refunds. Provider settlement is tracked separately.'),
      ...digital.rows.filter(r=>r.review).map(r=>h('p',r.product+' · '+r.review+' refund(s) need review in Paystack. Sales may be overstated.')),
      table('Digital sales',['Product','Started','Paid','Refunds','Sales'],digital.rows.map(r=>[r.product,String(r.started),String(r.paid),String(r.refunded),shopPrice(r.gross)]),'No digital checkouts started in the last 30 days.')
    ]:h('p.muted','Digital sales data is temporarily unavailable.')),
    section('Managed vendor balances', null, table('Managed vendor balances', ['Vendor', 'Payout method', 'Owed'], owed.map(b => [
      rowLink(b.name, () => vendorMoney(b)), b.payoutDetails?.provider ?? 'Setup needed', shopPrice(b.owed),
    ]), 'No managed vendors.')),
    section('Commission statements', null, table('Commission statements', ['Vendor', 'Commission due'], due.map(b => [
      rowLink(b.name, () => vendorMoney(b)), shopPrice(b.commissionDue),
    ]), 'No vendors with their own Paystack account.')));
}

async function vendorMoney(b) {
  const body = h('div');
  const dialog = sheet(b.name, body);
  async function draw() {
    const s = await api(`/admin/vendors/${b.id}/sales`);
    const parts = [h('p', `${s.orders} orders · shoppers paid ${shopPrice(s.gross)} · commission ${shopPrice(s.commission)}`)];
    if (b.payoutMode === 'managed') {
      const amount = h('input', { type: 'text', inputMode: 'decimal', value: forInput(Math.max(0, s.managed.owed)) });
      const method = h('select', ['momo', 'bank', 'cash'].map(m => h('option', { value: m, selected: m === (b.payoutDetails?.method ?? 'momo') }, m)));
      const reference = h('input', { type: 'text', placeholder: 'Transaction ID' });
      const save = h('button.primary', { type: 'submit' }, 'Record payout');
      parts.push(h('p', h('b', `Owed now: ${shopPrice(s.managed.owed)}`), ` (earned ${shopPrice(s.managed.earned)}, paid ${shopPrice(s.managed.paidOut)})`),
        h('form.stack', { onsubmit: async e => {
          e.preventDefault();
          const pesewas = toPesewas(amount.value);
          if (!pesewas) return toast('Enter the amount you sent.', 'error');
          await busy(save, async () => { await api(`/admin/vendors/${b.id}/payouts`, { method: 'POST', body: { amount: pesewas, method: method.value, reference: reference.value || undefined } }); toast('Payout recorded.'); await draw(); show(tab); }).catch(() => {});
        } }, h('p.muted', 'Send the money first (MoMo or bank), then record it here.'), h('div.grid2', field('Amount sent (GHS)', amount), field('Method', method)), field('Reference', reference), h('div', save)),
        s.managed.payouts.length ? h('ul.lines', { style: 'margin-top:12px' }, s.managed.payouts.map(p => h('li', h('span', `${clock(p.paidAt)} · ${p.method}${p.reference ? ' · ' + p.reference : ''}`), h('b', shopPrice(p.amount))))) : null);
    } else {
      parts.push(s.statements.length ? h('ul.lines', s.statements.map(st => h('li', h('span', h('b', st.period), ` · ${shopPrice(st.amount)}`),
        h('select', { 'aria-label': `Statement status for ${st.period}`, onchange: async e => busy(e.target, async () => { await api(`/admin/vendors/${b.id}/statements/${st.period}`, { method: 'PUT', body: { status: e.target.value } }); toast('Statement updated.'); show(tab); }).catch(() => {}) },
          ['open', 'invoiced', 'paid'].map(x => h('option', { value: x, selected: st.status === x }, x)))))) : h('p.empty', 'No sales yet.'));
    }
    clear(body, parts);
  }
  try { await draw(); } catch (error) { toast(error.message, 'error'); dialog.close(); }
}

// ── Applications ───────────────────────────────────────────────────────────────────────────
async function applicationsTab(target) {
  const { applications, open } = await api('/admin/applications');
  clear(target, section('Vendor applications', openButton('Store directory', () => go('stores')),
    h('p.ops-panel-note', open ? 'Applications are open.' : 'Applications are closed. You can onboard vendors from Stores.'),
    applications.length ? h('div.cards', { style: 'margin-top:14px' }, applications.map(a => h('div.card',
      h('div.row', h('strong', a.business_name), h('span.chip', a.status)),
      h('div.muted', [a.category, a.location, a.contact_phone, a.contact_email].filter(Boolean).join(' · ')),
      a.about ? h('p', a.about) : null,
      a.status === 'new' ? h('div.actions', ['approved', 'rejected'].map(status => h(`button.${status === 'approved' ? 'primary' : 'secondary'}`, { onclick: async e => busy(e.currentTarget, async () => {
        const result=await api(`/admin/applications/${a.id}`, { method: 'PATCH', body: { status } });
        show(tab);
        if(result.vendorId)openVendor(result.vendorId);
      }).catch(() => {}) }, status === 'approved' ? 'Approve & create draft' : 'Reject'))) : null))) : h('p.empty', 'No applications.')));
}

start().catch(error => { clear(app, h('section.signin.board', h('h1', 'Something went wrong'), h('p', error.message), h('button.primary', { onclick: () => location.reload() }, 'Try again'))); });
