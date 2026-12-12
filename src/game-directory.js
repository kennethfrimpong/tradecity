// The home picker and the public guide use the same destinations. Keep this
// module free of rendering and physics imports so it can load before the city.
export const arcadeGames=[
  ['hockey','Air hockey',55,248,'Slide your striker into the puck. Use Boost just before contact to drive it through the far goal. First to five wins.'],
  ['tennis','Table tennis',46,248,'Move your paddle across the near end. Return the ball past the other paddle five times to win. Boost just before a return to speed it up.'],
  ['football','Foosball',55,258,'Cover your goal, then line up a return through the opposite opening. Boost at contact for a fast shot. First to five wins.'],
  ['hoops','Free throw',46,258,'Centre the ball under the hoop and press Shoot at the top of its rise. Each basket is worth two points. You get five shots.'],
  ['darts','Darts',55,268,'Aim in two directions and press Throw. The outer ring doubles the number and the narrow inner ring triples it. The centre scores 50. You get five darts.'],
  ['claw','Prize crane',46,268,'Move the claw sideways and forward or back. Press Drop directly over a prize. Each catch scores one point in five attempts. Prizes are for this round only.'],
  ['beat','Pulse',106,246,'Press Tap when the moving light reaches the centre. A precise hit scores ten and a near hit scores three. The light speeds up over five attempts.'],
].map(([kind,name,x,z,rules])=>({kind,name,x,z,rules,arrival:'arena-'+kind}));

export const gameGroups=[
  ['Sports',[
    ['Go-Kart Racing','park-kart','go-kart-racing','Palm Circuit · 1–8 players'],
    ['Bowling','park-bowling','bowling','Sunset Lanes · 1–4 players'],
    ['Lakeside Golf','park-golf','mini-golf','Lakeside Golf Club'],
    ['8-Ball Pool','terrace-eight-ball-a','8-ball-pool','Parkside Billiards'],
  ]],
  ['Boards & cards',[
    ['Oware (Mancala)','terrace-oware-a','oware'],['Chess','terrace-chess-a','chess'],
    ['Ludo','terrace-ludo-a','ludo'],['Checkers (Dame)','terrace-dame-a','checkers'],
    ['Dominoes','terrace-dominoes-a','dominoes'],['Dots and Boxes','terrace-dots-a','dots-and-boxes'],
    ['Kite & Calabash','terrace-kite-calabash-a','kite-and-calabash'],
  ]],
  ['Around the city',[
    ['Hedge Maze','hedge-maze','hedge-maze'],['Pilolo','park-pilolo','pilolo'],['Hide & Seek','market-hide-seek','hide-and-seek'],
  ]],
  ['Sunset Arcade · Solo',arcadeGames.map(({name,arrival,kind})=>[name,arrival,'sunset-arcade',null,kind])],
].map(([title,rows])=>({title,games:rows.map(([name,arrival,slug,venue,anchor])=>({
  name,arrival,venue,guide:'/games/'+slug+'/'+(anchor?'#'+anchor:''),
}))}));
