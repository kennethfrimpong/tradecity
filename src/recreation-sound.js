export const gameEffects = {
  'game-chess-piece':['One close, soft wooden chess piece set on a varnished wooden board, outdoors, short dry tick, no voice or music.',.6,{variants:3}],
  'game-oware-seeds':['A quick scattering of hard dry seeds into the carved wooden cups of a Ghanaian Oware board, light overlapping clacks, close mic, no voices or music.',1.1,{variants:3}],
  'game-ludo-dice':['A small single dice rattles in a hand and bounces twice on a flat hard table, close, dry, no voice or music.',1.2,{variants:2}],
  'game-ludo-token':['One small light resin counter pushed a short distance on a painted wood board then stopped, close, dry, no voice or music.',.7,{variants:2}],
  'game-dame-piece':['A single round wood draughts counter slides and taps on a wooden checkerboard, close, dry, no voices or music.',.7,{variants:2}],
  'game-domino-tile':['One thick ivory resin domino tile snapped into place against another on a wooden table with a firm click, close, dry, no voice or music.',.7,{variants:2}],
  'game-crowd-watch':['Quiet outdoor group of fifteen adult bystanders watching a close board game in an Accra park, low conversational murmurs, a few amused sighs, intimate and unhurried, no clearly intelligible speech, no music.',7,{variants:2}],
  'game-crowd-cheer':['Small lively group of adult onlookers in an outdoor Ghanaian park reacting to the winning move, two surprised shouts and scattered hand claps spreading through the group, settles naturally, no stadium echo, no music.',3.3,{variants:2}],
  'game-crowd-laugh':['A natural wave of warm, friendly laughter from a mix of adults watching a board game close by outside, different pitches and timings, not a canned sitcom audience, no mocking, no music.',2.5,{variants:2}],
  'game-crowd-boo':['A brief, playful collective groan and one soft theatrical boo from a handful of adults at a friendly outdoor board game after an unlucky roll, trails off into a chuckle, no aggression, no stadium acoustics, no music.',2.4,{variants:2}],
  'game-pool-ball':['Two glossy resin pool balls colliding once on a felt table, a single sharp bright clack, close, dry, no voice or music.',.5,{variants:3}],
  'game-pool-cushion':['A pool ball bouncing once off the rubber cushion of a felt billiard table, a short dull thud, close, no voice or music.',.5,{variants:2}],
  'game-pool-pocket':['A pool ball dropping into a leather corner pocket of a billiard table and settling with a soft knock, close, no voice or music.',.9,{variants:2}],
  'game-pool-cue':['A chalked leather cue tip striking a pool cue ball, one crisp short tock, close, no voice or music.',.4,{variants:2}],
  'game-activity-start':['One short bright hand-blown referee whistle at a friendly outdoor park race, natural quick breath, no voices or music.',.8],
  'game-activity-found':['Hands briefly brush through short grass and pick up a dry wooden stick, close, subtle, no voices or music.',.8,{variants:2}],
};

export const commentatorLines = {
  'game-commentator-start': '[warm, conversational] Here we go. Pull up a chair if you want to watch.',
  'game-commentator-finish': '[impressed] That’s the game. Well played, both of you.',
  'game-commentator-draw': '[lightly amused] It ends level. You’ll have to play that one again.',
  'game-commentator-check': '[quietly excited] Check. Let’s see how they get out of that.',
  'game-commentator-capture': '[impressed] That capture opens up the board.',
  'game-commentator-setback': '[amused] Ah, back to the yard. That’s Ludo for you.',
  'game-commentator-maze': '[cheerful] They made it through the maze!',
  'game-commentator-pilolo': '[cheerful] That’s the last one. Bring the sticks back to the lawn.',
  'game-commentator-seek': '[playful] Time’s up. Let’s see who stayed hidden.',
  'game-commentator-dispatch': '[pleased] Last stop. That route’s complete.',
};

const piece={chess:'game-chess-piece',oware:'game-oware-seeds',dame:'game-dame-piece',dominoes:'game-domino-tile'};

export function boardSound(game,state){
  const last=state?.last;
  if(!last)return null;
  if(game==='ludo')return last.index===undefined?'game-ludo-dice':'game-ludo-token';
  return last.drew||last.passed?null:piece[game];
}

export function boardReaction(game,state){
  if(Number.isInteger(state?.winner)){
    const won=state.winner!==-1;
    const reaction=won?'cheer':'laugh';
    return state.difficulty?[reaction]:[reaction,won?'finish':'draw'];
  }
  if(game==='chess'&&state?.last?.san?.endsWith('+'))return ['cheer','check'];
  if(game==='ludo'&&state?.last?.captured)return ['boo'];
  if((game==='dame'&&state?.last?.promotes)||(game==='oware'&&state?.last?.taken?.length>1))return ['cheer'];
  return null;
}
