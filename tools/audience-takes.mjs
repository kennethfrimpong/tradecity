// The original crowd files stay at indices 0 and 1. Each new take has
// different blocking, intensity and timing, even when the cue is identical.
const reactions={
  watch:[
    'Nearby spectators whisper among themselves, then stop to follow a move. Faint fabric movement.',
    'A low hum of conversation behind a park bench, two quiet chuckles at the end.',
    'A hush falls across a small group. One intake of breath and the murmur resumes.',
    'Four onlookers lean closer, a shoe scuffs the ground, subdued murmurs spread.',
  ],
  cheer:[
    'An excited whoop leads a ripple of short applause from six spectators.',
    'Two friends clap fast, an amused whistle farther back, a few answering shouts.',
    'Brief stunned silence broken by a single high cheer and three deep answering voices.',
    'A sharp joyful yell and a pair of overlapping handclaps, others join late.',
  ],
  laugh:[
    'A low chuckle sets off a short contagious laugh from three other spectators.',
    'One surprised snort then several soft stifled laughs.',
    'Two friends trade breathy giggles, the second laughs a little longer.',
    'Short burst of delighted disbelief from the back row, fading quickly.',
  ],
  boo:[
    'A short disappointed groan from several spectators, one wry sigh at the end.',
    'Two low playful boos, then a quick chuckle from a friend nearby.',
    'One long descending group sigh, shoulders dropping, no anger.',
    'Brief collective wince, then one soft groan and an amused exhale.',
  ],
  gasp:[
    'A sharp intake of breath by three friends at a sudden reversal.',
    'One startled gasp, then a much quieter echo from the person beside them.',
    'A close quick gasp followed by a burst of delighted disbelief.',
    'Short breathless reaction to an unexpected move, a low collective ooh.',
  ],
  clap:[
    'Two spectators give a few respectful scattered hand claps.',
    'Five crisp claps at different distances, modest approval.',
    'A pair of hands clap twice, then a single reply further away.',
    'Brief light applause with a small approving hum.',
  ],
};
const places={
  'street-day':['Two friends drift past in mid conversation, receding footsteps.','A handcart rolls by with a small rattle.','A minibus slows down, pneumatic brake hiss in the distance.'],
  'street-night':['Soft distant motorbike coasting down a quiet road.','Frogs chirp briefly, then settle back into the night.','A faraway gate closes softly, footsteps fade away.'],
  kitchen:['A ladle stirs a deep pot, tapping the rim.','Ceramic plates set on a counter in quick succession.','A distant burst of stove sizzle then a lid placed gently.'],
  arcade:['A shopping trolley with one quiet squeaky wheel passing on tile.','Light footsteps and paper shopping bags inside a tall atrium.','Distant elevator arrival chime with soft doors opening.'],
  garden:['Two small birds answer each other from different trees.','Quick breeze through broad palm leaves with a faint rustle.','Jogging footsteps pass on a gravel path.'],
  market:['A wooden crate is put down nearby, produce gently settling.','A trader folds a paper bag, distant crowd hum.','The soft clatter of a stall being arranged, a canvas canopy flaps.'],
};
export function audienceTakes(sounds){
  for(const [kind,lines] of Object.entries(reactions)){
    const key='game-crowd-'+kind;
    const extra=lines.map(line=>line+' Natural small outdoor audience, no stadium reverb, no words or music.');
    const [prompt,seconds]=sounds[key]??[null,kind==='clap'?1.6:1.25];
    const scripts=prompt?[prompt,prompt,...extra]:extra;
    sounds[key]=[scripts[0],seconds,{variants:scripts.length,scripts}];
  }
  for(const [zone,lines] of Object.entries(places)){
    const scripts=lines.map(line=>line+' Natural field recording, subtle middle distance, fade to quiet. No words or music.');
    sounds['scene-'+zone]=[scripts[0],4,{variants:scripts.length,scripts}];
  }
}
