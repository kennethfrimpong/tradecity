import durations from './city-preview-voice-durations.json' with { type: 'json' };

const cities = {
  lagos: {
    locale:'en-NG',
    trade:[
      {kind:'Buy at the stall', lines:[
        ['buyer','Aunty Bisi, how much for two bunches of ripe plantain?'],
        ['seller','Three thousand naira for the two. This bunch is good for frying.'],
        ['buyer','That works. I’ve sent the transfer.'],
        ['seller','I’ve got it. Let me bag them for you.'],
      ]},
      {kind:'Order pickup', lines:[
        ['buyer','Good evening. I’m picking up the plantain order for Tunde.'],
        ['seller','I kept yours aside. Let me see the order number on your phone.'],
        ['buyer','Here it is. I’m taking it on the ferry.'],
        ['seller','All set. I’ve tied the bag so it’s easy to carry.'],
      ]},
      {kind:'Stock and substitutions', lines:[
        ['buyer','Do you still have ripe plantain for dodo?'],
        ['seller','Just one bunch left. I’ve got some firm ones if you’re cooking tomorrow.'],
        ['buyer','I need it for tonight. I’ll take the ripe one.'],
        ['seller','No problem. I’ll change the order to one bunch.'],
      ]},
    ],
    nearby:[
      [['first','I’m at CMS. Are you near the ferry sign?'],['second','Yes, by the blue canopy. I can hear you now.'],['first','Stay there. I’m coming over.']],
      [['first','My order’s ready. Want to get it with me?'],['second','Sure. Which stall?'],['first','Bisi’s, beside the red awning.']],
      [['first','Are we crossing back before dark?'],['second','That’s the plan. Meet at the Marina landing.'],['first','Alright, let me pick up my bag first.']],
    ],
  },
  london: {
    locale:'en-GB',
    trade:[
      {kind:'Buy at the counter', lines:[
        ['buyer','Could I get two flat whites to take away, please?'],
        ['seller','Of course. That’s seven pounds for both.'],
        ['buyer','Lovely. I’ll tap my card.'],
        ['seller','That’s gone through. Mind the lids, they’re hot.'],
      ]},
      {kind:'Order pickup', lines:[
        ['buyer','Hi, I ordered an oat latte for Ellis.'],
        ['seller','Yep, that’s the one with the oat sticker.'],
        ['buyer','Brilliant. Can I have it to take down to the river?'],
        ['seller','Of course. I’ve marked it collected.'],
      ]},
      {kind:'Stock and substitutions', lines:[
        ['buyer','Any of the cheese toasties left?'],
        ['seller','We’ve sold out. There’s a cheddar and pickle sandwich.'],
        ['buyer','That’ll do. Can you swap it in my order?'],
        ['seller','Done. It’s a pound less, so I’ve updated the total.'],
      ]},
    ],
    nearby:[
      [['first','I’m on Queen’s Walk, just past the coffee cart.'],['second','I can hear you. Are you by the railing?'],['first','Yeah. Let’s go towards Tower Bridge.']],
      [['first','Fancy a coffee before we cross?'],['second','I’ve got one on order. Want to meet me at the cart?'],['first','Perfect, see you there.']],
      [['first','Can you still hear me from the steps?'],['second','A little. Come back towards the river path.'],['first','Much better here, yeah?']],
    ],
  },
  'new-york': {
    locale:'en-US',
    trade:[
      {kind:'Buy at the counter', lines:[
        ['buyer','Could I get a chopped cheese, no onions?'],
        ['seller','I got you. It’s eight dollars.'],
        ['buyer','Cool, I’ll pay by card.'],
        ['seller','You’re good. I wrapped it to go.'],
      ]},
      {kind:'Order pickup', lines:[
        ['buyer','Hey, I’ve got a pickup for Andre. Two egg sandwiches.'],
        ['seller','One with hot sauce, one without?'],
        ['buyer','That’s me. Can you mark the one with hot sauce?'],
        ['seller','Already did. Look for the red sticker.'],
      ]},
      {kind:'Stock and substitutions', lines:[
        ['buyer','Do you have any everything bagels left?'],
        ['seller','We’re out. I’ve got plain and sesame.'],
        ['buyer','Sesame works. Same order, just swap the bagel.'],
        ['seller','Got it. I’ll update the ticket.'],
      ]},
    ],
    nearby:[
      [['first','Yo, I’m by the deli on Willoughby.'],['second','I can hear you. I’m by the brownstone with the tree.'],['first','I see you. Meet me at the corner.']],
      [['first','You getting anything from the bodega?'],['second','Yeah, my pickup’s ready. Walk with me?'],['first','For sure. I’m on your side of the street.']],
      [['first','Are you on this block? I just got here.'],['second','Two doors down, by the stoop.'],['first','Got it. I’ll come your way.']],
    ],
  },
};

const direction = {
  buyer:'[naturally, to the person at the counter]',
  seller:'[warmly and conversationally, at the counter]',
  first:'[casually, talking to a nearby friend]',
  second:'[casually, replying to a nearby friend]',
};
const voiceSlot=(city,role)=>`preview-${city}-${role}`;
function previewClip(city,role,text) {
  let hash=2166136261;
  for(const char of text)hash=Math.imul(hash^char.codePointAt(0),16777619);
  return `${voiceSlot(city,role)}-${(hash>>>0).toString(36)}`;
}

export function previewVoiceLines() {
  const lines={};
  for(const [city,{trade,nearby}] of Object.entries(cities)){
    const scripts=[...trade.map(scene=>scene.lines),...nearby];
    for(const [role,text] of scripts.flat()){
      lines[previewClip(city,role,text)]={speaker:voiceSlot(city,role),say:direction[role]+' '+text};
    }
  }
  return lines;
}

function shuffled(values, random) {
  const result = values.slice();
  for (let end = result.length - 1; end > 0; end--) {
    const index = Math.floor(random() * (end + 1));
    [result[end], result[index]] = [result[index], result[end]];
  }
  return result;
}

function timeLines(city, lines, delay) {
  let time = delay;
  return lines.map(([role, text]) => {
    const from = time;
    const clip = previewClip(city, role, text);
    const to = from + Math.max(2.05, durations[clip] ? durations[clip] + .24 : .65 + text.split(/\s+/).length * .32);
    time = to + .19;
    return { role, text, from, to, clip };
  });
}

export function cityPreviewDialogue(city, random = Math.random) {
  const { locale, trade, nearby } = cities[city];
  // Draw each complete exchange before repeating any. Replies share facts with the request.
  const trades = shuffled(trade, random);
  const conversations = shuffled(nearby, random);
  return loop => {
    const scene = trades[loop % trades.length];
    const shopping = timeLines(city, scene.lines, 2.1);
    const talking = timeLines(city, conversations[loop % conversations.length], .5);
    return {
      locale, tradeKind:scene.kind, shopping, talking,
      handoff:shopping.at(-1).from,
      tradeDuration:shopping.at(-1).to + 1.55,
      chatDuration:talking.at(-1).to + .75,
    };
  };
}
