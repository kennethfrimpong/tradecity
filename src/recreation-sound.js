import { ludoTravel, owareMoveDuration } from './terrace-rules.js';

export function contactDelay(game,state){
  if(game==='ludo')return ludoTravel(state?.last);
  if(game==='oware')return Math.max(0,owareMoveDuration(state?.last)-55);
  return 0;
}

export const gameEffects = {
  'victory-ludo-stack':['One glossy resin Ludo counter dropping onto three stacked counters, a satisfying solid double clack with a little hollow table resonance. One impact right at the start, no crowd or music.',.65,{variants:2}],
  'victory-ludo-slide':['Close foley of a small hard plastic playing counter skimming a varnished wooden board, a rising scrape then a sharp stop at half a second. No voices or music.',.7,{variants:2}],
  'victory-ludo-crowd':['Four friends around an outdoor Ludo table burst into delighted laughter, a quick high five and two cheers, fading out. Natural phone-distance perspective. No words or music.',2.25,{variants:2}],
  'victory-chess-tip':['A weighted ebony chess king tips on a thick walnut chessboard, a deep wooden knock followed by a short rolling wobble and stillness. Quiet room, no music or voices.',1.25,{variants:2}],
  'escort-boots':['Two security staff approach in heavy rubber-soled boots. Four quick offset footfalls on outdoor tiles, dry and close. No speech, no music.',.92,{variants:3}],
  'escort-grip':['Two hands grab sturdy jacket sleeves in quick succession, close tactile cotton bunching and a sharp cloth snap. No voices.',.54,{variants:3}],
  'escort-tug':['Brief burst of struggling fabric, a tight sleeve tugged twice with a buckle rattle, dry close foley. No voices.',.7,{variants:3}],
  'escort-chair':['Wooden outdoor dining chair creaks as the weight comes off it, feet scrape briefly on stone and settle. No voices.',.74,{variants:3}],
  'escort-scuff':['Rubber sneakers slipping and dragging over gritty pavement in short resisting steps. Dry outdoor foley.',.68,{variants:3}],
  'escort-heave':['Two adults exerting effort together on one short lift, nonverbal breathy exertion, playful, no speech or music.',.48,{variants:3}],
  'escort-throw':['Fast rush of clothing through air, light flapping jacket, a quick rising then falling swoosh without impact.',.78,{variants:3}],
  'escort-land':['Single slapstick seated landing on hard ground, low padded thump, then a short shoe skid and loose dust scattering. No voices.',.84,{variants:4}],
  'escort-crowd':['Several adults gasp then break into spontaneous amused laughter and a few claps outdoors. No speech or music.',2.1,{variants:4}],
  'game-chess-piece':['One close, soft wooden chess piece set on a varnished wooden board, outdoors, short dry tick, no voice or music.',.6,{variants:3}],
  'game-oware-seeds':['A quick scattering of hard dry seeds into the carved wooden cups of a Ghanaian Oware board, light overlapping clacks, close mic, no voices or music.',1.1,{variants:3}],
  'game-ludo-dice':['A small single dice rattles in a hand and bounces twice on a flat hard table, close, dry, no voice or music.',1.2,{variants:2}],
  'game-ludo-token':['One small light resin counter pushed a short distance on a painted wood board then stopped, close, dry, no voice or music.',.7,{variants:2}],
  'game-dame-piece':['A single round wood draughts counter slides and taps on a wooden checkerboard, close, dry, no voices or music.',.7,{variants:2}],
  'game-domino-tile':['One thick ivory resin domino tile snapped into place against another on a wooden table with a firm click, close, dry, no voice or music.',.7,{variants:2}],
  'game-crowd-watch':['Quiet outdoor group of fifteen adult bystanders watching a close board game in an Accra park, low conversational murmurs, a few amused sighs, intimate and unhurried, no clearly intelligible speech, no music.',7,{variants:2}],
  'game-crowd-cheer':['Small lively group of adult onlookers in an outdoor Ghanaian park reacting to the winning move, two surprised shouts and scattered hand claps spreading through the group, settles naturally, no stadium echo, no music.',3.3,{variants:2}],
  'game-crowd-laugh':['A natural wave of warm, friendly laughter from a mix of adults watching a board game close by outside, different pitches and timings, not a canned sitcom audience, no mocking, no music.',2.5,{variants:2}],
  'game-crowd-boo':['A brief, playful collective groan and one soft theatrical boo from a handful of adults at a friendly outdoor board game after a third six, trails off into a chuckle, no aggression, no stadium acoustics, no music.',2.4,{variants:2}],
  // Pool (8-ball at Parkside Billiards): each event picks its take, louder or softer with the hit.
  'game-pool-ball':['Two phenolic resin billiard balls colliding once at medium speed on a felt pool table, a single sharp bright clack with a short ring, close, dry, no voice or music.',.5,{variants:4}],
  'game-pool-kiss':['Two billiard balls barely touching on a felt table, one very soft quiet click, close, dry, no voice or music.',.5,{variants:2}],
  'game-pool-break':['A powerful eight-ball break shot: the cue ball smashes into a tight rack of fifteen pool balls with a loud explosive crack, then balls scatter, click against each other and thump off the cushions, close, no voice or music.',2.4,{variants:2}],
  'game-pool-cushion':['A pool ball rebounding once off the rubber cushion of a felt billiard table, a short muffled thump with a faint wooden rail knock, close, no voice or music.',.5,{variants:3}],
  'game-pool-rattle':['A pool ball rattling between the jaws of a corner pocket, two quick hard knocks against the cushion points, then the ball rolls back out across the felt, close, no voice or music.',.9,{variants:2}],
  'game-pool-pocket':['A pool ball dropping into a leather-lined drop pocket of a wooden billiard table and knocking against the balls already inside, a soft hollow clunk, close, no voice or music.',.9,{variants:3}],
  'game-pool-cue':['A chalked leather cue tip striking a pool cue ball, one crisp short tock, close, no voice or music.',.5,{variants:2}],
  'game-pool-roll':['Several billiard balls rolling slowly across a felt pool table, a soft continuous low rumble of the cloth, steady, no clicks, no voice or music.',5,{loop:true}],
  'game-pool-rack':['Racking pool balls: fifteen resin balls rolled and clacked together inside a wooden triangle on a felt table, the rack nudged tight and lifted off, close, no voice or music.',2.2],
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
  if(game==='ludo'&&state?.last){
    const m=state.last;
    if(m.thirdSix)return ['laugh'];
    if(m.captured)return [m.side!=null||m.to<m.from||m.returns?.some(r=>r.from>=45)?'gasp':'boo'];
    if(m.home)return ['clap'];
  }
  if((game==='dame'&&state?.last?.promotes)||(game==='oware'&&state?.last?.taken?.length>1))return ['cheer'];
  return null;
}
