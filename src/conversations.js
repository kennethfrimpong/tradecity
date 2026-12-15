import { shelfPrice } from './merchant-prices.js';
import { playPrice } from '../commerce/src/lib/usd.ts';
// Talking to anyone in Mango Junction: a few lines from them, two to four replies from you.
// Shoppers introduce themselves, give directions (and point) and recommend places; clerks talk
// about their shop. Both remember you between visits (localStorage). Text for now, with the
// murmur under it; written so the fixed lines can be recorded later.
import { gamesPlace, parkPlace } from './accra-park-layout.js';
import { courtyard, inCourtyard, stalls } from './district.js';
import { isNkutoShop, nkutoConversation } from './nkuto-dialogue.js';
import { exchange, exchangeShops, inGardenDistrict } from './garden-layout.js';
import { eastLocation } from './east-junction-layout.js';
import { businesses, isOpenAt } from './high-street.js';
import { insideMall, mallLevels, mallShops } from './mall-layout.js';
import {
  buskerLines, localByTime, localNotes, vendorHelp, OPINIONS, TRADER, FIRST, AGAIN, MOODS, MORE, BYES, BUSINESS,
  CLERK_BYE, TRADER_BYE, TRADER_DELAY, LOCAL_ROUTE, SHOP_COUNTER, SHOP_HOURS, STALL_PAY, STALL_BROWSE,
} from './npc-dialogue.js';

// Junction Road shopper names, by the voice they speak with. None of the named characters' names,
// nor Palm Court's or the mall's regulars.
const NAMES = {
  f: ['Akua', 'Afia', 'Dede', 'Ekua', 'Araba', 'Selorm', 'Yaa', 'Korkor', 'Akweley'],
  m: ['Kwesi', 'Nii', 'Mawuli', 'Elikem', 'Kodwo', 'Edem', 'Senyo', 'Atta', 'Kpakpo'],
};
export const nameFor = (voice, i) => NAMES[voice][i % NAMES[voice].length];
// Who works behind each counter, across the city.
export const CLERKS = {
  'akwaaba-burger': 'Selasi', 'chale-chicken': 'Jojo', 'kasa-mobile': 'Delali', 'nkwa-pharmacy': 'Mrs Owusu',
  'sweet-bread': 'Auntie Grace', 'everyday-supermarket': 'Kafui', 'cedi-trust': 'Mr Asare', 'kente-threads': 'Esinam',
  'mama-esi': 'Mama Esi', 'glow-salon': 'Adzo',
  'kojo-grill': 'Kojo', 'naa-kitchen': 'Naa', 'abla-tailor': 'Abla', 'cedi-barber': 'Tetteh', 'kofi-repairs': 'Kofi',
  provisions: 'Auntie Becky', cloth: 'Ewurabena', books: 'Mr Quaye', tech: 'Sedem', kiki: 'Adjoa', 'skin-gourmet': 'Adwoa',
  'casa-trasacco': 'Mr Boateng', decathlon: 'Coach Amoah', papaye: 'Auntie Dora', pizzaman: 'Jay', 'osu-coffee': 'Edinam',
  'produce-mat': 'Afia', 'cotton-mat': 'Efe', 'volt-cycle': 'Bright', 'clay-cane': 'Mawusi', 'sankofa-print': 'Kekeli', greenroom: 'Auntie Rose',
};

// Every place you can be sent to, with what it's for and where it is.
const NEED_OF = {
  burger: 'food', chicken: 'food', bakery: 'food', chopbar: 'food', food: 'food', coffee: 'food', 'kojo-grill': 'food', 'naa-kitchen': 'food',
  phone: 'phone', tech: 'phone', 'kofi-repairs': 'phone', pharmacy: 'medicine', grocery: 'groceries', bank: 'bank',
  fashion: 'clothes', fabric: 'clothes', 'abla-tailor': 'clothes', salon: 'hair', beauty: 'hair', 'cedi-barber': 'hair',
  books: 'gifts', home: 'gifts', sport: 'gifts', bikes: 'gifts', craft: 'gifts', prints: 'gifts', plants: 'gifts',
};
const door = shop => shop.at(shop.doorU, 0);
const PLACES = [
  ...businesses.map(b => ({ shop: b, id: b.id, get name() { return b.name; }, need: NEED_OF[b.kind],
    area: b.district === 'lantern' ? 'lantern' : b.compact && b.cx >= 34 ? 'east' : 'road', at: door(b), level: 0, open: h => isOpenAt(b, h) })),
  ...courtyard.map(c => ({ shop: c, id: c.id, name: c.name, need: NEED_OF[c.id], area: 'court', at: c.point, level: 0, open: () => true })),
  ...mallShops.map(m => ({ shop: m, id: m.id, name: m.name, need: NEED_OF[m.display], area: 'mall', at: m.point, level: m.level, open: () => true })),
  ...stalls.map(m => ({ shop: m, id: m.id, name: m.name, need: m.id === 'produce-mat' ? 'groceries' : 'clothes', area: 'market', at: m.point, level: 0, open: () => true })),
  ...exchangeShops.map(e => ({ shop: e, id: e.id, name: e.name, need: NEED_OF[e.display], area: 'exchange', at: e.point, level: 0, open: () => true })),
];
const AREA = { market: 'on Market Lane', road: 'on Junction Road', court: 'at Palm Court', mall: 'in the mall', exchange: 'at the Garden Exchange',
  east: 'in East Junction', lantern: 'on Lantern Row' };
