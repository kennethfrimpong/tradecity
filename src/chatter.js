import { playPrice } from '../commerce/src/lib/usd.ts';
// What people on the street say to each other, to the phone and to you. Phase 1 is text in
// speech bubbles with a muffled murmur under it; recorded voices come later (voice-lines.js).
// Ghanaian English with a little Pidgin and Twi, as you'd hear it on any busy Accra road.
// All places and shops named here are TradeCity's own.

// Two people who stop to talk. Each script alternates speakers, starting with whoever stopped first.
export const CHATS = [
  ['Chale, how far?', 'I dey oo. You nko?', 'I dey. We move.'],
  ['Ei! Long time!', 'Ah, I’ve been around oo.', 'You’ve vanished paa. Call me.'],
  ['Ete sen?', 'Me ho ye. And you?', 'I’m good, thanks for asking.'],
  ['Good afternoon, Auntie.', 'Ah, my son! How is your mother?', 'She’s fine. She greets you.'],
  ['Did you watch the match yesterday?', 'Don’t remind me. Two-nil, at home!', 'Next season, we go win am.'],
  ['Who do you support this season?', 'Same team, always. Even when they lose.', 'That’s real love, chale.'],
  ['Ei, the sun today!', 'Herh, it’s too hot. I need a cold Frozy.', 'Akwaaba Burger has AC. Let’s go.'],
  ['This heat eh, by two o’clock I’m finished.', 'Drink water oo.', 'Water and sobolo.'],
  ['How was the road this morning?', 'Chale, two hours in traffic.', 'Next time, take okada.'],
  ['The trotro mate cheated me again.', 'How much?', 'He kept my change. One cedi!'],
  ['Everything is going up oo.', 'Rice alone is a hundred and forty now.', 'We go survive.'],
  ['Where did you buy that dress?', 'Kente Threads, just down the road.', 'It’s fine paa!'],
  ['My data is finished again.', 'Kasa Mobile has ten gig for '+playPrice(20)+'.', 'Ah, let me go now.'],
  ['Are you coming for the wedding on Saturday?', 'Of course! My kaba is ready.', 'Then we’ll see there.'],
  ['Your braids are nice!', 'Thank you, I did them at Glow.', 'I must book them too.'],
  ['I’m hungry, chale.', 'Mama Esi’s fufu is the best on this road.', 'Then let’s go. My treat.'],
  ['Have you eaten?', 'Not yet. Waakye?', 'Waakye, with extra shito.'],
  ['The light went off again last night.', 'Here too. Two hours.', 'I slept with the window open.'],
  ['Did you get the job?', 'They said they’ll call me.', 'Give them a day or two.'],
  ['How is school?', 'Exams next week. I’m reading hard.', 'You’ll pass. Go and read!'],
  ['Is the bank open today?', 'Till five. But the queue, ei.', 'Then let me go now-now.'],
  ['I saw your sister at the market.', 'She’s back from Kumasi.', 'Tell her I said hi.'],
  ['Have you seen the new phones at Kasa?', 'Too expensive for me.', 'Save small, buy next month.'],
  ['Sweet Bread’s meat pie is hot now.', 'Don’t tempt me oo.', 'Just one. Come.'],
  ['I’m tired, chale.', 'It’s Friday tomorrow.', 'Finally, a day to slow down.'],
  ['My cousin’s visiting from Nairobi next week.', 'Will you bring her to the market?', 'Yes. First stop is breakfast at Waakye Wura.'],
  ['I learned a new way to say thank you today.', 'What was it?', 'Medaase. Now you know it too.'],
  ['Do you take the same route home every day?', 'Usually. Today I want to see what’s down Lantern Row.', 'I’ll walk with you.'],
  ['I’m sending my sister a photo of the market.', 'Where is she these days?', 'Toronto. She says she misses the colour here.'],
  ['I thought the crossing was further down.', 'It’s right by the waakye shop.', 'Good. I’ve been carrying this bag long enough.'],
  ['Do you have time to sit for a minute?', 'If we can find some shade.', 'There’s a free bench in Palm Court.'],
  ['That print is beautiful. Where did you find it?', 'Across from the produce mats.', 'I’ll have a look on the way back.'],
  ['What song is Fiifi playing?', 'I couldn’t tell you the name.', 'Let’s ask him after the next verse.'],
  ['My friend wants to play chess, but I’ve never played.', 'You can watch a round at the terrace.', 'Then I’ll ask for a short game.'],
  ['I started out looking for a gift.', 'What did you end up buying?', 'A mug for myself. I still need a gift.'],
  ['Have you tried sobolo yet?', 'The one with hibiscus?', 'Yes. I like it with ginger.'],
  ['My brother says it’s snowing where he is.', 'Meanwhile I’m looking for shade.', 'Take a picture under the palms and send it to him.'],
];
// How a chat ends, said by whoever has the last word.
export const PARTINGS = ['Okay, see you later.', 'Extend my greetings to the house.', 'Bye bye!', 'Let me go. Later!', 'Okay, we’ll talk.'];

