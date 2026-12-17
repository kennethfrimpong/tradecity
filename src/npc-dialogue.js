import { playPrice } from '../commerce/src/lib/usd.ts';
// Fixed spoken lines live here so the conversation and the recording queue share the same text.
export const localNotes = {
  market: [
    'If you’re browsing Market Lane, start with the produce mats. The cloth stall is just across from them.',
    'I’m deciding what to make for supper. I usually start by seeing what Afia has on her mat.',
    'The cloth can look quite different indoors. Efe lets you look at it in the daylight before you decide.',
  ],
  road: [
    'Fiifi plays near the mall. Around lunchtime the drummers join him. You can stop and ask for another song.',
    'If you’re going between shops, use the map to pick a stop. It’s easy to walk past a sign when the road gets busy.',
    'I’m passing through on my way to Palm Court. It’s nice to get off the main road for a minute.',
  ],
  east: [
    'I usually grab a coffee first, then see what’s new in the shops across Junction Road.',
    'If you’re meeting someone, try Agoo Square. There are benches just past the side streets.',
    'You can use the crossing by the wide storefronts. The shop signs are easier to see from this side.',
  ],
  lantern: [
    'I’m taking the footpath into Palm Gardens after I pick this up. It’s just past the shops.',
    'If you’re eating here, the small cafés put the pickup counter at the back.',
    'Where are you headed? I’m waiting by the shops while my friend gets something to eat.',
  ],
  court: [
    'If you want to sit away from the road for a bit, Palm Court is where I usually come.',
    'I came through for Naa’s Kitchen. I always find myself stopping in Palm Court on the way back.',
    'I’m waiting for a friend here. It’s easier to find each other in the courtyard than out on the road.',
  ],
  mall: [
    'If you’re looking for food, take the lift up to the Food Court. There’s a choice once you get there.',
    'I like to come in here for a break from the sun. Which floor are you looking for?',
    'If you’re looking for the stairs, they’re quicker for one floor. I take the lift if I’m carrying shopping.',
  ],
  exchange: [
    'I came to look at the plants and ended up at the print shop. It’s worth taking your time here.',
    'If you want a little walk after the shops, try the garden loop nearby.',
    'I’m looking for a small gift. A mug from Clay and Cane might do it.',
  ],
};

export const localByTime = {
  morning: [
    'I’m doing my errands early today. It’s easier to take my time before lunch.',
    'I’m alright. Let me get my shopping done before it gets too hot.',
    'Good morning. I’ve got one stop to make, then I’m going to find something to eat.',
  ],
  day: [
    'I’ve been out for a while. I’m going to find somewhere to sit before my next stop.',
    'Good, thanks. I came out for one thing and now I’ve got a whole list.',
    'I’m fine. I’d keep talking, but I still have to decide what I’m having for lunch.',
  ],
  evening: [
    'I’m finishing up for the day. Check the hours before you make another stop.',
    'Long day. I’m getting a few things and then I’ll be on my way home.',
    'I’m good. I like it here at this time, when the heat starts to go down.',
  ],
};

export const vendorHelp = {
  checkout: 'Open the shop and check the price there. You can choose pickup or delivery if the store offers it.',
  tracking: 'Open My orders to see when the shop updates your order.',
  more: 'Take your time. I’ll be here if you need anything.',
};

export const buskerLines = {
  kumasi: 'This is Kumasi Groove. Hear the marimba answering the hand drums? That’s my favourite part.',
  kumasiHorn: 'This is Kumasi Groove with flugelhorn. Stay for the horn solo, it changes the whole feel.',
  highlife: 'This one is palm-wine highlife. Listen for the little answer the guitar gives after each phrase.',
  afrobeats: 'An Afrobeats tune. Give it a moment, the bass is about to come in.',
  original: 'I’m working on this one. Stay a moment and tell me what you think.',
  next: ['Of course. Let me change what’s playing.', 'Alright, I’ve got another one for you.', 'Let’s try something with a little more bounce.'],
  tip: ['Thank you. I appreciate that.', 'Medaase. Glad you stopped to listen.', 'Thank you, my friend. Stay for another tune if you have time.'],
  noTip: 'That’s alright. You can stay and listen.',
  goodbye: ['Take care on the way home.', 'I’ll see you around the Junction.', 'Go well, my friend.'],
  hello: 'Hello. I’m Fiifi. You can stay and listen if you like.',
  return: 'You’re back. Stay for a tune if you have time.',
};

