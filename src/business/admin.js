// TradeCity admin: onboarding vendors by hand into shops in the street, how each gets paid,
// every order, money owed both ways, and the (closed) vendor applications.
import './business.css';
import { api, ask, busy, cedis, clear, clock, field, forInput, h, sheet, STATUS, statusChip, toast, toPesewas, signInCard } from './kit.js';

const app = document.getElementById('app');
const main = h('main');
const MODE_LABEL = { managed: 'TradeCity collects', split: 'Split (subaccount)', own: 'Own Paystack' };
let me, tab = 'vendors', vendors = [], slots = null;

async function start() {
  me = await api('/auth/me');
  if (!me.user) return signInCard(app, { title: 'TradeCity admin', intro: 'Sign in with your admin phone number or email.', onSignedIn: start });
  if (!me.user.isAdmin) return clear(app, h('section.signin.board', h('h1', 'Not an admin'), h('p', 'This account can’t use the admin console.'),
    h('button.secondary', { onclick: signOut }, 'Sign out')));
  const tabs = h('nav.tabs', { 'aria-label': 'Sections' }, [['vendors', 'Vendors'], ['orders', 'Orders'], ['money', 'Money'], ['applications', 'Applications']]
    .map(([key, label]) => h('button', { dataset: { tab: key }, onclick: () => show(key) }, label)));
  clear(app, h('header.topbar', h('span.mark', 'TRADECITY'), h('span.store', 'Admin'), h('button', { onclick: signOut }, 'Sign out')), tabs, main);
  show(tab);
}
async function signOut() { await api('/auth/signout', { method: 'POST' }); location.reload(); }
function show(next) {
  tab = next;
  for (const b of app.querySelectorAll('.tabs button')) b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false');
  ({ vendors: vendorsTab, orders: ordersTab, money: moneyTab, applications: applicationsTab })[tab]().catch(e => toast(e.message, 'error'));
}

// The shops in the street a vendor can take over: every place in the game with a catalogue.
async function shopSlots() {
  if (slots) return slots;
  const { places } = await import('../district.js');
  const seen = new Set();
  slots = places.filter(p => p.products?.length && !seen.has(p.id) && seen.add(p.id))
    .map(p => ({ id: p.id, name: p.name, category: p.category })).sort((a, b) => a.name.localeCompare(b.name));
  return slots;
}
async function slotSelect(current, vendorId) {
  const taken = new Map(vendors.filter(v => v.slot_id && v.id !== vendorId).map(v => [v.slot_id, v.display_name]));
  return h('select', h('option', { value: '' }, '— Not in the street yet —'), (await shopSlots()).map(s =>
    h('option', { value: s.id, selected: s.id === current, disabled: taken.has(s.id) }, `${s.name} · ${s.category}${taken.has(s.id) ? ` (${taken.get(s.id)})` : ''}`)));
}
const slotName = id => slots?.find(s => s.id === id)?.name ?? id;

