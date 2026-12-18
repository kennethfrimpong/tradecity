import { api, shopPrice, clear, clock, h, sheet, statusChip, toast } from './kit.js';

const number = value => value?.toLocaleString('en-GB') ?? '—';
const date = (value, options) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(new Date(value));
const shortDate = value => date(value, { day: 'numeric', month: 'short' });
const fullDate = value => date(value, { day: 'numeric', month: 'long', year: 'numeric' });
const roleName = { admin: 'Administrator', merchant: 'Store team', shopper: 'Shopper', guest: 'Guest checkout' };
const total = (series, key) => series.reduce((sum, day) => sum + day[key], 0);

export function table(label, headings, rows, empty = 'No records found.') {
  return rows.length ? h('div.ops-table-scroll', { role: 'region', tabIndex: 0, 'aria-label': label },
    h('table.table', { 'aria-label': label }, h('thead', h('tr', headings.map(item => h('th', { scope: 'col' }, item)))),
      h('tbody', rows.map(row => h('tr', row.map(item => h('td', item))))))) : h('p.empty', empty);
}

export const rowLink = (label, onclick) => h('button.ops-row-link', { type: 'button', onclick }, label);
export const select = (label, current, options, change) => h('select', { 'aria-label': label, onchange: e => change(e.target.value) },
  options.map(([value, name]) => h('option', { value, selected: String(value) === String(current) }, name)));
export const search = (label, value, apply) => {
  const input = h('input', { type: 'search', value, placeholder: label, 'aria-label': label, maxLength: 100 });
  return h('form.ops-search', { role: 'search', onsubmit: e => { e.preventDefault(); apply(input.value.trim()); } },
    input, h('button.secondary', { type: 'submit' }, 'Search'));
};

export function pagination({ page, hasNext }, count, change) {
  return h('div.ops-pagination', h('span', { role: 'status' }, `Page ${page} · ${count} shown`),
    h('div', h('button.secondary', { disabled: page <= 1, onclick: () => change(page - 1) }, 'Previous'),
      h('button.secondary', { disabled: !hasNext, onclick: () => change(page + 1) }, 'Next')));
}

export const section = (title, action, ...children) => h('section.ops-panel',
  h('header.ops-panel-head', h('h2', title), action), children);
export const openButton = (label, onclick) => h('button.ops-subtle', { type: 'button', onclick }, label, h('span', { 'aria-hidden': 'true' }, '↗'));

async function roomHealth() {
  try {
    const response = await fetch('/_ops/rooms', { cache: 'no-store', signal: AbortSignal.timeout(3000) });
    if (!response.ok) return null;
    const data = await response.json();
    return typeof data.ok === 'boolean' && Number.isFinite(data.players) && Number.isFinite(data.rooms) ? data : null;
  } catch { return null; }
}

function metric(label, value, hint, action) {
  return h('button.ops-metric', { type: 'button', onclick: action }, h('span.ops-metric-label', label, h('span', { 'aria-hidden': 'true' }, '↗')),
    h('strong', value), h('small', hint));
}

function changeLabel(value, previous) {
  if (!previous) return value ? 'Previous period was zero' : 'No activity in either period';
  const difference = Math.round((value - previous) / previous * 100);
  return difference ? `${difference > 0 ? '+' : '−'}${Math.abs(difference)}% vs previous period` : 'Flat vs previous period';
}

export function activityChart(data, title='Commerce activity', charts=[['gross', 'Gross collected'], ['orders', 'Paid orders']]) {
  if(!data?.length)return section(title,null,h('p.empty','No activity in this period.'));
  const graph = h('div.ops-chart-content');
  const label = h('span.ops-chart-value');
  const toggle = h('div.ops-switch', { role: 'group', 'aria-label': 'Chart metric' });
  let active = charts[0][0];
  for (const [key, text] of charts) toggle.append(h('button', { type: 'button', 'aria-pressed': String(key === active), onclick: e => {
    active = key;
    for (const button of toggle.children) button.setAttribute('aria-pressed', String(button === e.currentTarget));
    render();
  } }, text));

  function render() {
    const format = active === 'gross' ? shopPrice : number;
    const maximum = Math.max(0, ...data.map(day => day[active]));
    const unit = active === 'gross' ? 100 : 1;
    const top = Math.max(unit, Math.ceil(maximum / (unit * 4)) * unit) * 4;
    const ticks = [top, top * .75, top * .5, top * .25, 0];
    label.textContent = format(total(data, active));
    const inspect = h('output', { 'aria-live': 'polite' }, `${shortDate(data[0].day)} – ${shortDate(data.at(-1).day)} · UTC`);
    const points = data.map(day => {
      const title = `${shortDate(day.day)} · ${format(day[active])}`;
      const inspectDay = () => { inspect.textContent = title; };
      return h('div.ops-chart-point', { title, onclick: inspectDay, onpointerenter: inspectDay },
        h('span', { style: `--bar-height:${day[active] / top * 100}%;`, className: day[active] ? '' : 'zero' }));
    });
    clear(graph,
      h('div.ops-chart-meta', label, inspect),
      h('div.ops-chart', { 'aria-hidden': 'true' }, h('div.ops-axis', ticks.map(tick => h('span', format(Math.round(tick))))),
        h('div.ops-chart-grid', h('div.ops-gridlines', ticks.map(() => h('i'))), h('div.ops-chart-bars', points))),
      h('div.ops-chart-dates', [0, Math.floor((data.length - 1) / 2), data.length - 1].map(index => h('span', shortDate(data[index].day)))),
      h('details.ops-chart-data', h('summary', 'View daily data'), table(title, ['Date',...charts.map(([,name])=>name)],
        data.map(day => [fullDate(day.day), ...charts.map(([key])=>(key==='gross'?shopPrice:number)(day[key]))]))));
  }
  render();
  return section(title, toggle, graph);
}

