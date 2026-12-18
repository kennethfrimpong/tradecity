import {banter} from './game-banter.js';
import {localizedCalls,parkCalls} from './game-call-languages.js';
import {commentaryLanguage} from './commentary.js';
// Event, voice slot, performance direction, alternate reads. Keep calls short enough
// to leave the next decision clear. Tools and the browser share these stable IDs.
const normal={
  'ludo-six':['maya','delighted','Six!','Roll again!','Another go!','Six on the die!','You get another roll.','That’s six.'],
  'ludo-double':['maya','amused','Two sixes!','Twice in a row!','Back-to-back sixes.','Two in a row. One more roll.'],
  'ludo-bust':['maya','matter of fact','Three sixes. Turn over.','Third six. Next player.','That’s the third. Next turn.','Three in a row costs the turn.'],
  'ludo-win':['maya','celebrating','All four home!','That’s a win!','That’s the fourth one in!','All home. Game over.'],
  'ludo-capture':['maya','playful','Capture!','Back to the yard.','That’s a capture.','That piece goes back.','Sent to the start.','A clean take.','Off the track.'],
  'ludo-reverse':['maya','incredulous','Backkick!','What a backkick!','Caught from behind.','Backwards for the capture.','Reverse take.'],
  'ludo-sidekick':['maya','excited','Sidekick!','What a sidekick!','Caught from the side.','Across for the take.','Sideways capture!'],
  'ludo-close':['maya','sympathetic','Oh, so close!','Right at the doorstep!','One more stretch and it was home.','Caught on the final stretch!'],
  'ludo-block':['maya','grinning','Blockade!','The lane is blocked.','Two together. No way through.','That shuts the lane.'],
  'ludo-home':['maya','relieved','Safe at home.','That one’s in!','Home sweet home.','One more safely in.','That piece is home.'],
  'ludo-last':['maya','excited','One to go!','Last one out!','Three in. One left.','Just the last piece now.'],
  'oware-chain':['maya','delighted','What a harvest!','Look at that sweep!','Several pits in one move.','A whole run of seeds!'],
  'chess-mate':['maya','quietly decisive','Checkmate.','That’s mate.','The king has no escape.'],
  'chess-promotion':['maya','quietly impressed','Promotion.','Through to the last rank.','A new piece on the board.','The pawn breaks through.'],
  'dame-chain':['maya','surprised','Another jump!','What a run!','Multiple captures!','Straight into another jump.'],
  'dominoes-last':['maya','anticipating','One tile left.','Down to one.','Just one domino now.','One more to play.'],
  'dots-chain':['maya','amused','Box after box!','The chain keeps going!','The boxes keep coming.','Several in one turn.'],
  'pool-pot':['maya','approving','Nicely potted.','Clean finish.','Straight in.','That finds the pocket.'],
  'bowling-strike':['maya','bright','Strike!','All ten!','Down they go!','Not a pin left!','Ten in one.'],
  'bowling-double':['maya','excited','Double!','Two in a row!','Back-to-back strikes.','That’s strike number two.'],
  'bowling-turkey':['maya','triumphant','That’s a turkey!','Three straight strikes!','Three in a row!','A third straight strike.'],
  'bowling-spare':['maya','pleased','Spare!','Cleaned it up!','Got the rest.','Cleared on the second ball.'],
  'golf-close':['maya','hushed','Beautiful touch.','Right by the cup.','Just short of dropping.','That leaves a short one.'],
  'golf-in':['maya','satisfied','It drops.','In the cup.','Down it goes.','That finishes the hole.'],
  'kart-finish':['maya','excited','Over the line!','Chequered flag!','And across!','That’s the finish.'],
  'maze-finish':['maya','proud','You made it out!','Through the gate!','There’s the exit!','Clear of the maze.'],
  'pilolo-last':['maya','encouraging','One stick left!','Find the last one!','Just one to find.','One still hidden.'],
  'hunter-escape':['maya','whispering','You lost them.','Keep moving.','Clear for now.','You got away.'],
  'hunter-caught':['maya','ominous','Caught.','Nowhere to hide.','The hunter got there.','That’s a catch.'],
  'archery-ten':['maya','impressed','A perfect ten!','Ten points!','Centre ring!','Full marks.'],
  'boat-finish':['maya','exhilarated','Across the finish!','Race complete!','Past the last marker!','That’s the line.'],
  'hockey-streak':['maya','quick and lively','Can’t stop scoring!','On a roll!','Another one slips through.','The goals keep coming.'],
  'tennis-rally':['maya','breathless','What a rally!','Nobody gave an inch!','Back and forth!','What an exchange.'],
  'football-streak':['maya','excited','Goal after goal!','What a run!','Another one in!','That run keeps going.'],
  'hoops-streak':['maya','confident','Heating up!','Nothing’s stopping you!','Another basket!','Scoring at will.'],
  'darts-streak':['maya','impressed','So consistent!','Found your rhythm!','On target again!','That aim is holding steady.'],
  'beat-streak':['maya','rhythmic','In the groove!','Keep that beat!','Right on time.','Every beat in place.']
};
// Maya gives the result and leaves space for the next move.
export const gameCalls={...normal};
for(const [event,takes] of Object.entries(banter))gameCalls['banter-'+event]=takes;
function addCalls(language,event,takes,calm,tone){
  const prefix=language==='en'?'':language+'-';
  const split=takes.length/2;
  gameCalls[prefix+event]=['maya',calm,...takes.slice(0,split)];
  gameCalls[prefix+'banter-'+event]=['kobby',tone,...takes.slice(split)];
}
for(const [language,events] of Object.entries(localizedCalls)){
  for(const [event,takes] of Object.entries(events))addCalls(language,event,takes,normal[event][1],banter[event][1]);
}
const parkEvents=new Set(Object.keys(parkCalls.en).map(k=>'park-'+k));
for(const [language,events] of Object.entries(parkCalls)){
  for(const [cue,takes] of Object.entries(events))addCalls(language,'park-'+cue,takes,'warm','deadpan');
}
export const callKey=(event,n)=>'call-'+event+'-'+(n+1);
export const ludoCaptions={
  'ludo-bust':'Three sixes!', 'ludo-win':'All four home!', 'ludo-sidekick':'Sidekick!', 'ludo-reverse':'Backkick!', 'ludo-capture':'Capture!',
  'ludo-close':'So close!', 'ludo-block':'Blockade!', 'ludo-home':'Home!',
  'ludo-last':'One to go!', 'ludo-six':'Six!', 'ludo-double':'Double six!'
};
export function ludoCaption(event){
  return localizedCalls[commentaryLanguage()]?.[event]?.[0]??ludoCaptions[event];
}
export function ludoEvent(round){
  const m=round.last;
  if(m?.thirdSix)return 'ludo-bust';
  if(!m||m.skipped)return;
  if(m.home&&round.winner===m.seat)return 'ludo-win';
  if(m.pair)return m.pair.every(d=>d===6)?'ludo-double':m.pair.includes(6)?'ludo-six':undefined;
  if(m.banked)return 'ludo-capture';
  if(m.index==null)return m.roll===6?(round.sixes===2?'ludo-double':'ludo-six'):undefined;
  if(m.home)return round.tokens[m.seat].filter(p=>p===56).length===3?'ludo-last':'ludo-home';
  if(m.captured){
    if(m.side!=null)return 'ludo-sidekick';
    if(m.to<m.from)return 'ludo-reverse';
    if(m.returns?.some(r=>r.from>=45))return 'ludo-close';
    return 'ludo-capture';
  }
  if(round.tokens[m.seat].filter(p=>p===m.to).length>1&&m.to<51)return 'ludo-block';
}

