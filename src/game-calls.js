import {banter} from './game-banter.js';
import {localizedCalls,parkCalls} from './game-call-languages.js';
import {commentaryLanguage} from './commentary.js';
// Event, voice slot, performance direction, alternate reads. Keep calls short enough
// to leave the next decision clear. Tools and the browser share these stable IDs.
const normal={
  'ludo-six':['maya','delighted','Six!','Roll again!','Another go!'],
  'ludo-double':['maya','amused','Two sixes!','Twice in a row!'],
  'ludo-bust':['maya','matter of fact','Three sixes. Turn over.','Third six. Next player.'],
  'ludo-win':['maya','celebrating','All four home!','That’s a win!'],
  'ludo-capture':['maya','playful','Capture!','Back to the yard.','That’s a capture.'],
  'ludo-reverse':['maya','incredulous','Backkick!','What a backkick!'],
  'ludo-sidekick':['maya','excited','Sidekick!','What a sidekick!'],
  'ludo-close':['maya','sympathetic','Oh, so close!','Right at the doorstep!'],
  'ludo-block':['maya','grinning','Blockade!','The lane is blocked.'],
  'ludo-home':['maya','relieved','Safe at home.','That one’s in!','Home sweet home.'],
  'ludo-last':['maya','excited','One to go!','Last one out!'],
  'oware-chain':['maya','delighted','What a harvest!','Look at that sweep!'],
  'chess-promotion':['maya','quietly impressed','Promotion.','Through to the last rank.'],
  'dame-chain':['maya','surprised','Another jump!','What a run!'],
  'dominoes-last':['maya','anticipating','One tile left.','Down to one.'],
  'dots-chain':['maya','amused','Box after box!','The chain keeps going!'],
  'pool-pot':['maya','approving','Nicely potted.','Clean finish.'],
  'bowling-strike':['maya','bright','Strike!','All ten!','Down they go!'],
  'bowling-double':['maya','excited','Double!','Two in a row!'],
  'bowling-turkey':['maya','triumphant','That’s a turkey!','Three straight strikes!'],
  'bowling-spare':['maya','pleased','Spare!','Cleaned it up!'],
  'golf-close':['maya','hushed','Beautiful touch.','Right by the cup.'],
  'golf-in':['maya','satisfied','It drops.','In the cup.'],
  'kart-finish':['maya','excited','Over the line!','Chequered flag!'],
  'maze-finish':['maya','proud','You made it out!','Through the gate!'],
  'pilolo-last':['maya','encouraging','One stick left!','Find the last one!'],
  'hunter-escape':['maya','whispering','You lost them.','Keep moving.'],
  'hunter-caught':['maya','ominous','Caught.','Nowhere to hide.'],
  'archery-ten':['maya','impressed','A perfect ten!','Ten points!'],
  'boat-finish':['maya','exhilarated','Across the finish!','Race complete!'],
  'hockey-streak':['maya','quick and lively','Can’t stop scoring!','On a roll!'],
  'tennis-rally':['maya','breathless','What a rally!','Nobody gave an inch!'],
  'football-streak':['maya','excited','Goal after goal!','What a run!'],
  'hoops-streak':['maya','confident','Heating up!','Nothing’s stopping you!'],
  'darts-streak':['maya','impressed','So consistent!','Found your rhythm!'],
  'beat-streak':['maya','rhythmic','In the groove!','Keep that beat!']
};
// Maya gives the result and leaves space for the next move.
export const gameCalls={...normal};
for(const [event,takes] of Object.entries(banter))gameCalls['banter-'+event]=takes;
for(const [language,events] of Object.entries(localizedCalls)){
  for(const [event,[plain,alternate,...jokes]] of Object.entries(events)){
    gameCalls[language+'-'+event]=['maya',normal[event][1],plain,alternate];
    gameCalls[language+'-banter-'+event]=['kobby',banter[event][1],...jokes];
  }
}
const parkEvents=new Set(Object.keys(parkCalls.en).map(k=>'park-'+k));
for(const [language,events] of Object.entries(parkCalls)){
  const prefix=language==='en'?'':language+'-';
  for(const [cue,[plain,alternate,...jokes]] of Object.entries(events)){
    gameCalls[prefix+'park-'+cue]=['maya','warm',plain,alternate];
    gameCalls[prefix+'banter-park-'+cue]=['kobby','deadpan',...jokes];
  }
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
    const major=kick||event==='ludo-close'||event==='ludo-win'||event==='ludo-capture'||event==='ludo-bust';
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
