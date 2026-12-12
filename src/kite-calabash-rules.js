export const marketSuits = [
  {name:'Lantern',mark:'✦',color:'brick'},
  {name:'Loom',mark:'▦',color:'indigo'},
  {name:'Calabash',mark:'◉',color:'forest'},
  {name:'Kite',mark:'◆',color:'gold'},
];

const deck = marketSuits.flatMap((_,suit)=>Array.from({length:8},(_,i)=>{
  const number=i+1;
  return {suit,number,effect:({3:'Play again',6:'Reverse',8:'Next draws 1'})[number]};
}));
deck.push(...Array.from({length:4},()=>({suit:null,number:null,effect:'Market day'})));
export const marketCard=id=>deck[id];

function shuffle(cards,random){
  for(let i=cards.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [cards[i],cards[j]]=[cards[j],cards[i]];
  }
  return cards;
}

export function kiteCalabash(seats,random) {
  const bag=shuffle(deck.map((_,i)=>i),random);
  const first=bag.findIndex(id=>marketCard(id).number===4);
  const discard=bag.splice(first,1);
  const hands=Array.from({length:seats},()=>bag.splice(-5));
  return {hands,bag,discard,market:bag.splice(-3),suit:marketCard(discard[0]).suit,direction:1,passes:0};
}

function restock(state,random){
  if(!state.bag.length&&state.discard.length>1){
    state.bag=shuffle(state.discard.splice(0,state.discard.length-1),random);
  }
  return state.bag.pop();
}

export function legalMarketCards(state,seat) {
  if(state.turn!==seat||state.winner!==null)return [];
  const number=marketCard(state.discard.at(-1)).number;
  return state.hands[seat].filter(id=>{
    const card=marketCard(id);
    return card.suit===null||card.suit===state.suit||card.number===number;
  });
}

// A pair clears two matching numbers. Only the finishing card triggers an effect.
export function marketPairs(hand,id){
  const number=marketCard(id)?.number;
  return number?hand.filter(other=>other!==id&&marketCard(other).number===number):[];
}

export function moveMarket(state,seat,move,random) {
  if(seat!==state.turn||state.winner!==null)return false;
  const seats=state.hands.length;
  const next=()=>{state.turn=(seat+state.direction+seats)%seats;};
  if(move.kind==='card'){
    const id=move.card, card=Number.isInteger(id)&&marketCard(id);
    if(!card||!legalMarketCards(state,seat).includes(id))return false;
    if(card.suit===null&&(!Number.isInteger(move.suit)||!marketSuits[move.suit]))return false;
    const hand=state.hands[seat];
    if(move.pair!==undefined&&!marketPairs(hand,id).includes(move.pair))return false;
    hand.splice(hand.indexOf(id),1);
    state.discard.push(id);
    if(move.pair!==undefined){
      hand.splice(hand.indexOf(move.pair),1);
      state.discard.push(move.pair);
    }
    state.suit=marketCard(state.discard.at(-1)).suit??move.suit;
    state.passes=0;
    state.last={seat,card:id,effect:card.effect};
    if(move.pair!==undefined)state.last.pair=move.pair;
    if(!hand.length){state.winner=seat;return true;}
    if(card.number===6&&seats===2){
      state.last.effect='Reverse · play again';
      return true;
    }
    if(card.number===3)return true;
    if(card.number===6)state.direction*=-1;
    next();
    if(card.number===8){
      const extra=restock(state,random);
      if(extra!==undefined){
        state.hands[state.turn].push(extra);
        state.last.queue=state.turn;
      }else state.last.effect='Deck empty';
    }
    return true;
  }
  if(move.kind!=='market-draw')return false;
  const slot=move.slot;
  if(!Number.isInteger(slot)||slot < -1||slot>=3 || slot>=0&&state.market[slot]==null)return false;
  const hand=state.hands[seat];
  const card=slot>=0?state.market[slot]:restock(state,random);
  if(slot>=0){
    state.market[slot]=restock(state,random)??null;
  }else if(card===undefined&&state.market.some(value=>value!=null))return false;
  // A pass is only legal when absolutely no action remains.
  if(card===undefined&&legalMarketCards(state,seat).length)return false;
  if(card!==undefined)hand.push(card);
  state.last={seat,drew:card!==undefined,slot};
  state.passes=card===undefined?state.passes+1:0;
  if(state.passes===seats){
    const count=Math.min(...state.hands.map(hand=>hand.length));
    const tied=state.hands.map((hand,index)=>hand.length===count?index:-1).filter(index=>index>=0);
    state.winner=tied.length===1?tied[0]:-1;
  }else next();
  return true;
}

export function marketBot(state,seat,level) {
  const hand=state.hands[seat];
  const suits=marketSuits.map((_,suit)=>hand.filter(id=>marketCard(id).suit===suit).length);
  const legal=legalMarketCards(state,seat).sort((a,b)=>{
    const merit=id=>{
      const card=marketCard(id);
      const blocks=card.number===3||card.number===8||card.number===6&&state.hands.length===2;
      const close=state.hands.some((other,index)=>index!==seat&&other.length<=2);
      const urgency=level==='advanced'&&close?(blocks?9:card.suit===null?6:0):0;
      return (marketPairs(hand,id).length?18:0)+(card.number===3?16:card.number===8?12:card.suit===null?-6:0)+(suits[card.suit]??0)+urgency;
    };
    return merit(b)-merit(a);
  });
  if(legal.length){
    const card=legal[0];
    const pair=marketPairs(hand,card).sort((a,b)=>suits[marketCard(b).suit]-suits[marketCard(a).suit])[0];
    return {kind:'card',card,pair:level==='easy'?undefined:pair,suit:suits.indexOf(Math.max(...suits))};
  }
  const slot=state.market.findIndex(id=>id!=null&&(marketCard(id).suit===state.suit||marketCard(id).suit===null));
  return {kind:'market-draw',slot:slot>=0?slot:state.bag.length||state.discard.length>1?-1:state.market.findIndex(id=>id!=null)};
}