function attention(data, go) {
  const issues = [
    ['Orders awaiting a store', data.awaitingStore, 'orders', { status: 'paid' }],
    ['Failed refunds', data.failedRefunds, 'orders', { refund: 'failed' }],
    ['Refunds processing', data.pendingRefunds, 'orders', { refund: 'pending' }],
    ['New vendor applications', data.newApplications, 'applications'],
  ];
  return section('Needs attention', null, h('div.ops-list', issues.map(([title, count, page, filter]) =>
    h('button.ops-list-row', { type: 'button', onclick: () => go(page, filter) },
      h('span', title), h(`b.ops-count${count ? '.has-items' : ''}`, count), h('span.ops-chevron', { 'aria-hidden': 'true' }, '›')))));
}

function healthy(label, status) {
  return h('div.ops-status-row', h('span', label), h(`span.ops-health-label.${status}`, h('i', { 'aria-hidden': 'true' }),
    { healthy: 'Healthy', degraded: 'Degraded', missing: 'Unavailable' }[status]));
}

export function healthRows(commerce, room) {
  return h('div.ops-list', healthy('Commerce API', commerce ? 'healthy' : 'missing'),
    healthy('Commerce database', commerce ? 'healthy' : 'missing'), healthy('Multiplayer rooms', room ? (room.ok ? 'healthy' : 'degraded') : 'missing'));
}

export async function overview(target, { days, go, openOrder }) {
  const [data, room] = await Promise.all([api(`/admin/overview?days=${days}`), roomHealth()]);
  const gross = total(data.trend, 'gross');
  const orderCount = total(data.trend, 'orders');
  clear(target,
    h('div.ops-metrics',
      metric('Players online', number(room?.players), room ? `${number(room.rooms)} active rooms · ${date(data.at, { hour: '2-digit', minute: '2-digit' })} UTC` : 'Room data unavailable', () => go('system')),
      metric('Paid orders', number(orderCount), changeLabel(orderCount, total(data.previous, 'orders')), () => go('orders')),
      metric('Gross collected', shopPrice(gross), 'Before refunds · includes delivery', () => go('money')),
      metric('Commerce accounts', number(data.accounts), `${number(data.newAccounts)} created in this period`, () => go('people'))),
    h('div.ops-overview-grid',
      h('div.ops-main-column', activityChart(data.trend), section('Recent orders', openButton('All orders', () => go('orders')),
        table('Recent orders', ['Order', 'Store', 'Status', 'Total', 'Placed'], data.recent.map(order => [
          h('div.ops-cell-stack', rowLink(order.code, () => openOrder(order.code)), h('small.ops-mobile-store', order.store)),
          order.store, statusChip(order.status), shopPrice(order.total), clock(order.createdAt),
        ]), 'Orders appear here as shoppers check out.'))),
      h('div.ops-right-column', attention(data, go), section('Platform health', openButton('System details', () => go('system')), healthRows(true, room)),
        section('Marketplace', openButton('Stores', () => go('stores')), h('div.ops-store-count', h('strong', number(data.liveStores)),
          h('span', `Live ${data.liveStores === 1 ? 'store' : 'stores'} out of ${number(data.stores)}`))))));
}

