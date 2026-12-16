// Production takes to replace single local transients once approved.
// The original Web Audio version always covers slow networks or missing files.
export const gameImpacts={
  'impact-tennis-hit':['One close, crisp table tennis paddle pop with a short hollow plastic overtone.',.5],
  'impact-tennis-wood':['One light ping pong ball bouncing once on a regulation table, short dry tick.',.5],
  'impact-hockey-hit':['Single air hockey striker knocking a hard puck, sharp plastic crack.',.5],
  'impact-hockey-rail':['Single hard nylon puck glancing off an aluminium air hockey rail.',.5],
  'impact-football-hit':['One sharp foosball kick, crisp resin tap over a small wooden cabinet resonance.',.5],
  'impact-football-wood':['One light tabletop football rebound on the wood of a foosball cabinet.',.5],
  'impact-hoops-point':['Single clean basketball net swish, soft nylon snap, no rim contact.',.75],
  'impact-hoops-rail':['One basketball hitting the front edge of a metal rim, short metallic round clunk.',.6],
  'impact-darts-board':['A single dry and dull impact on a compressed sisal board, close microphone.',.5],
  'impact-golf-driver':['One driver striking a ball off a tee, a split-second titanium crack in open air.',.7],
  'impact-golf-iron':['One golf iron compressing a ball followed by the quiet rip of a tiny grass divot.',.62],
  'impact-golf-wedge':['One crisp high golf wedge contact and short soft turf brush.',.55],
  'impact-golf-putter':['A single quiet rounded putter tap on a golf ball, intimate close microphone.',.5],
  'impact-golf-cup':['One golf ball falling into the cup, short hollow double clink and settle.',.84],
  'impact-golf-water':['Golf ball breaking the surface of a still pond, compact plop and droplets.',.92],
  'impact-golf-sand':['One small ball impacting dry sand, soft thud with a granular tail.',.55],
  'impact-golf-pin':['Single brief thin metallic golf flagstick rattle from ball contact.',.58],
};
for(const take of Object.values(gameImpacts))take[0]+=' Immediate onset. Isolated one-shot. No music, crowd or speech.';