// One side of a phone call, a line every few seconds.
export const CALLS = [
  ['Hello? Yes, I’m on Junction Road.', 'Five minutes, I’m coming.', 'Okay, okay. Bye.'],
  ['Mummy, I’ve bought the bread.', 'Sugar bread, yes.', 'I’m coming home now.'],
  ['Hello? Hello? Can you hear me?', 'The network is bad here.', 'Let me call you back.'],
  ['Send me the momo, I’ll pay you Friday.', 'Ah, you know I will pay.', 'Thank you, my brother.'],
  ['I’m at the bank, the queue is long oo.', 'Maybe one hour.', 'Wait for me, please.'],
  ['Where are you?', 'I’m in front of the pharmacy.', 'I see you! Turn around.'],
  ['Ei, my battery is dying.', 'I’ll call you when I reach.', 'Bye, bye.'],
  ['Did you buy the tomatoes?', 'And pepper, don’t forget.', 'Okay, see you at home.'],
  ['Boss, I’m on my way.', 'Traffic, small.', 'Ten minutes, I promise.'],
  ['I’m at the crossing by the mall.', 'No, I’ll wait on this side.', 'Wave when you see me.'],
  ['I picked up the print you liked.', 'The blue one, yes.', 'I’ll bring it round tomorrow.'],
  ['Meet me at the terrace.', 'Bring the board if you have it.', 'I’ll save you a seat.'],
  ['I’ve got the cloth with me.', 'Yes, I checked it in daylight.', 'You’ll like this colour.'],
];

// Waiting in line.
export const QUEUE = ['This queue is not moving oo.', 'Ei, they’re slow today.', 'Please, are you in the line?',
  'I only need one thing.', 'Herh, my feet.', 'Next is me, abi?'];
// When someone walks into them.
export const BUMPS = ['Ei, sorry!', 'Chale, take time!', 'Watch where you’re going oo.', 'Sorry, sorry.', 'Ah! Be careful.', 'Easy, my friend.'];
// Passing you on the pavement.
export const HELLOS = {
  morning: ['Good morning!', 'Morning oo!', 'Maakye!'],
  day: ['Hello!', 'Good afternoon!', 'How are you?', 'Akwaaba!'],
  evening: ['Good evening!', 'Evening oo!', 'Safe journey home.'],
};