export async function system(target) {
  const [commerce, room] = await Promise.all([api('/health').then(value => value.ok, () => false), roomHealth()]);
  const serviceRows = healthRows(commerce, room);
  const roomStats = room ? h('div.ops-system-grid', [
    ['Players online', number(room.players)], ['Active rooms', number(room.rooms)], ['Workers reporting', number(room.workers)],
    ['Connections since restart', number(room.joined)], ['Latest peak worker tick', `${number(room.tickMs)} ms`], ['Latest peak worker lag', `${number(room.lagMs)} ms`],
    ...(room.rankedOutbox?[
      ['Ranked results awaiting sync',number(room.rankedOutbox.pending)],
      ['Results dropped since restart',number(room.rankedOutbox.dropped)],
      ['Ranking storage errors since restart',number(room.rankedOutbox.ioErrors)]
    ]:[]),
    ...(room.admission?[
      ['Connections used',number(room.admission.occupied)+' / '+number(room.admission.limit)],
      ['Waiting for a seat',number(room.admission.waiting)+' / '+number(room.admission.queueLimit)],
      ['Admission refusals',number(room.admission.rejected)],
      ['Queue passes issued',number(room.admission.admitted)],
      ['Outstanding passes',number(room.admission.held)],
      ['Movement snapshots skipped',number(room.skippedSnapshots)]
    ]:[]),
  ].map(([label, value]) => h('div.ops-system-stat', h('small', label), h('strong', value)))) : h('p.empty', 'Room metrics are unavailable in this connection.');
  clear(target, h('div.ops-system-layout', section('Service checks', null, serviceRows), section('Multiplayer snapshot', null, roomStats)),
    Array.isArray(room?.each) && room.each.length ? section('Room workers', null, table('Room workers', ['Worker', 'Players', 'Rooms', 'Tick', 'Lag', 'Memory'],
      room.each.map((worker, index) => [index + 1, number(worker.players), number(worker.rooms), `${number(worker.tickMs)} ms`, `${number(worker.lagMs)} ms`, `${number(worker.rssMb)} MB`]))) : null);
}

export async function people(target, filter, { openOrder, openStore }) {
  const results = h('div', h('p.ops-loading', 'Loading accounts…'));
  let revision = 0;
  function apply(update) { Object.assign(filter, { page: 1 }, update); void render(); }
  async function render() {
    const request = ++revision;
    const query = new URLSearchParams(Object.entries(filter).filter(([, value]) => value));
    results.setAttribute('aria-busy', 'true');
    try {
      const result = await api(`/admin/people?${query}`);
      if (request !== revision) return;
      clear(results, table('Commerce accounts', ['Person', 'Contact', 'Role', 'Session', 'Created'], result.people.map(person => [
        rowLink(person.name || (person.role === 'guest' ? `Guest #${person.id}` : `Account #${person.id}`), () => openPerson(person.id, openOrder, openStore)),
        person.role === 'guest' ? '—' : person.email ?? person.phone, roleName[person.role], sessionChip(person.openSessions), fullDate(person.createdAt),
      ]), 'No accounts match these filters.'), pagination(result, result.people.length, page => apply({ page })));
    } catch (error) {
      if (request === revision) clear(results, h('p.empty', { role: 'alert' }, error.message));
    } finally { if (request === revision) results.setAttribute('aria-busy', 'false'); }
  }
  const controls = h('div.ops-table-toolbar',
    search('Find by name, contact or ID', filter.q, q => apply({ q })),
    select('Account role', filter.role ?? '', [['', 'All roles'], ...Object.entries(roleName)], role => apply({ role })),
    select('Session state', filter.session ?? '', [['', 'All session states'], ['open', 'Open session'], ['none', 'No session']], session => apply({ session })));
  clear(target, h('section.ops-panel', controls, results));
  await render();
}

const sessionChip = count => h(`span.chip.${count ? 's-live' : 's-draft'}`, count ? `${count} open` : 'No session');

async function openPerson(id, openOrder, openStore) {
  const body = h('div', h('p.muted', 'Loading account…'));
  const dialog = sheet(`Account #${id}`, body);
  try {
    const { person, stores, orders } = await api(`/admin/people/${id}`);
    if (!dialog.open) return;
    const { role } = person;
    dialog.querySelector('h2').textContent = person.name ?? (role === 'guest' ? `Guest #${id}` : `Account #${id}`);
    clear(body, h('dl.ops-detail', [['Account ID', String(id)], ['Role', roleName[role]], ['Email', role === 'guest' ? '—' : person.email ?? '—'],
      ['Phone', person.phone ?? '—'], ['Created', fullDate(person.createdAt)], ['Sessions', sessionChip(person.openSessions)]]
      .map(([label, value]) => h('div', h('dt', label), h('dd', value)))),
    h('h3', 'Store access'), table('Store access', ['Store', 'Access'], stores.map(store => [
      rowLink(store.name, () => { dialog.close(); openStore(store.id); }), store.role,
    ]), 'This account has no store assignments.'),
    h('h3', 'Recent orders'), table('Account orders', ['Order', 'Status', 'Total'], orders.map(order => [
      rowLink(order.code, () => { dialog.close(); openOrder(order.code); }), statusChip(order.status), shopPrice(order.total),
    ]), 'This account has no orders.'));
  } catch (error) { dialog.close(); toast(error.message, 'error'); }
}
