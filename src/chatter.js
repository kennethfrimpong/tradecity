// What people on the street say to each other, to the phone and to you. Phase 1 is text in
// speech bubbles with a muffled murmur under it; recorded voices come later (voice-lines.js).
// Ghanaian English with a little Pidgin and Twi, as you'd hear it on any busy Accra road.
// All places and shops named here are TradeCity's own.

// Two people who stop to talk. Each script alternates speakers, starting with whoever stopped first.
export const CHATS = [
  ['Chale, how far?', 'I dey oo. You nko?', 'I dey. We move.'],
  ['Ei! Long time!', 'Ah, I’ve been around oo.', 'You’ve vanished paa. Call me.'],
  ['Ete sen?', 'Me ho ye. And you?', 'I’m fine, thank God.'],
  ['Good afternoon, Auntie.', 'Ah, my son! How is your mother?', 'She’s fine. She greets you.'],
  ['Did you watch the match yesterday?', 'Don’t remind me. Two-nil, at home!', 'Next season, we go win am.'],
  ['Who do you support this season?', 'Same team, always. Even when they lose.', 'That’s real love, chale.'],
  ['Ei, the sun today!', 'Herh, it’s too hot. I need a cold Frozy.', 'Akwaaba Burger has AC. Let’s go.'],
  ['This heat eh, by two o’clock I’m finished.', 'Drink water oo.', 'Water and sobolo.'],
  ['How was the road this morning?', 'Chale, two hours in traffic.', 'Next time, take okada.'],
  ['The trotro mate cheated me again.', 'How much?', 'He kept my change. One cedi!'],
  ['Everything is going up oo.', 'Rice alone is a hundred and forty now.', 'We go survive.'],
  ['Where did you buy that dress?', 'Kente Threads, just down the road.', 'It’s fine paa!'],
  ['My data is finished again.', 'Kasa Mobile has ten gig for twenty cedis.', 'Ah, let me go now.'],
  ['Are you coming for the wedding on Saturday?', 'Of course! My kaba is ready.', 'Then we’ll see there.'],
  ['Your braids are nice!', 'Thank you, I did them at Glow.', 'I must book them too.'],
  ['I’m hungry, chale.', 'Mama Esi’s fufu is the best on this road.', 'Then let’s go. My treat.'],
  ['Have you eaten?', 'Not yet. Waakye?', 'Waakye, with extra shito.'],
  ['The light went off again last night.', 'Here too. Two hours.', 'I slept with the window open.'],
  ['Did you get the job?', 'They said they’ll call me.', 'They will call. Have faith.'],
  ['How is school?', 'Exams next week. I’m reading hard.', 'You’ll pass. Go and read!'],
  ['Is the bank open today?', 'Till five. But the queue, ei.', 'Then let me go now-now.'],
  ['I saw your sister at church.', 'She’s back from Kumasi.', 'Tell her I said hi.'],
  ['Have you seen the new phones at Kasa?', 'Too expensive for me.', 'Save small, buy next month.'],
  ['Sweet Bread’s meat pie is hot now.', 'Don’t tempt me oo.', 'Just one. Come.'],
  ['I’m tired, chale.', 'It’s Friday tomorrow.', 'Thank God for Friday.'],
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

// Staff, by kind of business.
const WELCOME = {
  burger: ['You’re welcome! What can we get you?', 'Welcome to Akwaaba! Big Akwaaba today?'],
  chicken: ['Chale! Bucket or two-piece?', 'You’re welcome! Hot and spicy today.'],
  phone: ['Hello! Data, phones or repairs?', 'You’re welcome! Ten gig for twenty cedis.'],
  pharmacy: ['Hello, how can I help you?', 'You’re welcome. Ask me anything.'],
  bakery: ['Bread is fresh from the oven!', 'You’re welcome! Meat pie is hot now.'],
  grocery: ['Welcome! Baskets are by the door.', 'You’re welcome, everything is fresh today.'],
  bank: ['Good day. How can we help you?', 'You’re welcome. The next teller is free.'],
  fashion: ['Akwaaba! Everything is new this week.', 'You’re welcome, feel free to try anything on.'],
  chopbar: ['You’re welcome! Fufu or banku?', 'Sit anywhere, my dear. Light soup is ready.'],
  salon: ['You’re welcome, my dear! Braids or nails?', 'Sit, sit. Someone will be with you now.'],
};
const NEXT = ['Next, please!', 'Who’s next?', 'Come, my dear.', 'Yes please?'];
const THANKS = {
  food: ['Enjoy your meal!', 'Thank you, come again!', 'Enjoy!'],
  other: ['Thank you, come again!', 'You’re welcome anytime.', 'Thank you oo!'],
};

export function timeOfDay(hour) { return hour < 12 ? 'morning' : hour < 17.5 ? 'day' : 'evening'; }
export function welcomeFor(kind, hour) {
  const greeting = timeOfDay(hour) === 'morning' ? 'Good morning! ' : timeOfDay(hour) === 'evening' ? 'Good evening! ' : '';
  return WELCOME[kind].map(line => greeting && line.startsWith('You’re welcome') ? greeting + line.replace('You’re welcome! ', '').replace('You’re welcome, ', '').replace('You’re welcome. ', '') : line);
}
export const nextLines = () => NEXT;
export const thanksFor = food => THANKS[food ? 'food' : 'other'];
// What a customer asks for, from the shop's own menu.
const proper = /^(Big |Kasa |Chale |Kente|Sobolo|Fufu|Banku|Waakye|Asaana)/;
const plain = item => proper.test(item) ? item : item[0].toLowerCase() + item.slice(1);
export function orderFor(shop, pick) {
  const [item] = pick(shop.products), a = plain(item);
  if (shop.kind === 'salon') return pick([`I’m here for ${a}.`, `I booked ${a}.`]);
  if (/^Open /.test(item)) return `I’d like to ${a}.`;
  const lines = [`${item}, please.`, `Can I get ${a}?`, `Please, ${a}.`];
  if (['grocery', 'pharmacy', 'bakery', 'phone'].includes(shop.kind)) lines.push(`Do you have ${a}?`);
  if (EAT.has(shop.kind)) lines.push(`Give me ${a}, please.`);
  return pick(lines);
}
const EAT = new Set(['burger', 'chicken', 'bakery', 'chopbar']);

// The speech bus: anyone can say something; the game draws the bubbles and plays the murmur.
// Lines are timed on the game clock so they keep pace with the simulation.
export function createSpeech() {
  const active = [], recent = [], later = [];
  let clock = 0, listener = null, seed = 9157;
  const random = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  // Pick from a list, avoiding the lines heard most recently.
  function pick(list) {
    const fresh = list.filter(item => !recent.includes(item));
    const choice = (fresh.length ? fresh : list)[Math.floor(random() * (fresh.length || list.length))];
    if (typeof choice === 'string') { recent.push(choice); if (recent.length > 60) recent.shift(); }
    return choice;
  }
  function say(person, text, { voice = 'f', name = '' } = {}) {
    const seconds = Math.min(5.5, Math.max(2.1, 1.1 + text.length * .055));
    for (let i = active.length - 1; i >= 0; i--) if (active[i].person === person) active.splice(i, 1);
    const head = person.body.getObjectByName('Head');
    const line = { person, head, text, voice, name, start: clock, until: clock + seconds, seconds, id: clock + ':' + text };
    active.push(line);
    listener?.(line);
    return seconds;
  }
  return {
    // Shop id → { person, next(), thanks(), welcome() }, filled in by the shops.
    staff: {},
    random,
    pick,
    say,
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
