// Talking to anyone on Junction Road: a few lines from them, two to four replies from you.
// Shoppers introduce themselves, give directions (and point) and recommend places; clerks talk
// about their shop. Both remember you between visits (localStorage). Text for now, with the
// murmur under it; written so the fixed lines can be recorded later.
import { businesses, isOpenAt } from './high-street.js';

// Shopper names, by the voice they speak with. None of the named characters' names.
const NAMES = {
  f: ['Efua', 'Akua', 'Adjoa', 'Afia', 'Dede', 'Ekua', 'Araba', 'Selorm', 'Yaa'],
  m: ['Kojo', 'Kwesi', 'Kobby', 'Nii', 'Mawuli', 'Fiifi', 'Kwaku', 'Ebo', 'Elikem'],
};
export const nameFor = (voice, i) => NAMES[voice][i % NAMES[voice].length];
// The clerk behind each counter.
export const CLERKS = {
  'akwaaba-burger': 'Selasi', 'chale-chicken': 'Jojo', 'kasa-mobile': 'Delali', 'nkwa-pharmacy': 'Mrs Owusu',
  'sweet-bread': 'Auntie Grace', 'everyday-supermarket': 'Kafui', 'cedi-trust': 'Mr Asare', 'kente-threads': 'Esinam',
  'mama-esi': 'Mama Esi', 'glow-salon': 'Abla',
};

// What you can ask the way to, and which kinds of business answer it.
const NEEDS = [
  { ask: 'Food', kinds: ['chopbar', 'burger', 'chicken', 'bakery'] },
  { ask: 'Phone or data', kinds: ['phone'] },
  { ask: 'Medicine', kinds: ['pharmacy'] },
  { ask: 'Groceries', kinds: ['grocery'] },
  { ask: 'A bank', kinds: ['bank'] },
  { ask: 'Clothes', kinds: ['fashion'] },
  { ask: 'Hair or nails', kinds: ['salon'] },
];
// What locals say about each place when asked what's good.
const OPINIONS = {
  'akwaaba-burger': 'Akwaaba Burger. The Big Akwaaba is heavy, eh, and they have AC.',
  'chale-chicken': 'Chale Chicken! The spicy wings, chale. Go and thank me later.',
  'kasa-mobile': 'Kasa Mobile, if your data is finished. Ten gig for twenty cedis.',
  'nkwa-pharmacy': 'Nkwa Pharmacy. Mrs Owusu will sort you out for anything.',
  'sweet-bread': 'Sweet Bread. Their sugar bread is soft paa, get it in the morning.',
  'everyday-supermarket': 'Everyday Supermarket has everything, and the prices are okay.',
  'cedi-trust': 'Cedi Trust Bank is fine, but go early. The queue, ei!',
  'kente-threads': 'Kente Threads. Their wax-print dresses are beautiful.',
  'mama-esi': 'Mama Esi’s fufu. Light soup with goat. Nothing beats it.',
  'glow-salon': 'Glow Beauty Salon. Abla does the neatest braids on this road.',
};
const FIRST = ['Hello! Can I help you?', 'Hi! Are you new around here?', 'Yes? Are you looking for somewhere?', 'Good day! You look lost, eh.'];
const AGAIN = ['Ei, it’s you again! How is the day treating you?', 'My friend! You’re back on Junction Road.', 'Ah, hello again! Still exploring?'];
const MOODS = ['I’m fine oo, just doing small shopping.', 'I’m good. The sun is hot, but we move.', 'Tired, chale, but fine. You?', 'Fine, thank God. Just strolling.'];
const MORE = ['Anything else?', 'What else?', 'Yes, anything else?'];
const BYES = ['Okay, go well!', 'Bye bye! Enjoy Junction Road.', 'See you around!', 'Safe journey!'];
const BUSINESS = { morning: 'Slow this morning, it will pick up.', day: 'Busy, busy. Lunchtime is crazy.', evening: 'Calming down now. Long day, eh.' };

// --- Memory -----------------------------------------------------------------------------------
const KEY = 'tradecity-people-v1';
const memory = (() => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch {} };
export const remembered = id => memory[id] ?? null;
function note(id, change) { memory[id] = { ...(memory[id] ?? { met: 0 }), ...change }; save(); }

const spell = n => ['ten', 'twenty', 'thirty', 'forty', 'fifty', 'sixty'][Math.min(5, Math.max(0, Math.round(n / 10) - 1))];
const timeOf = hour => hour < 12 ? 'morning' : hour < 17.5 ? 'day' : 'evening';
const clock = h => h === 24 ? 'midnight' : h === 12 ? 'noon' : h > 12 ? `${h - 12}pm` : `${h}am`;
const door = shop => shop.at(shop.doorU, 0);
const sideOf = z => z < 13 ? 1 : -1;   // 1: south pavement, -1: north