const WELCOME_TO = { market: 'Market Lane', road: 'Junction Road', court: 'Palm Court', mall: 'the mall', exchange: 'the Garden Exchange',
  east: 'East Junction', lantern: 'Lantern Row' };
export function areaAt(x, z) {
  const east = eastLocation(x, z);
  if (east) return east === 'Lantern Row' ? 'lantern' : 'east';
  return insideMall(x, z) ? 'mall' : inCourtyard(x, z) ? 'court' : inGardenDistrict(x, z) ? 'exchange'
    : x > 15 && z > 26 && z < 41 ? 'market' : 'road';
}
const levelAt = y => mallLevels.reduce((best, l, i) => Math.abs(l.y - y) < Math.abs(mallLevels[best].y - y) ? i : best, 0);
const floor = level => level === 2 ? 'up in the Food Court' : level === 1 ? 'upstairs on the first floor' : 'on the ground floor';

// What you can ask the way to.
const NEEDS = [
  { ask: 'Food', need: 'food' }, { ask: 'Phone or data', need: 'phone' }, { ask: 'Medicine', need: 'medicine' },
  { ask: 'Groceries', need: 'groceries' }, { ask: 'Clothes', need: 'clothes' }, { ask: 'Hair or beauty', need: 'hair' },
  { ask: 'A bank', need: 'bank' }, { ask: 'A gift', need: 'gifts' },
];
// --- Memory -----------------------------------------------------------------------------------
const KEY = 'tradecity-people-v1';
const memory = (() => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch {} };
export const remembered = id => memory[id] ?? null;
function note(id, change) { memory[id] = { ...(memory[id] ?? { met: 0 }), ...change }; save(); }

