import { nkutoHaven } from './accra-brand-catalog.js';

export const isNkutoShop = shop => shop?.id === 'skin-gourmet' && shop.name === nkutoHaven.name;

export const nkutoProductDetails = {
  'big-jar-500g': 'That’s the half-kilo jar of whipped shea. It’s made for your skin and hair, and it’ll last longer than the smaller jars.',
  'nkuto-balance-350g': 'Balance has wild honey, virgin coconut oil and a little lavender. That’s the jar I’d show you if you asked for the honey one.',
  'nkuto-glo-350g': 'Glo is the one with mango butter. There’s also virgin coconut oil and lavender blended in.',
  'nkuto-haven-sweet-almond-vitamin-e': 'This one has sweet almond oil, vitamin E and lavender. If you’re avoiding almonds, let’s look at a different jar.',
  'nkuto-tea-tree-and-honey-350g': 'This one has wild honey as well, but you’ll notice the tea tree. There’s lavender in the blend too.',
  'nkuto-haven-oil-blends': 'That’s the shea oil blend. It comes in a fifty-millilitre dropper bottle, and the blend includes rosehip and lavender.',
  'nkuto-haven-luxe-shimmer': 'The Shimmer is also an oil, but it leaves a little sheen. You can see what the finish looks like in the photos.',
  'nkuto-haven-box': 'The big gift box has shea butter, soap, a face towel, a sponge, lip care and a few little extras.',
  'nkuto-haven-mini-box': 'In the wooden Mini Box, you get two two-hundred-and-fifty-gram jars and a dropper bottle. Check the listing for which oil comes in the box.',
  'nkuto-haven-lip-therapy-set': 'That’s the lip balm and scrub together. If that’s all you’re after, you can get the set on its own.',
};

export const nkutoCounterExchanges = [
  ['Please, which of the oils has the shimmer?', 'The Luxe Shimmer. The Oil Blends bottle is the one to look at if you want a plain oil.'],
  ['I’m looking for something small to give as a gift.', 'Have a look at the Mini Box. It’s the wooden one with two jars and a dropper bottle.'],
  ['Is this the big jar you showed me last time?', 'Yes, that’s the five-hundred-gram one. The other jars over here are three-fifty.'],
  ['I can see honey on two of these. Which one has tea tree?', 'That’s Tea Tree and Honey. The Balance jar has honey too, with coconut and lavender.'],
];

const speech = {
  hello: 'Akwaaba. I’m Nhyira. Are you looking for a jar, an oil, or something to give someone?',
  back: 'Good to see you again. What can I help you find today?',
  topics: 'Of course. What else would you like to look at?',
  shea: 'Let’s start with the jars. What are you curious about?',
  moreShea: 'We also have a sweet almond blend and one with tea tree and honey.',
  oil: 'Both come in dropper bottles. One is an oil blend and the other has a shimmer.',
  gifts: 'There are two gift boxes and a small lip care set. Which one caught your eye?',
  unavailable: 'Let’s look at the catalog when you’re by the counter.',
  bye: 'You’re welcome. Take your time looking around.',
};

const groups = [
  ['Shea butter', speech.shea, [
    ['Big Jar', 'big-jar-500g'], ['Balance', 'nkuto-balance-350g'], ['Glo', 'nkuto-glo-350g'],
  ]],
  ['Body oils', speech.oil, [
    ['Oil Blends', 'nkuto-haven-oil-blends'], ['Luxe Shimmer', 'nkuto-haven-luxe-shimmer'],
  ]],
  ['Gifts & lip care', speech.gifts, [
    ['Haven Box', 'nkuto-haven-box'], ['Mini Box', 'nkuto-haven-mini-box'], ['Lip Therapy Set', 'nkuto-haven-lip-therapy-set'],
  ]],
  ['More shea blends', speech.moreShea, [
    ['Sweet Almond', 'nkuto-haven-sweet-almond-vitamin-e'], ['Tea Tree & Honey', 'nkuto-tea-tree-and-honey-350g'],
  ]],
];

export const nkutoVoiceTakes = {
  nkuto: [...Object.values(speech), ...Object.values(nkutoProductDetails), ...nkutoCounterExchanges.map(([, answer]) => answer)],
  nkutoShopper: nkutoCounterExchanges.map(([question]) => question),
};

export function nkutoConversation(ctx, seen) {
  const node = (say, replies, end = false, product) => ({ say, replies, end, product, cast: 'nkuto' });
  const back = {text: 'Other products', next: () => menu(speech.topics)};
  const menu = say => node(say, [
    ...groups.slice(0, 3).map(([text], index) => ({text, next: () => group(index)})),
    {text: 'Thanks, Nhyira', next: () => node(speech.bye, [], true)},
  ]);
  function group(index) {
    const [, say, products] = groups[index];
    // Return to all products from the second page instead of adding a fifth reply.
    const navigation = index === 0 ? {text: groups[3][0], next: () => group(3)} : back;
    return node(say, [...products.map(([text, id]) => ({
      text, product:id, next: () => node(nkutoProductDetails[id], [
        {text: 'Show me this product', next: () => ctx.browse(id) ? null : menu(speech.unavailable)},
        {text: 'Back to this shelf', next: () => group(index)},
        back,
      ],false,id),
    })), navigation]);
  }
  return menu(seen ? speech.back : speech.hello);
}