// Around Palm Court, the mall and the Garden Exchange: what people say while they shop.
export const REMARKS = {
  browse: ['Hmm, how much is this one?', 'Ei, this one is nice.', 'The price, ei!', 'Let me check the other colour.',
    'This one will suit me.', 'Is this the last one?', 'My sister will like this.'],
  pickup: ['Thank you! It smells nice.', 'Add small pepper, please.', 'Ei, the portion is big today!', 'Thank you, Auntie.'],
  wait: ['Where is this person, eh?', 'Herh, they’re always late.', 'Let me call them again.'],
};
// Two friends who meet at Palm Court's standing tables.
export const COURT_CHATS = [
  ['Did you try Kojo’s tilapia?', 'With banku and pepper? Every Friday!', 'Then this Friday, we go together.'],
  ['Your hair is fresh!', 'Cedi Barber. Tetteh is the best.', 'I’m going there next.'],
  ['Kofi fixed my screen in ten minutes.', 'Ten minutes? Ei, that man is good.', 'And cheap too.'],
  ['Abla is taking in my kaba for Saturday.', 'Is it ready?', 'She said come at four.'],
  ['Naa’s red red is finished already.', 'Before one o’clock? Ei!', 'Next time we come early.'],
  ['Have you met the new tailor?', 'Not yet. Where is the shop?', 'Next to the barber in Palm Court.'],
  ['Let’s get something cold before we go.', 'Sobolo or juice?', 'Sobolo for me. I’m still thinking about lunch.'],
  ['Did your friend make it here from Lagos?', 'Yes. We’re meeting at the mall later.', 'Invite them to sit with us first.'],
  ['I nearly walked past the barber again.', 'Look for the striped sign next time.', 'I’ll remember now.'],
  ['We should take a picture together.', 'After we eat. My hands are full.', 'Fair enough. I’ll find a spot with better light.'],
  ['That smells like lunch.', 'Kojo has the grill going.', 'Can you hold our table while I ask?'],
];

export const PARK_CHATS = [
  ...CHATS.filter(([opening]) => [
    'Chale, how far?', 'Ei! Long time!', 'Ete sen?', 'Good afternoon, Auntie.',
    'Did you watch the match yesterday?', 'Who do you support this season?',
    'This heat eh, by two o’clock I’m finished.', 'Are you coming for the wedding on Saturday?',
    'Your braids are nice!', 'Have you eaten?', 'Did you get the job?', 'How is school?',
  ].includes(opening)),
  ['Shall we play one more?', 'One short game. I need to head home soon.', 'Ludo, then. You can have the first roll.'],
  ['Did you find the middle of the maze?', 'I found the same hedge three times.', 'Try taking the left turn after the first bend.'],
  ['Let’s meet at the Games Terrace next time.', 'Even if we get here at different times?', 'Yes. I’ll be near the board-game tables.'],
  ['You’re early today.', 'I wanted to walk before the park got busy.', 'Good call. It’s quiet near the pond.'],
  ['I came to watch a game.', 'Which table are you looking for?', 'Anything with an open seat. I’m still learning.'],
  ['Do you play mancala where you’re from?', 'We play a similar game with shells.', 'Come show me how you start.'],
  ['My auntie taught me to play Oware.', 'Did she let you win at first?', 'Never. I had to earn it.'],
  ['There’s a breeze by the pond today.', 'Let’s take the long way back.', 'As long as we pass the benches.'],
];
// Market Lane traders calling out to passers-by.
export const TRADER_CALLS = {
  'produce-mat': ['Fresh tomatoes! Garden eggs!', 'Come and buy, my dear, everything is fresh!', 'Pepper, fresh pepper! Cheap, cheap!',
    'Customer, come and see!', 'Sweet tomatoes, straight from the farm!'],
  'cotton-mat': ['Fine cloth, new designs!', 'Come and see, come and see!', 'Headwraps, every colour!',
    'Wax print, good quality!', 'My customer, look at this one!'],
};
// A customer and a trader agreeing a price: [ask, price, push, deal]. {item}, {price} and
// {offer} are filled in from the stall.
export const BARGAINS = [
  ['How much for the {item}?', '{price}, my dear.', 'Ah, {offer}?', 'Okay, take it. {deal}.'],
  ['{elder}, the {item}, how much?', '{price}.', 'Ei! Reduce it small.', 'For you, {deal}. Last price.'],
  ['How much is this {item}?', 'Just {price}.', 'I’ll give you {offer}.', 'Hmm. Bring {deal}, let me pack it.'],
];

// Food stall staff handing food over.
export const HANDOVER = ['Here you go, enjoy!', 'Your food is ready.', 'Hot and fresh, my dear.'];

