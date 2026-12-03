import { analyticsPlacements } from '../ad-board-layout.js';
import { api, clear, h } from './kit.js';
import { section, table } from './operations.js';

const fmt = new Intl.NumberFormat('en-GB');
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export async function engagement(target, days) {
  const [{ entities, series }, { places }, { vendors }] = await Promise.all([
    api('/admin/engagement?days=' + days), import('../district.js'), api('/admin/vendors'),
  ]);
  const realNames = new Map(vendors.map(vendor => [vendor.slot_id, vendor.display_name]));
  const stores = new Map(places.filter(place => place.products?.length).map(shop =>
    [shop.id, { label: realNames.get(shop.id) ?? shop.name, visits: 0, counters: 0 }]));
  const ads = new Map(analyticsPlacements.map(board => [board.id, { label: board.name, creative: board.creative??'—', impressions: 0 }]));
  for (const { entity, kind, count } of entities) {
    if (kind === 'ad_impression') {
      const board = ads.get(entity);
      if (board) board.impressions = count;
    } else {
      const shop = stores.get(entity);
      if (shop) shop[kind === 'store_visit' ? 'visits' : 'counters'] = count;
    }
  }
  const allStores = [...stores.values()].sort((a, b) => b.visits - a.visits || b.counters - a.counters || a.label.localeCompare(b.label));
  const allAds = [...ads.values()].sort((a, b) => b.impressions - a.impressions);
  const card = (label, value, hint) => h('div.ops-metric',
    h('span.ops-metric-label', label), h('strong', fmt.format(value)), h('small', hint));
  const tabs = h('div.ops-engagement-tabs', { 'aria-label': 'Analytics breakdown' });
  const report = h('div');
  const storeRows = () => table('Store traffic', ['Store', 'Visits', 'Counter opens'],
    allStores.map(row => [row.label, fmt.format(row.visits), fmt.format(row.counters)]));
  const adRows = () => table('Billboard activity', ['Placement', 'Creative', 'Impressions'],
    allAds.map(row => [row.label, row.creative, fmt.format(row.impressions)]));
  for (const [label, rows, pressed] of [['Stores', storeRows, true], ['Ad boards', adRows, false]]) {
    tabs.append(h('button.secondary', { type: 'button', 'aria-pressed': String(pressed), onclick: event => {
      for (const button of tabs.children) button.setAttribute('aria-pressed', String(button === event.currentTarget));
      clear(report, rows());
    } }, label));
  }
  clear(report, storeRows());
  clear(target,
    h('div.ops-metrics.ops-engagement-metrics',
      card('Store visits', allStores.reduce((sum, shop) => sum + shop.visits, 0), 'At least one second in the shop'),
      card('Counters opened', allStores.reduce((sum, shop) => sum + shop.counters, 0), 'Per store and browser session'),
      card('Ad impressions', allAds.reduce((sum, board) => sum + board.impressions, 0), 'On screen for at least one second')),
    section('Performance by location', tabs,
      h('p.ops-engagement-note', 'Each store or board counts once per browser session for each measure.'), report),
    section('Daily activity', h('span.ops-page-caption', 'Accra time'),
      h('details.ops-chart-data', h('summary', `View ${days} days of activity`),
        table('Daily activity', ['Day', 'Store visits', 'Counters opened', 'Ad impressions'],
          series.slice().reverse().map(day => [date.format(new Date(day.day)), day.store_visit, day.counter_open, day.ad_impression])))));
}