// One announcer across venues. Prefer available recordings and fall back to a local voice in the same language.
export function gameAnnouncer(){
  const previous=new Map();
  let freeAt=0;
  return (event,has,now,random=Math.random,local=false,mode='normal',captions=false,language=commentaryLanguage())=>{
    if(mode==='off'||(!Object.hasOwn(normal,event)&&!parkEvents.has(event)))return;
    const kick=event==='ludo-sidekick'||event==='ludo-reverse';
    const major=kick||event==='chess-mate'||event==='ludo-close'||event==='ludo-win'||event==='ludo-capture'||event==='ludo-bust';
    if(now<freeAt-(major?2850:0))return;
    const pack=(language==='en'?'':language+'-')+(mode==='normal'?'':'banter-');
    const id=pack+event;
    if(!gameCalls[id])return;
    const keys=gameCalls[id].slice(2).map((_,i)=>callKey(id,i));
    let choices=keys.filter(key=>has(key));
    if(!choices.length&&local)choices=keys.map(k=>'local-'+k);
    if(!choices.length&&captions)choices=keys.map(k=>'text-'+k);
    const last=previous.get(id);
    if(!choices.length||last&&now-last.at<(kick?2200:choices.length>1?10000:30000))return;
    const take=k=>k.replace(/^(local|text)-/,'');
    // Play through the available lines before recycling any. A recording and
    // its local voice or caption count as the same line.
    const used=last?.used??new Set();
    let fresh=choices.filter(k=>!used.has(take(k)));
    if(!fresh.length){
      used.clear();
      fresh=choices.filter(k=>take(k)!==last?.key);
    }
    const key=fresh.length?fresh[Math.floor(random()*fresh.length)]:choices[0];
    used.add(take(key));
    previous.set(id,{key:take(key),at:now,used});freeAt=now+4600;
    return key;
  };
}
