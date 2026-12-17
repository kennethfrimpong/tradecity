import {banter,ghanaBanter,nigeriaBanter} from './game-banter.js';
// Event, voice slot, performance direction, alternate reads. Keep calls short enough
// to leave the next decision clear. Tools and the browser share these stable IDs.
const normal={
  'ludo-six':['mate','delighted','Six!','Roll again!','Another go!'],
  'ludo-double':['mate','amused','Two sixes!','Twice in a row!'],
  'ludo-bust':['mate','matter of fact','Three sixes. Turn over.','Third six. Next player.'],
  'ludo-win':['mate','celebrating','All four home!','That’s a win!'],
  'ludo-capture':['fiifi','playful','Capture!','Back to the yard.','That’s a capture.'],
  'ludo-reverse':['fiifi','incredulous','Backkick!','What a backkick!'],
  'ludo-sidekick':['fiifi','excited','Sidekick!','What a sidekick!'],
  'ludo-close':['fiifi','sympathetic','Oh, so close!','Right at the doorstep!'],
  'ludo-block':['mate','grinning','Blockade!','The lane is blocked.'],
  'ludo-home':['mate','relieved','Safe at home.','That one’s in!','Home sweet home.'],
  'ludo-last':['mate','excited','One to go!','Last one out!'],
  'oware-chain':['akosua','delighted','What a harvest!','Look at that sweep!'],
  'chess-promotion':['shopM','quietly impressed','Promotion.','Through to the last rank.'],
  'dame-chain':['akosua','surprised','Another jump!','What a run!'],
  'dominoes-last':['akosua','anticipating','One tile left.','Down to one.'],
  'dots-chain':['mate','amused','Box after box!','The chain keeps going!'],
  'pool-pot':['shopM','approving','Nicely potted.','Clean finish.'],
  'bowling-strike':['fiifi','bright','Strike!','All ten!','Down they go!'],
  'bowling-double':['fiifi','excited','Double!','Two in a row!'],
  'bowling-turkey':['fiifi','triumphant','That’s a turkey!','Three straight strikes!'],
  'bowling-spare':['fiifi','pleased','Spare!','Cleaned it up!'],
  'golf-close':['shopM','hushed','Beautiful touch.','Right by the cup.'],
  'golf-in':['shopM','satisfied','It drops.','In the cup.'],
  'kart-finish':['fiifi','excited','Over the line!','Chequered flag!'],
  'maze-finish':['ama','proud','You made it out!','Through the gate!'],
  'pilolo-last':['ama','encouraging','One stick left!','Find the last one!'],
  'hunter-escape':['crowdM1','whispering','You lost them.','Keep moving.'],
  'hunter-caught':['crowdM1','ominous','Caught.','Nowhere to hide.'],
  'archery-ten':['adwoa','impressed','A perfect ten!','Ten points!'],
  'boat-finish':['fiifi','exhilarated','Across the finish!','Race complete!'],
  'hockey-streak':['adwoa','quick and lively','Can’t stop scoring!','On a roll!'],
  'tennis-rally':['adwoa','breathless','What a rally!','Nobody gave an inch!'],
  'football-streak':['adwoa','excited','Goal after goal!','What a run!'],
  'hoops-streak':['adwoa','confident','Heating up!','Nothing’s stopping you!'],
  'darts-streak':['adwoa','impressed','So consistent!','Found your rhythm!'],
  'beat-streak':['esi','rhythmic','In the groove!','Keep that beat!']
};
// Normal keeps the original recording IDs. A recording in another pack must
// never silently change the player's chosen tone or the spoken language.
const packs={banter,gh:ghanaBanter,ng:nigeriaBanter};
export const gameCalls={...normal};
for(const [pack,events] of Object.entries(packs)){
  for(const [event,takes] of Object.entries(events))gameCalls[pack+'-'+event]=takes;
}
export const callKey=(event,n)=>'call-'+event+'-'+(n+1);
export const ludoCaptions={
  'ludo-bust':'Three sixes!', 'ludo-win':'All four home!', 'ludo-sidekick':'Sidekick!', 'ludo-reverse':'Backkick!', 'ludo-capture':'Capture!',
  'ludo-close':'So close!', 'ludo-block':'Blockade!', 'ludo-home':'Home!',
  'ludo-last':'One to go!', 'ludo-six':'Six!', 'ludo-double':'Double six!'
};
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

// One announcer across venues. Prefer available recordings and fall back to a local Ludo voice.
export function gameAnnouncer(){
  const previous=new Map();
  let freeAt=0;
  return (event,has,now,random=Math.random,local=false,mode='normal',captions=false)=>{
    if(mode==='off'||!Object.hasOwn(normal,event))return;
    const kick=event==='ludo-sidekick'||event==='ludo-reverse';
    const major=kick||event==='ludo-close'||event==='ludo-win'||event==='ludo-capture'||event==='ludo-bust';
    if(now<freeAt-(major?2850:0))return;
    const pack=mode==='normal'?'':Object.hasOwn(packs,mode)&&Object.hasOwn(packs[mode],event)?mode+'-':'banter-';
    const id=pack+event;
    const keys=gameCalls[id].slice(2).map((_,i)=>callKey(id,i));
    let choices=keys.filter(key=>has(key));
    const ludo=Object.hasOwn(ludoCaptions,event);
    if(!choices.length&&local&&ludo){
      choices=pack?keys.map(k=>'local-'+k):['local-'+event];
    }
    if(!choices.length&&!pack&&['ludo-capture','ludo-close','ludo-reverse','ludo-sidekick'].includes(event)&&has('game-commentator-setback')){
      choices=['game-commentator-setback'];
    }
    if(!choices.length&&ludo&&captions)choices=keys.map(k=>'text-'+k);
    const last=previous.get(id);
    if(!choices.length||last&&now-last.at<(kick?2200:choices.length>1?10000:30000))return;
    const fresh=choices.filter(k=>k!==last?.key);
    const key=fresh.length?fresh[Math.floor(random()*fresh.length)]:choices[0];
    previous.set(id,{key,at:now});freeAt=now+4600;
    return key;
  };
}