// Staff, by kind of business.
const WELCOME = {
  burger: ['You’re welcome! What can we get you?', 'Welcome to Akwaaba! Big Akwaaba today?'],
  chicken: ['Chale! Bucket or two-piece?', 'You’re welcome! Hot and spicy today.'],
  phone: ['Hello! Data, phones or repairs?', 'You’re welcome! Ten gig for '+playPrice(20)+'.'],
  pharmacy: ['Hello, how can I help you?', 'You’re welcome. Ask me anything.'],
  bakery: ['Bread is fresh from the oven!', 'You’re welcome! Meat pie is hot now.'],
  grocery: ['Welcome! Baskets are by the door.', 'You’re welcome, everything is fresh today.'],
  bank: ['Good day. How can we help you?', 'You’re welcome. The next teller is free.'],
  fashion: ['Akwaaba! Everything is new this week.', 'You’re welcome, feel free to try anything on.'],
  chopbar: ['You’re welcome! Fufu or banku?', 'Sit anywhere, my dear. Light soup is ready.'],
  salon: ['You’re welcome, my dear! Braids or nails?', 'Sit, sit. Someone will be with you now.'],
  books: ['Have a look through the new books by the door.', 'You’re welcome. Are you looking for a gift?'],
  home: ['Take a look at the display by the window.', 'You’re welcome. Ask if you want to see another colour.'],
};
const NEXT = ['Next, please!', 'Who’s next?', 'Come, my dear.', 'Yes please?'];
const THANKS = {
  food: ['Enjoy your meal!', 'Thank you, come again!', 'Enjoy!'],
  other: ['Thank you, come again!', 'You’re welcome anytime.', 'Thank you oo!'],
};

// Clerks also greet by the time of day.
const GREET = {
  morning: ['Good morning! You’re welcome.', 'Morning! How can I help?'],
  day: ['Good afternoon! You’re welcome.'],
  evening: ['Good evening! You’re welcome.', 'Evening! We close soon, take your time.'],
};

export function timeOfDay(hour) { return hour < 12 ? 'morning' : hour < 17.5 ? 'day' : 'evening'; }
export const welcomeFor = (shop, hour) => {
  const lines = shop.compact || shop.real ? WELCOME[shop.kind]?.filter(line => !/Akwaaba|Chale!|Ten gig|Braids or nails|Fufu or|Light soup/.test(line)) : WELCOME[shop.kind];
  const time = GREET[timeOfDay(hour)];
  return [...(lines ?? []), ...(shop.compact ? time.slice(0, 1) : time)];
};
export const nextLines = () => NEXT;
export const thanksFor = food => THANKS[food ? 'food' : 'other'];

// What a customer asks for: one fixed way of asking for each item on the shop's menu, so every
// order can be recorded.
const EAT = new Set(['burger', 'chicken', 'bakery', 'chopbar']);
const proper = /^(Big |Kasa |Chale |Kente|Sobolo|Fufu|Banku|Waakye|Asaana)/;
const plain = item => proper.test(item) ? item : item[0].toLowerCase() + item.slice(1);
export function ordersFor(shop) {
  return shop.products.map(([item], i) => {
    const a = plain(item);
    if (shop.kind === 'salon') return i % 2 ? `I booked a ${a} appointment.` : `I’m here for ${a}.`;
    if (/^Open /.test(item)) return `I’d like to ${a}.`;
    // Services and dishes known by name don't take "the".
    if (shop.kind === 'bank' || proper.test(item)) return EAT.has(shop.kind) && i % 2 ? `Give me ${item}, please.` : `${item}, please.`;
    // "the" keeps every item grammatical: the earphones, the pocket notebook, the groundnut paste.
    const ways = [`${item}, please.`, `Can I get the ${a}?`, `I’ll take the ${a}, please.`];
    if (EAT.has(shop.kind) || shop.food) ways.push(`Give me ${a}, please.`);
    return ways[(i * 7 + shop.id.length) % ways.length];
  });
}
export const orderFor = (shop, pick) => pick(ordersFor(shop));

