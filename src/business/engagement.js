import { analyticsPlacements } from '../ad-board-layout.js';
import { api, clear, h } from './kit.js';
import { activityChart, section, table } from './operations.js';

const fmt = new Intl.NumberFormat('en-GB');

export async function engagement(target, days) {
  const [{ entities, offers=[], series, players, traffic, campaigns:breakdown=[],merchants=[] }, { places }, { vendors }, inventory, health] = await Promise.all([
    api('/admin/engagement?days=' + days), import('../district.js'), api('/admin/vendors'), api('/admin/ad-placements').catch(()=>null),
    api('/admin/client-health?days='+days).catch(()=>null),
  ]);
  const names=new Map(vendors.map(v=>[v.id,v.display_name]));
  const merchantRows=()=>table('Store audiences by merchant',['Merchant','Country','Visits','Counter opens'],
    merchants.map(row=>[names.get(row.id)??'Former merchant',row.country==='ZZ'?'Unknown':row.country,fmt.format(row.visits),fmt.format(row.counters)]));
  const stores = new Map(places.filter(place => place.products?.length).map(shop =>
    [shop.id, { label: shop.name, visits: 0, counters: 0 }]));
  const campaigns=new Map(inventory?.placements.map(item=>[item.id,item]));
  function creative(board){
    if(!inventory)return 'Unavailable';
    const item=campaigns.get(board.id);
    if(item&&!item.enabled)return 'Paused';
    if(item?.endsAt&&Date.parse(item.endsAt)<=Date.now())return 'Ended';
    if(item?.startsAt&&Date.parse(item.startsAt)>Date.now())return 'Scheduled';
    if(item?.hasImage)return item.headline||'Uploaded image';
    return item?.headline||board.creative||'House design';
  }
  const ads = new Map(analyticsPlacements.map(board => [board.id, { label: board.name, creative: creative(board), impressions: 0 }]));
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
  const storeRows = () => table('Traffic by location', ['Location', 'Visits', 'Counter opens'],
    allStores.map(row => [row.label, fmt.format(row.visits), fmt.format(row.counters)]));
  const adRows = () => table('Billboard activity', ['Placement', 'Current creative', 'Impressions'],
    allAds.map(row => [row.label, row.creative, fmt.format(row.impressions)]));
  const creativeRows=()=>table('Impressions by country and artwork', ['Placement','Version','Country','Impressions'],
    breakdown.map(row=>[ads.get(row.entity)?.label??row.entity,row.revision<0?'Legacy':String(row.revision),
      row.country==='ZZ'?'Unknown':row.country,fmt.format(row.views)]));
  const performanceRows=()=>section('Player experience',null,
    h('p.ops-engagement-note','Samples are browser reports. Slow frames took over 50 ms. Load time starts after choosing a character.'),
    !health?h('p','Diagnostics unavailable.'):!health.rows.length?h('p','No reports yet.'):
    table('City performance',['Device','Area','Event','Reports','Average','Slow frames'],
      health.rows.map(r=>[r.device,r.scene,r.kind,fmt.format(r.samples),
        r.kind==='load'?(r.ms/r.samples/1000).toFixed(1)+' s':r.frames?(1000*r.frames/r.ms).toFixed(1)+' fps':'—',
        r.frames?(100*r.slow/r.frames).toFixed(1)+'%':'—'])));
  for (const [label, rows, pressed] of [['Locations', storeRows, true],['Merchants',merchantRows,false], ['Ad spaces', adRows, false], ['Ad countries',creativeRows,false],['Player experience',performanceRows,false]]) {
    tabs.append(h('button.secondary', { type: 'button', 'aria-pressed': String(pressed), onclick: event => {
      for (const button of tabs.children) button.setAttribute('aria-pressed', String(button === event.currentTarget));
      clear(report, rows());
    } }, label));
  }
  clear(report, storeRows());
  clear(target,
    players&&h('div.ops-metrics.ops-engagement-metrics',
      card('Signed-in players',players.accounts,'Distinct accounts entering the city'),
      card('Guest browsers',players.guests,'Estimated from browser storage, not people'),
      card('Returning guests',players.returning,'Guest browsers on multiple days'),
      card('Usernames claimed',players.claims,'First claims in the entry flow')),
    traffic&&activityChart(traffic,'Daily city entries',[['accounts','Signed in'],['guests','Guest browsers'],['claims','Claims']]),
    h('div.ops-metrics.ops-engagement-metrics',
      card('Store visits', allStores.reduce((sum, shop) => sum + shop.visits, 0), 'At least one second in the shop'),
      card('Counters opened', allStores.reduce((sum, shop) => sum + shop.counters, 0), 'Per store and browser session'),
      card('Ad impressions', allAds.reduce((sum, board) => sum + board.impressions, 0), 'On screen for at least one second')),
    activityChart(series,'Daily activity',[['store_visit','Visits'],['counter_open','Counters'],['ad_impression','Ad views']]),
    table('Game offers · consenting interactions',['Placement','Action','Count'],offers.map(row=>[row.placement,row.action,fmt.format(row.count)])),
    section('Performance by location', tabs,
      h('p.ops-engagement-note', 'Ad views count once per placement and version per session. Totals include previous artwork.'), report));
}