// What locals say about each place when asked what's good.
const OPINIONS = {
  'akwaaba-burger': 'Akwaaba Burger. The Big Akwaaba is heavy, eh, and they have AC.',
  'chale-chicken': 'Chale Chicken! The spicy wings, chale. Go and thank me later.',
  'kasa-mobile': 'Kasa Mobile, if your data is finished. Ten gig for '+playPrice(20)+'.',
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
  'skin-gourmet': 'Nkuto Haven is on the ground floor. Look for the shea butter and body oils.',
  'casa-trasacco': 'Casa Mango, for the house. Those woven baskets!',
  decathlon: 'Stride Sports, if you’re a runner. Good shoes.',
  papaye: 'Golden Fry in the Food Court. Jollof and grilled chicken. Hmm!',
  pizzaman: 'Slice & Wing. The hot wings are really hot oo.',
  'osu-coffee': 'Junction Coffee. Iced coffee when the sun is hot.',
  'volt-cycle': 'Volt Cycle Works, if you ride. They sort out any bike.',
  'clay-cane': 'Clay & Cane. Their glazed mugs make a nice gift.',
  'sankofa-print': 'Sankofa Print Lab. They have prints of this whole area.',
  greenroom: 'Greenroom Plants. Get a snake plant, it never dies.',
  'produce-mat': 'Afia on Market Lane. Her tomatoes are the sweetest, but you must bargain.',
  'cotton-mat': 'Efe’s cotton prints on Market Lane. Good cloth, and he will reduce the price.',
};
// Market Lane traders: what they say, and how hard they bargain.
const TRADER = {
  'produce-mat': { hello: ['I’m Afia. Looking for something for supper?', 'Come and see what’s on the mat.'], back: 'Good to see you again. What are you making today?', fresh: 'Try the garden eggs if you’re making stew. The tomatoes are firm enough for salad, too.' },
  'cotton-mat': { hello: ['I’m Efe. Have a look at the prints.', 'Akwaaba. Looking for a colour in particular?'], back: 'Welcome back. I can show you another print if you like.', fresh: 'Hold the cloth up to the light. You’ll see the colours better out here.' },
};
const FIRST = ['Hello! Can I help you?', 'Hi! Are you new around here?', 'Yes? Are you looking for somewhere?', 'Good day! You look lost, eh.'];
const AGAIN = ['Ei, it’s you again! How is the day treating you?', 'My friend! You’re back.', 'Ah, hello again! Still exploring?'];
const MOODS = ['I’m fine oo, just doing small shopping.', 'I’m good. The sun is hot, but we move.', 'Tired, chale, but fine. You?', 'Doing well. Just out for a stroll.'];
const MORE = ['Anything else?', 'What else?', 'Yes, anything else?'];
const BYES = ['Okay, go well!', 'Bye bye! Enjoy yourself.', 'See you around!', 'Safe journey!'];
const BUSINESS = { morning: 'Slow this morning, it will pick up.', day: 'Busy, busy. Lunchtime is crazy.', evening: 'Calming down now. Long day, eh.' };
const CLERK_BYE = ['Thank you, come again!', 'Bye bye, take care!', 'You’re welcome anytime.'];
const TRADER_BYE = ['Okay, come back oo!', 'Go well, my dear!', 'Next time, buy something!'];
const TRADER_DELAY = ['Okay, take your time.', 'No problem, my dear.', 'Okay, but don’t take long oo!', 'Think fast, it’s selling!'];
const LOCAL_ROUTE = ['Follow the arrow. Go well!', 'Follow the arrow. Enjoy!'];
const SHOP_COUNTER = 'Come up to the counter, I’ll serve you.';
const SHOP_HOURS = 'Every day, morning till evening. Come anytime.';
const STALL_PAY = 'Come closer to the mat and pay, I’ll pack it for you.';
const STALL_BROWSE = 'Come closer to the mat, you’ll see everything.';

const traderTakes = stall => [...TRADER[stall].hello, TRADER[stall].back, TRADER[stall].fresh, ...TRADER_BYE, ...TRADER_DELAY,
  ...MORE, STALL_PAY, STALL_BROWSE, ...Object.values(vendorHelp)];
export const conversationTakes = {
  crowd1: [...FIRST, ...AGAIN, ...MOODS, ...MORE, ...BYES, ...Object.values(OPINIONS), ...LOCAL_ROUTE,
    'Okay, what else?', 'What are you looking for?', ...MORE.map(line => `You’re welcome. ${line}`),
    ...Object.values(localNotes).flat(), ...Object.values(localByTime).flat()],
  staff: [...Object.values(BUSINESS), ...CLERK_BYE, SHOP_COUNTER, SHOP_HOURS, ...Object.values(vendorHelp)],
  traderF: traderTakes('produce-mat'),
  traderM: traderTakes('cotton-mat'),
  fiifi: Object.values(buskerLines).flat(),
};

export { OPINIONS, TRADER, FIRST, AGAIN, MOODS, MORE, BYES, BUSINESS, CLERK_BYE, TRADER_BYE, TRADER_DELAY, LOCAL_ROUTE, SHOP_COUNTER, SHOP_HOURS, STALL_PAY, STALL_BROWSE };