// Everything that can be said, by who says it, for recording (src/voice-lines.js). Chats
// alternate two voices of each kind so a conversation never sounds like one person; partings
// fall to the second speaker.
export function talkScript(shops) {
  const chats = [...CHATS, ...COURT_CHATS, ...PARK_CHATS];
  const lead = chats.flatMap(c => c.filter((_, i) => i % 2 === 0)), reply = chats.flatMap(c => c.filter((_, i) => i % 2));
  return {
    crowd1: [...lead, ...CALLS.flat(), ...QUEUE, ...BUMPS, ...Object.values(HELLOS).flat(), ...Object.values(REMARKS).flat(), ...Object.values(TRADER_CALLS).flat(),
      ...shops.filter(shop => shop.products).flatMap(ordersFor)],
    crowd2: [...reply, ...PARTINGS],
    staff: [...Object.values(WELCOME).flat(), ...Object.values(GREET).flat(), ...NEXT, ...Object.values(THANKS).flat(), ...HANDOVER],
  };
}
export const DELIVERY = new Map([...BUMPS.map(t => [t, '[startled] ']), ...QUEUE.map(t => [t, '[muttering] '])]);

// The speech bus: anyone can say something; the game draws the bubbles and plays the murmur.
// Lines are timed on the game clock so they keep pace with the simulation.
export function createSpeech() {
  const active = [], recent = new Map(), later = [];
  let clock = 0, listener = null, seed = Math.floor(Math.random()*4294967296), selection=0;
  const random = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  // Pick from a list, avoiding the lines heard most recently.
  function pick(list) {
    if(!list.length)return undefined;
    const variants=list.map(item=>{
      const key=typeof item==='string'?'line:'+item:Array.isArray(item)&&item.every(line=>typeof line==='string')?'script:'+JSON.stringify(item):null;
      return {item,key,used:recent.get(key)??0};
    });
    const oldest=Math.min(...variants.map(item=>item.used));
    const choices=variants.filter(item=>item.used===oldest);
    const {item,key}=choices[Math.floor(random()*choices.length)];
    if(key){recent.delete(key);recent.set(key,++selection);if(recent.size>512)recent.delete(recent.keys().next().value);}
    return item;
  }
  // voice: 'f' or 'm'; cast: which recorded voice ('crowd1', 'crowd2' or 'staff'); rate: the
  // speaker's own pitch. The listener may lengthen the line to fit its recording.
  function say(person, text, { voice = 'f', cast = 'crowd1', rate = 1, recording } = {}) {
    const seconds = Math.min(5.5, Math.max(2.1, 1.1 + text.length * .055));
    for (let i = active.length - 1; i >= 0; i--) if (active[i].person === person) active.splice(i, 1);
    const head = person.body.getObjectByName('Head');
    const line = { person, head, text, voice, cast, rate, recording, start: clock, until: clock + seconds, seconds, id: clock + ':' + text };
    active.push(line);
    listener?.(line);
    line.until = line.start + line.seconds;
    return line.seconds;
  }
  return {
    // Shop id → { person, next(), thanks(), welcome() }, filled in by the shops.
    staff: {},
    random,
    pick,
    say,
    stop(person) {
      const index=active.findIndex(line=>line.person===person);
      if(index>=0)active.splice(index,1);
    },
    talking: person => active.some(line => line.person === person),
    // Run something a little later on the game clock (the clerk answering, say).
    after(seconds, fn) { later.push({ at: clock + seconds, fn }); },
    hour: 12,
    tick(dt) {
      clock += dt;
      for (let i = later.length - 1; i >= 0; i--) if (later[i].at <= clock) later.splice(i, 1)[0].fn();
      for (let i = active.length - 1; i >= 0; i--) if (active[i].until < clock) active.splice(i, 1);
    },
    active: () => active,
    now: () => clock,
    onSay(fn) { listener = fn; },
  };
}