// ── Vendors ────────────────────────────────────────────────────────────────────────────────
async function vendorsTab() {
  ({ vendors } = await api('/admin/vendors'));
  await shopSlots();
  clear(main,
    h('div.section-head', h('h2', 'Vendors'), h('button.primary', { onclick: newVendor }, '+ Onboard a vendor')),
    vendors.length ? h('div.cards', vendors.map(v => h('button.card', { onclick: () => openVendor(v.id) },
      h('div.row', h('strong', v.display_name), statusChip(v.status)),
      h('div.muted', v.slot_id ? `Shop: ${slotName(v.slot_id)}` : 'No shop yet'),
      h('small.muted', `${MODE_LABEL[v.payout_mode]}${payoutReady(v) ? '' : ' · not set up'} · ${v.commission_bps / 100}% · ${v.products} products · ${v.orders} orders`))))
      : h('p.empty', 'No vendors yet. Onboard the first one.'));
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
  const slot = await slotSelect(null);
  const owner = h('input', { type: 'text', required: true, placeholder: '024 123 4567 or owner@example.com' });
  const save = h('button.primary', { type: 'submit' }, 'Create and invite owner');
  const dialog = sheet('Onboard a vendor', h('form.stack', { onsubmit: async e => {
    e.preventDefault();
    await busy(save, async () => {
      const r = await api('/admin/vendors', { method: 'POST', body: { ...values(), slot: slot.value || null, owner: owner.value } });
      dialog.close(); toast('Vendor created and the owner invited.'); await vendorsTab(); openVendor(r.id);
    });
  } }, fields, field('Shop in the street', slot), field('Owner', owner, 'They get a text or email inviting them to sign in at vendor.html.'),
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
    const slot = await slotSelect(v.slot_id, v.id);
    const save = h('button.secondary', { type: 'submit' }, 'Save details');
    const setStatus = status => h(`button.${status === 'live' ? 'primary' : 'secondary'}`, { disabled: v.status === status, onclick: async e => busy(e.currentTarget, async () => {
      await api(`/admin/vendors/${v.id}`, { method: 'PATCH', body: { status } }); toast(`${v.display_name} is ${status}.`); await draw(); vendorsTab();
    }).catch(() => {}) }, { live: 'Go live', paused: 'Pause', draft: 'Back to draft' }[status]);
    clear(body,
      h('div.row', { style: 'display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:14px' }, statusChip(v.status),
        h('a.link', { href: `/vendor.html?vendor=${v.id}`, target: '_blank' }, 'Open their dashboard ↗')),
      h('div.actions', setStatus('live'), setStatus('paused'), setStatus('draft')),
      h('h3', { style: 'margin-top:20px' }, 'Getting paid'), payoutSection(v, draw),
      h('h3', { style: 'margin-top:20px' }, 'Details'),
      h('form.stack', { onsubmit: async e => {
        e.preventDefault();
        await busy(save, async () => { await api(`/admin/vendors/${v.id}`, { method: 'PATCH', body: { ...values(), slot: slot.value || null } }); toast('Saved.'); await draw(); vendorsTab(); });
      } }, fields, field('Shop in the street', slot), h('div', save)),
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
    toast(done(r)); await redraw(); vendorsTab();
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
let orderFilter = { status: '', vendor: '' };
async function ordersTab() {
  if (!vendors.length) ({ vendors } = await api('/admin/vendors'));
  const q = new URLSearchParams(Object.entries(orderFilter).filter(([, v]) => v));
  const { orders } = await api(`/admin/orders?${q}`);
  const status = h('select', { onchange: e => { orderFilter.status = e.target.value; ordersTab(); } },
    h('option', { value: '' }, 'All (not expired)'), Object.entries(STATUS).map(([k, l]) => h('option', { value: k, selected: orderFilter.status === k }, l)));
  const vendor = h('select', { onchange: e => { orderFilter.vendor = e.target.value; ordersTab(); } },
    h('option', { value: '' }, 'All stores'), vendors.map(v => h('option', { value: v.id, selected: String(v.id) === orderFilter.vendor }, v.display_name)));
  clear(main, h('div.section-head', h('h2', 'Orders'), h('div.actions', status, vendor)),
    orders.length ? h('div.scroll', h('table.table',
      h('thead', h('tr', ['Order', 'Store', 'Status', 'Total', 'Commission', 'Placed'].map(t => h('th', t)))),
      h('tbody', orders.map(o => h('tr.click', { onclick: () => openOrder(o.code) },
        h('td', h('strong', o.code)), h('td', o.store), h('td', statusChip(o.status), o.refund && o.refund !== 'processed' ? h('small.muted', ` refund ${o.refund}`) : null),
        h('td', cedis(o.total)), h('td', cedis(o.commission)), h('td', clock(o.createdAt)))))))
      : h('p.empty', 'No orders match.'));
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
        await draw(); ordersTab();
      }).catch(() => {});
    } }, label);
    const actions = {
      paid: [move('accepted', 'Accept for the store'), move('declined', 'Decline', 'danger'), move('cancelled', 'Cancel', 'danger')],
      accepted: [move(o.fulfilment === 'pickup' ? 'ready' : 'out_for_delivery', o.fulfilment === 'pickup' ? 'Ready' : 'Out for delivery'), move('cancelled', 'Cancel', 'danger')],
      ready: [move('completed', 'Completed')], out_for_delivery: [move('completed', 'Completed')],
    }[o.status] ?? [];
    if (['declined', 'cancelled'].includes(o.status) && o.refund !== 'processed' && o.refund !== 'pending')
      actions.push(h('button.primary', { onclick: async e => busy(e.currentTarget, async () => {
        const r = await api(`/admin/orders/${code}/refund`, { method: 'POST' }); toast(r.refunded ? 'Refund sent.' : 'Refund failed again.', r.refunded ? 'ok' : 'error'); await draw(); ordersTab();
      }).catch(() => {}) }, 'Retry refund'));
    clear(body,
      h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:12px' }, statusChip(o.status), h('small.muted', `${o.store} · ${MODE_LABEL[o.payoutMode]}`)),
      h('ul.lines', o.items.map(i => h('li', h('span', `${i.qty} × ${i.name}`), h('span', cedis(i.price * i.qty)))),
        o.deliveryFee ? h('li', h('span', `Delivery · ${o.zone}`), h('span', cedis(o.deliveryFee))) : null,
        h('li.total', h('span', 'Total'), h('span', cedis(o.total)))),
      h('p.muted', { style: 'margin-top:8px' }, `Commission ${cedis(o.commission)} · Paystack fee ${cedis(o.fees)} · vendor ${cedis(o.vendorShare)}${o.refund ? ` · refund ${o.refund}` : ''}`),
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
async function moneyTab() {
  const { balances } = await api('/admin/balances');
  const owed = balances.filter(b => b.payoutMode === 'managed'), due = balances.filter(b => b.payoutMode === 'own');
  const stat = (label, value) => h('div.stat', h('small', label), h('b', value));
  clear(main,
    h('h2', 'Money'),
    h('div.stats', stat('Owed to managed vendors', cedis(owed.reduce((s, b) => s + b.owed, 0))), stat('Commission due from own-Paystack vendors', cedis(due.reduce((s, b) => s + b.commissionDue, 0)))),
    h('h2.section-head', 'TradeCity pays these vendors'),
    owed.length ? h('div.cards', owed.map(b => h('button.card', { onclick: () => vendorMoney(b) },
      h('div.row', h('strong', b.name), h('b', cedis(b.owed))),
      h('small.muted', b.payoutDetails ? `${b.payoutDetails.provider} ${b.payoutDetails.accountNumber} · ${b.payoutDetails.accountName}` : 'No payout details')))) : h('p.empty', 'No managed vendors.'),
    h('h2.section-head', 'These vendors owe TradeCity commission'),
    due.length ? h('div.cards', due.map(b => h('button.card', { onclick: () => vendorMoney(b) }, h('div.row', h('strong', b.name), h('b', cedis(b.commissionDue))), h('small.muted', 'Monthly statements')))) : h('p.empty', 'No own-Paystack vendors.'),
    h('p.muted', { style: 'margin-top:14px' }, 'Split vendors are settled by Paystack directly, so nothing is owed either way.'));
}

async function vendorMoney(b) {
  const body = h('div');
  const dialog = sheet(b.name, body);
  async function draw() {
    const s = await api(`/admin/vendors/${b.id}/sales`);
    const parts = [h('p', `${s.orders} orders · shoppers paid ${cedis(s.gross)} · commission ${cedis(s.commission)}`)];
    if (b.payoutMode === 'managed') {
      const amount = h('input', { type: 'text', inputMode: 'decimal', value: forInput(Math.max(0, s.managed.owed)) });
      const method = h('select', ['momo', 'bank', 'cash'].map(m => h('option', { value: m, selected: m === (b.payoutDetails?.method ?? 'momo') }, m)));
      const reference = h('input', { type: 'text', placeholder: 'Transaction ID' });
      const save = h('button.primary', { type: 'submit' }, 'Record payout');
      parts.push(h('p', h('b', `Owed now: ${cedis(s.managed.owed)}`), ` (earned ${cedis(s.managed.earned)}, paid ${cedis(s.managed.paidOut)})`),
        h('form.stack', { onsubmit: async e => {
          e.preventDefault();
          const pesewas = toPesewas(amount.value);
          if (!pesewas) return toast('Enter the amount you sent.', 'error');
          await busy(save, async () => { await api(`/admin/vendors/${b.id}/payouts`, { method: 'POST', body: { amount: pesewas, method: method.value, reference: reference.value || undefined } }); toast('Payout recorded.'); await draw(); moneyTab(); }).catch(() => {});
        } }, h('p.muted', 'Send the money first (MoMo or bank), then record it here.'), h('div.grid2', field('Amount (₵)', amount), field('Method', method)), field('Reference', reference), h('div', save)),
        s.managed.payouts.length ? h('ul.lines', { style: 'margin-top:12px' }, s.managed.payouts.map(p => h('li', h('span', `${clock(p.paidAt)} · ${p.method}${p.reference ? ' · ' + p.reference : ''}`), h('b', cedis(p.amount))))) : null);
    } else {
      parts.push(s.statements.length ? h('ul.lines', s.statements.map(st => h('li', h('span', h('b', st.period), ` · ${cedis(st.amount)}`),
        h('select', { onchange: async e => busy(null, async () => { await api(`/admin/vendors/${b.id}/statements/${st.period}`, { method: 'PUT', body: { status: e.target.value } }); toast('Statement updated.'); moneyTab(); }).catch(() => {}) },
          ['open', 'invoiced', 'paid'].map(x => h('option', { value: x, selected: st.status === x }, x)))))) : h('p.empty', 'No sales yet.'));
    }
    clear(body, parts);
  }
  try { await draw(); } catch (error) { toast(error.message, 'error'); dialog.close(); }
}

// ── Applications ───────────────────────────────────────────────────────────────────────────
async function applicationsTab() {
  const { applications, open } = await api('/admin/applications');
  clear(main, h('h2', 'Vendor applications'),
    h(`div.callout${open ? '' : '.warn'}`, open ? 'Applications are open.' : 'Applications are closed (VENDOR_APPLICATIONS=off). You onboard vendors by hand for now.'),
    applications.length ? h('div.cards', { style: 'margin-top:14px' }, applications.map(a => h('div.card',
      h('div.row', h('strong', a.business_name), h('span.chip', a.status)),
      h('div.muted', [a.category, a.location, a.contact_phone, a.contact_email].filter(Boolean).join(' · ')),
      a.about ? h('p', a.about) : null,
      a.status === 'new' ? h('div.actions', ['approved', 'rejected'].map(status => h(`button.${status === 'approved' ? 'primary' : 'secondary'}`, { onclick: async e => busy(e.currentTarget, async () => {
        await api(`/admin/applications/${a.id}`, { method: 'PATCH', body: { status } }); applicationsTab();
      }).catch(() => {}) }, status === 'approved' ? 'Approve' : 'Reject'))) : null))) : h('p.empty', 'No applications.'));
}

start().catch(error => { clear(app, h('section.signin.board', h('h1', 'Something went wrong'), h('p', error.message), h('button.primary', { onclick: () => location.reload() }, 'Try again'))); });