// Directions from where the person stands: across or not, how far, and (because they point)
// "that way". The nearest open place of the right kind, or the nearest one if all are shut.
function directions(from, need, hour) {
  const options = businesses.filter(b => need.kinds.includes(b.kind))
    .map(b => ({ shop: b, d: Math.hypot(door(b)[0] - from.x, door(b)[1] - from.z), open: isOpenAt(b, hour) }))
    .sort((a, b) => (b.open - a.open) || a.d - b.d);
  const { shop, open } = options[0];
  const [x, z] = door(shop), along = Math.abs(x - from.x), across = sideOf(from.z) !== shop.dir;
  const neighbour = businesses.filter(b => b !== shop && b.dir === shop.dir).sort((a, b) => Math.abs(door(a)[0] - x) - Math.abs(door(b)[0] - x))[0];
  let where;
  if (along < 5) where = across ? 'Just across the road, there.' : 'It’s right here, look.';
  else where = `${across ? 'Cross the road, then go' : 'Go'} about ${spell(along)} metres that way. It’s next to ${neighbour.name}.`;
  const shut = open ? '' : ` But it’s closed now. It opens at ${clock(shop.hours[0])}.`;
  return { shop, text: `${shop.name}? ${where}${shut}`, point: [x, z] };
}

// A conversation is a chain of nodes: { say, replies: [{ text, next() }] }. `next` returns the
// following node, or null to end. Actions on the way are callbacks on `ctx`:
// ctx = { who: 'shopper'|'clerk', id, name, shop, at: {x, z}, hour, pick, point(x, z), route(shopId), browse(), lastBought(shopId) }
export function conversation(ctx) {
  const { pick } = ctx;
  const seen = remembered(ctx.id);
  note(ctx.id, { met: (seen?.met ?? 0) + 1, last: Date.now() });
  const end = say => ({ say, replies: [], end: true });
  return ctx.who === 'clerk' ? clerk(ctx, seen, pick, end) : shopper(ctx, seen, pick, end);
}

function shopper(ctx, seen, pick, end) {
  let known = Boolean(seen?.known);
  function menu(say) {
    const replies = [];
    if (!known) replies.push({ text: 'What’s your name?', next: () => { known = true; note(ctx.id, { known: true }); return menu(`I’m ${ctx.name}. Akwaaba to Junction Road!`); } });
    else replies.push({ text: `How are you, ${ctx.name}?`, next: () => menu(pick(MOODS)) });
    replies.push({ text: 'Where can I find…', next: () => needs(0) });
    replies.push({ text: 'What’s good around here?', next: recommend });
    replies.push({ text: 'Bye!', next: () => end(pick(BYES)) });
    return { say, replies };
  }
  // Three needs a page, so the choices fit a phone screen and keys 1–4.
  function needs(page = 0) {
    const shown = NEEDS.slice(page * 3, page * 3 + 3), more = NEEDS.length > page * 3 + 3;
    return { say: page ? 'Okay, what else?' : 'What are you looking for?', replies: [...shown.map(need => ({ text: need.ask, next: () => {
      const way = directions(ctx.at, need, ctx.hour);
      ctx.point(...way.point);
      return { say: way.text, replies: [
        { text: 'Show me on the map', next: () => { ctx.route(way.shop.id); return end('Follow the arrow. Go well!'); } },
        { text: 'Thank you!', next: () => menu(`You’re welcome. ${pick(MORE)}`) },
      ] };
    } })), more ? { text: 'Something else…', next: () => needs(page + 1) } : { text: 'Never mind', next: () => menu(pick(MORE)) }] };
  }
  function recommend() {
    const open = businesses.filter(b => isOpenAt(b, ctx.hour));
    const shop = pick(open.length ? open : businesses);
    ctx.point(...door(shop));
    return { say: OPINIONS[shop.id], replies: [
      { text: 'Show me the way', next: () => { ctx.route(shop.id); return end('Follow the arrow. Enjoy!'); } },
      { text: 'Nice, thanks!', next: () => menu(pick(MORE)) },
    ] };
  }
  return menu(seen ? pick(AGAIN) : pick(FIRST));
}

function clerk(ctx, seen, pick, end) {
  const { shop } = ctx;
  const bought = ctx.lastBought(shop.id);
  const [opens, closes] = shop.hours;
  const asked = new Set();
  // Four choices at most (phones), dropping what you've already asked.
  const topics = [
    { key: 'buy', text: 'I’d like to buy something', next: () => ctx.browse() ? null : menu('Come up to the counter, I’ll serve you.') },
    { key: 'best', text: 'What do you recommend?', next: () => {
      const [item, , price] = pick(shop.products);
      return menu(price ? `Our ${item[0].toLowerCase() + item.slice(1)} is the best on this road. ${price} cedis.` : `${item}? I can do that for you today.`);
    } },
    { key: 'hours', text: 'When are you open?', next: () => menu(closes === 24 ? `Every day, from ${clock(opens)} till midnight.` : `Every day, ${clock(opens)} to ${clock(closes)}.`) },
    { key: 'trade', text: 'How’s business?', next: () => menu(BUSINESS[timeOf(ctx.hour)]) },
  ];
  function menu(say) {
    const replies = topics.filter(t => t.key === 'buy' || !asked.has(t.key)).slice(0, 3)
      .map(t => ({ text: t.text, next: () => { asked.add(t.key); return t.next(); } }));
    replies.push({ text: 'Thanks, bye!', next: () => end(pick(['Thank you, come again!', 'Bye bye, take care!', 'You’re welcome anytime.'])) });
    return { say, replies };
  }
  return menu(bought ? `Welcome back! ${bought} again?` : seen ? `Ah, welcome back! I’m ${ctx.name}, you remember?` : `Hello, I’m ${ctx.name}. Welcome to ${shop.name}!`);
}
