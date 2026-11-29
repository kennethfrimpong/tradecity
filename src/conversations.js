// Talking to anyone in Mango Junction: a few lines from them, two to four replies from you.
// Shoppers introduce themselves, give directions (and point) and recommend places; clerks talk
// about their shop. Both remember you between visits (localStorage). Text for now, with the
// murmur under it; written so the fixed lines can be recorded later.
import { courtyard, inCourtyard } from './district.js';
import { exchangeShops, inGardenDistrict } from './garden-layout.js';
import { businesses, isOpenAt } from './high-street.js';
import { insideMall, mallLevels, mallShops } from './mall-layout.js';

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
  provisions: 'Auntie Becky', cloth: 'Ewurabena', books: 'Mr Quaye', tech: 'Sedem', kiki: 'Adjoa', 'skin-gourmet': 'Nhyira',
  'casa-trasacco': 'Mr Boateng', decathlon: 'Coach Amoah', papaye: 'Auntie Dora', pizzaman: 'Jay', 'osu-coffee': 'Edinam',
  'volt-cycle': 'Bright', 'clay-cane': 'Mawusi', 'sankofa-print': 'Kekeli', greenroom: 'Auntie Rose',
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
  ...businesses.map(b => ({ shop: b, id: b.id, name: b.name, need: NEED_OF[b.kind], area: 'road', at: door(b), level: 0, open: h => isOpenAt(b, h) })),
  ...courtyard.map(c => ({ shop: c, id: c.id, name: c.name, need: NEED_OF[c.id], area: 'court', at: c.point, level: 0, open: () => true })),
  ...mallShops.map(m => ({ shop: m, id: m.id, name: m.name, need: NEED_OF[m.display], area: 'mall', at: m.point, level: m.level, open: () => true })),
  ...exchangeShops.map(e => ({ shop: e, id: e.id, name: e.name, need: NEED_OF[e.display], area: 'exchange', at: e.point, level: 0, open: () => true })),
];
const AREA = { road: 'on Junction Road', court: 'at Palm Court', mall: 'in the mall', exchange: 'at the Garden Exchange' };
const WELCOME_TO = { road: 'Junction Road', court: 'Palm Court', mall: 'the mall', exchange: 'the Garden Exchange' };
export const areaAt = (x, z) => insideMall(x, z) ? 'mall' : inCourtyard(x, z) ? 'court' : inGardenDistrict(x, z) ? 'exchange' : 'road';
const levelAt = y => mallLevels.reduce((best, l, i) => Math.abs(l.y - y) < Math.abs(mallLevels[best].y - y) ? i : best, 0);
const floor = level => level === 2 ? 'up in the Food Court' : level === 1 ? 'upstairs on the first floor' : 'on the ground floor';

// What you can ask the way to.
const NEEDS = [
  { ask: 'Food', need: 'food' }, { ask: 'Phone or data', need: 'phone' }, { ask: 'Medicine', need: 'medicine' },
  { ask: 'Groceries', need: 'groceries' }, { ask: 'Clothes', need: 'clothes' }, { ask: 'Hair or beauty', need: 'hair' },
  { ask: 'A bank', need: 'bank' }, { ask: 'A gift', need: 'gifts' },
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
  'glow-salon': 'Glow Beauty Salon. Adzo does the neatest braids on this road.',
  'kojo-grill': 'Kojo’s Grill. Tilapia and banku, with his pepper. Ei!',
  'naa-kitchen': 'Naa’s Kitchen. Her red red is sweet, but it finishes early.',
  'abla-tailor': 'Abla’s Alterations. She can fix any dress by evening.',
  'cedi-barber': 'Cedi Barber Shop. Tetteh’s fades are clean, clean.',
  'kofi-repairs': 'Kofi’s Phone Repair. He fixed my screen in ten minutes.',
  provisions: 'Junction Mart in the mall. Their groundnut paste is the real thing.',
  cloth: 'Wax & Weave. The best wax prints, and they cut it for you.',
  books: 'Page Turner Books. Nice place to sit and read small.',
  tech: 'Ring Ring Mobile, for cables and earphones. Cheap.',
  kiki: 'Adjoa Studio, upstairs. Her dresses are fine paa.',
  'skin-gourmet': 'Shea Kitchen. Raw shea butter, my skin thanks me every day.',
  'casa-trasacco': 'Casa Mango, for the house. Those woven baskets!',
  decathlon: 'Stride Sports, if you’re a runner. Good shoes.',
  papaye: 'Golden Fry in the Food Court. Jollof and grilled chicken. Hmm!',
  pizzaman: 'Slice & Wing. The hot wings are really hot oo.',
  'osu-coffee': 'Junction Coffee. Iced coffee when the sun is hot.',
  'volt-cycle': 'Volt Cycle Works, if you ride. They sort out any bike.',
  'clay-cane': 'Clay & Cane. Their glazed mugs make a nice gift.',
  'sankofa-print': 'Sankofa Print Lab. They have prints of this whole area.',
  greenroom: 'Greenroom Plants. Get a snake plant, it never dies.',
};
const FIRST = ['Hello! Can I help you?', 'Hi! Are you new around here?', 'Yes? Are you looking for somewhere?', 'Good day! You look lost, eh.'];
const AGAIN = ['Ei, it’s you again! How is the day treating you?', 'My friend! You’re back.', 'Ah, hello again! Still exploring?'];
const MOODS = ['I’m fine oo, just doing small shopping.', 'I’m good. The sun is hot, but we move.', 'Tired, chale, but fine. You?', 'Fine, thank God. Just strolling.'];
const MORE = ['Anything else?', 'What else?', 'Yes, anything else?'];
const BYES = ['Okay, go well!', 'Bye bye! Enjoy yourself.', 'See you around!', 'Safe journey!'];
const BUSINESS = { morning: 'Slow this morning, it will pick up.', day: 'Busy, busy. Lunchtime is crazy.', evening: 'Calming down now. Long day, eh.' };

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
  return ctx.who === 'clerk' ? clerk(ctx, seen, pick, end) : shopper(ctx, seen, pick, end);
}

function shopper(ctx, seen, pick, end) {
  let known = Boolean(seen?.known);
  function menu(say) {
    const replies = [];
    if (!known) replies.push({ text: 'What’s your name?', next: () => { known = true; note(ctx.id, { known: true }); return menu(`I’m ${ctx.name}. Akwaaba to ${WELCOME_TO[areaAt(ctx.at.x, ctx.at.z)]}!`); } });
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
        { text: 'Show me on the map', next: () => { ctx.route(way.place.id); return end('Follow the arrow. Go well!'); } },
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
    return { say: OPINIONS[place.id], replies: [
      { text: 'Show me the way', next: () => { ctx.route(place.id); return end('Follow the arrow. Enjoy!'); } },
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
    { key: 'buy', text: 'I’d like to buy something', next: () => ctx.browse() ? null : menu('Come up to the counter, I’ll serve you.') },
    { key: 'best', text: 'What do you recommend?', next: () => {
      const [item, , price] = pick(shop.products);
      return menu(price ? `Our ${item[0].toLowerCase() + item.slice(1)} is the best around. ${price} cedis.` : `${item}? I can do that for you today.`);
    } },
    { key: 'hours', text: 'When are you open?', next: () => menu(!opens ? 'Every day, morning till evening. Come anytime.'
      : closes === 24 ? `Every day, from ${clock(opens)} till midnight.` : `Every day, ${clock(opens)} to ${clock(closes)}.`) },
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