const TENS = ['ten', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const far = n => n < 8 ? 'a few metres' : n > 95 ? 'a few minutes’ walk' : `${TENS[Math.max(0, Math.round(n / 10) - 1)]} metres`;
const timeOf = hour => hour < 12 ? 'morning' : hour < 17.5 ? 'day' : 'evening';
const clock = h => h === 24 ? 'midnight' : h === 12 ? 'noon' : h > 12 ? `${h - 12}pm` : `${h}am`;
const sideOf = z => z < 13 ? 1 : -1;   // Junction Road: 1 south pavement, -1 north

// Directions from where the person stands. The nearest open place for what you need (another
// part of town or another floor counts as further away), then how to get there in the way people say it: across the road,
// up the stairs, next to a shop you can see, or over in another part of town. They point too.
function directions(from, need, hour) {
  const here = areaAt(from.x, from.z), level = here === 'mall' ? levelAt(from.y ?? 0) : 0;
  const options = PLACES.filter(p => p.need === need.need).map(p => {
    const d = Math.hypot(p.at[0] - from.x, p.at[1] - from.z);
    // People send you somewhere in the part of town you're in before somewhere through a wall.
    return { p, d, cost: d + (p.area !== here ? 40 : 0) + (p.area === 'mall' && p.level !== level ? 12 : 0), open: p.open(hour) };
  }).sort((a, b) => (b.open - a.open) || a.cost - b.cost);
  const { p, d, open } = options[0];
  const neighbour = PLACES.filter(q => q !== p && q.area === p.area && q.level === p.level && (p.area !== 'road' || q.shop.dir === p.shop.dir))
    .sort((a, b) => Math.hypot(a.at[0] - p.at[0], a.at[1] - p.at[1]) - Math.hypot(b.at[0] - p.at[0], b.at[1] - p.at[1]))[0];
  let where;
  if (p.area !== here) where = `That’s ${AREA[p.area]}${p.area === 'mall' ? ', ' + floor(p.level) : ''}. About ${far(d)} that way.`;
  else if (p.area === 'mall' && p.level !== level) where = `It’s ${floor(p.level)}. Take the stairs or the lift.`;
  else if (p.area === 'road') {
    const along = Math.abs(p.at[0] - from.x), across = sideOf(from.z) !== p.shop.dir;
    where = along < 5 ? (across ? 'Just across the road, there.' : 'It’s right here, look.')
      : `${across ? 'Cross the road, then go' : 'Go'} about ${far(along)} that way. It’s next to ${neighbour.name}.`;
  } else where = d < 5 ? 'It’s right here, look.' : `Go about ${far(d)} that way. It’s next to ${neighbour.name}.`;
  const shut = open ? '' : ` But it’s closed now. It opens at ${clock(p.shop.hours[0])}.`;
  return { place: p, text: `${p.name}? ${where}${shut}`, point: p.at };
}

// A conversation is a chain of nodes: { say, replies: [{ text, next() }] }. `next` returns the
// following node, or null to end. Actions on the way are callbacks on `ctx`:
// ctx = { who: 'shopper'|'clerk', id, name, shop, at: {x, y, z}, hour, pick, point(x, z), route(placeId), browse(), lastBought(shopId) }
export function conversation(ctx) {
  const { pick } = ctx;
  const seen = remembered(ctx.id);
  note(ctx.id, { met: (seen?.met ?? 0) + 1, last: Date.now() });
  const end = say => ({ say, replies: [], end: true });
  if (ctx.who === 'park') return parkVisitor(ctx,seen,pick,end);
  if (ctx.who === 'busker') return busker(ctx, seen, pick, end);
  if (ctx.who === 'clerk' && isNkutoShop(ctx.shop)) return nkutoConversation(ctx, seen);
  return ctx.who === 'trader' ? trader(ctx, seen, pick, end) : ctx.who === 'clerk' ? clerk(ctx, seen, pick, end) : shopper(ctx, seen, pick, end);
}

// Fiifi, the busker outside the mall (src/busker.js). ctx adds playing(), song() and tip(amount).
function busker(ctx, seen, pick, end) {
  const node = say => ({ say, replies: [
    { text: 'What are you playing?', next: () => node(buskerLines[ctx.playing()] ?? buskerLines.original) },
    { text: 'Play something else', next: () => { ctx.song(); return node(pick(buskerLines.next)); } },
    { text: 'Here’s '+playPrice(5)+' for you', next: () => node(ctx.tip(5) ? pick(buskerLines.tip) : buskerLines.noTip) },
    { text: 'See you', next: () => end(pick(buskerLines.goodbye)) },
  ] });
  return node(seen ? buskerLines.return : buskerLines.hello);
}

function parkVisitor(ctx,seen,pick,end) {
  const show=place=>({text:'Show me on the map',next:()=>{ctx.route(place.id);return end(LOCAL_ROUTE[0]);}});
  const directions=(place,say)=>({say,replies:[show(place),{text:'Thanks',next:()=>end(pick(BYES))}]});
  const point=(place,say)=>()=>{ctx.point(...place.point);return directions(place,say);};
  return {
    say:seen ? 'Oh, you’re back. How’s your walk going?' : `Hi, I’m ${ctx.name}. Welcome to Accra Park.`,
    replies:[
      {text:'Where are the games tables?',next:point(gamesPlace,'Look for the terrace beside the lawn pavilion. The board tables are just outside it.')},
      {text:'Where is the hedge maze?',next:point(parkPlace,'The tall hedges are near the park entrance. Look for the sign between the stone posts.')},
      {text:'Back to Garden Exchange',next:point(exchange,'Take the main gate out of the park, then follow the path back to the shops.')},
      {text:'See you',next:()=>end(pick(BYES))},
    ],
  };
}

function shopper(ctx, seen, pick, end) {
  let known = Boolean(seen?.known);
  function menu(say) {
    const replies = [];
    if (!known) replies.push({ text: 'What’s your name?', next: () => { known = true; note(ctx.id, { known: true }); return menu(`I’m ${ctx.name}. Akwaaba to ${WELCOME_TO[areaAt(ctx.at.x, ctx.at.z)]}!`); } });
    else replies.push({ text: `How are you, ${ctx.name}?`, next: () => menu(pick(localByTime[timeOf(ctx.hour)])) });
    replies.push({ text: 'Where can I find…', next: () => needs(0) });
    replies.push({ text: 'What’s good around here?', next: aroundHere });
    replies.push({ text: 'Bye!', next: () => end(pick(BYES)) });
    return { say, replies };
  }
  function aroundHere() {
    const here = areaAt(ctx.at.x, ctx.at.z);
    const available = localNotes[here].filter(line => line !== remembered(ctx.id)?.localNote);
    const say = pick(available);
    note(ctx.id, { localNote: say });
    return { say, replies: [
      { text: 'Recommend a shop', next: recommend },
      { text: 'How’s your day going?', next: () => menu(pick(MOODS)) },
      { text: 'Thanks', next: () => end(pick(BYES)) },
    ] };
  }
  // Three needs a page, so the choices fit a phone screen and keys 1–4.
  function needs(page = 0) {
    const shown = NEEDS.slice(page * 3, page * 3 + 3), more = NEEDS.length > page * 3 + 3;
    return { say: page ? 'Okay, what else?' : 'What are you looking for?', replies: [...shown.map(need => ({ text: need.ask, next: () => {
      const way = directions(ctx.at, need, ctx.hour);
      ctx.point(...way.point);
      return { say: way.text, replies: [
        { text: 'Show me on the map', next: () => { ctx.route(way.place.id); return end(LOCAL_ROUTE[0]); } },
        { text: 'Thank you!', next: () => menu(`You’re welcome. ${pick(MORE)}`) },
      ] };
    } })), more ? { text: 'Something else…', next: () => needs(page + 1) } : { text: 'Never mind', next: () => menu(pick(MORE)) }] };
  }
  // Mostly somewhere close by, sometimes their favourite elsewhere in town.
  function recommend() {
    const here = areaAt(ctx.at.x, ctx.at.z), open = PLACES.filter(p => p.open(ctx.hour));
    const local = open.filter(p => p.area === here);
    const place = pick(local.length && Math.random() < .7 ? local : open.length ? open : PLACES);
    ctx.point(...place.at);
    const opinion = place.shop.real ? null : OPINIONS[place.id];
    return { say: opinion ?? `Try ${place.shop.name}. Have a look when you get to the counter.`, replies: [
      { text: 'Show me the way', next: () => { ctx.route(place.id); return end(LOCAL_ROUTE[1]); } },
      { text: 'Nice, thanks!', next: () => menu(pick(MORE)) },
    ] };
  }
  return menu(seen ? pick(AGAIN) : pick(FIRST));
}

function clerk(ctx, seen, pick, end) {
  const { shop } = ctx;
  const bought = ctx.lastBought(shop.id);
  const [opens, closes] = shop.hours ?? [];
  const asked = new Set();
  // Four choices at most (phones), dropping what you've already asked.
  const topics = [
    { key: 'buy', text: 'I’d like to buy something', next: () => ctx.browse() ? null : menu(SHOP_COUNTER) },
    { key: 'best', text: 'What do you recommend?', next: () => {
      const [item, , price] = pick(shop.products);
      return {...menu(price ? `Our ${item[0].toLowerCase() + item.slice(1)} is the best around. ${shelfPrice(shop,price)}.` : `${item}? I can do that for you today.`),product:item};
    } },
    { key: 'hours', text: 'When are you open?', next: () => menu(opens === undefined ? SHOP_HOURS
      : opens === 0 && closes === 24 ? 'You can come by any time.' :
        closes === 24 ? `Every day, from ${clock(opens)} till midnight.` : `Every day, ${clock(opens)} to ${clock(closes)}.`) },
    { key: 'trade', text: shop.real ? 'How do I order?' : 'How’s business?', next: () => menu(shop.real ? vendorHelp.checkout : BUSINESS[timeOf(ctx.hour)]) },
  ];
  function menu(say) {
    const replies = topics.filter(t => t.key === 'buy' || !asked.has(t.key)).slice(0, 3)
      .map(t => ({ text: t.text, next: () => { asked.add(t.key); return t.next(); } }));
    replies.push({ text: 'Thanks, bye!', next: () => end(pick(CLERK_BYE)) });
    return { say, replies };
  }
  return menu(bought ? `Welcome back! ${bought} again?` : seen ? `Ah, welcome back! I’m ${ctx.name}, you remember?` : `Hello, I’m ${ctx.name}. Welcome to ${shop.name}!`);
}

// Bargaining at a Market Lane stall. Ask a price, then push: the first push always gets
// something off, the second sometimes does, the third gets a laugh. Regulars start lower. An
// agreed price holds at the stall's basket (ctx.deal), so an errand's items can be paid together.
function trader(ctx, seen, pick, end) {
  const { shop } = ctx, talk = TRADER[shop.id];
  const regular = shop.real ? 0 : (ctx.lastBought(shop.id) ? 1 : 0) + (seen?.met > 2 ? 1 : 0);
  const cut = (price, share) => Math.max(1, Math.min(price - 1, Math.round(price * (1 - share))));
  function menu(say) {
    const replies = shop.products.slice(0, 2).map(([item, unit, price], i) => ({
      text: `How much ${/s$/.test(item) ? 'are the' : 'is the'} ${item.toLowerCase()}?`, next: () => quote(i),
    }));
    replies.push(shop.real ? { text: 'How does ordering work?', next: () => orderHelp() }
      : { text: shop.products.length > 2 ? 'Anything else?' : 'What’s new today?', next: () => shop.products.length > 2 ? more() : menu(talk.fresh) });
    replies.push({ text: 'Bye!', next: () => end(pick(TRADER_BYE)) });
    return { say, replies };
  }
  function orderHelp() {
    return { say: vendorHelp.checkout, replies: [
      { text: 'Show me the shop', next: () => ctx.browse() ? null : end(STALL_BROWSE) },
      { text: 'Where do I see my order?', next: () => menu(vendorHelp.tracking) },
      { text: 'Back', next: () => menu(vendorHelp.more) },
    ] };
  }
  function more() {
    const [item] = shop.products[2];
    return { say: talk.fresh, replies: [
      { text: `How much ${/s$/.test(item) ? 'are the' : 'is the'} ${item.toLowerCase()}?`, next: () => quote(2) },
      { text: 'Back to the others', next: () => menu(pick(MORE)) },
    ] };
  }
  function quote(i) {
    const [item, unit, list] = shop.products[i];
    // A real stall sells at the price the trader set in TradeCity: no haggling, pay on the phone.
    if (shop.real) return { say: `${item}, ${unit.toLowerCase() || 'each'}: ${shelfPrice(shop,list)}. My prices are fixed here, pay on your phone.`, replies: [
      { text: 'Okay, let me buy', next: () => ctx.browse() ? null : end(STALL_BROWSE) },
      { text: 'Let me think about it', next: () => menu(pick(TRADER_DELAY.slice(0, 2))) },
    ] };
    const price = regular ? cut(list, .06 * regular) : list;
    const say = regular ? `For you, my regular customer, ${playPrice(price)}. ${unit}.` : `${item}? ${playPrice(price)}, ${unit.toLowerCase()}.`;
    return offer(i, price, 0, say);
  }
  function offer(i, price, pushes, say) {
    const replies = [{ text: `Deal, ${playPrice(price)}!`, next: () => {
      ctx.deal(i, price);
      return ctx.browse() ? null : end(STALL_PAY);
    } }];
    if (pushes < 3) replies.push({ text: pushes ? 'Reduce it small, please' : 'Ah, that’s too much!', next: () => push(i, price, pushes + 1) });
    replies.push({ text: 'Let me think about it', next: () => menu(pick(TRADER_DELAY.slice(2))) });
    return { say, replies };
  }
  function push(i, price, pushes) {
    if (pushes === 1) { const p = cut(price, .15); return offer(i, p, pushes, pick([`Ah, you want to kill me? Okay, ${playPrice(p)}.`, `For you, ${playPrice(p)}. Only for you oo.`, `Hmm. ${playPrice(p)}, and I’m losing money.`])); }
    if (pushes === 2 && Math.random() < .55) { const p = cut(price, .08); return offer(i, p, pushes, pick([`Okay okay, ${playPrice(p)}. My last price!`, `Ei, you’re a hard customer. ${playPrice(p)}.`])); }
    if (pushes === 2) return offer(i, price, pushes, pick([`No, no. ${playPrice(price)} is my last price, my dear.`, `${playPrice(price)}! I can’t go lower than that.`]));
    return offer(i, price, 3, pick([`Ha! You want it for free? ${playPrice(price)}, take it or leave it.`, `My dear, I won’t make any profit oo! ${playPrice(price)}.`]));
  }
  const hello = seen ? talk.back : pick(talk.hello);
  return menu(hello);
}
