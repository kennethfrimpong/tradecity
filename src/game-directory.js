// The home picker and the public guide use the same destinations. Keep this
// module free of rendering and physics imports so it can load before the city.
export const arcadeGames=[
  ['hockey','Air hockey',55,248,'Drag your mallet around your half or use the arrows. Sweep forward to strike, or press Rush. Bank shots off the rails. First to five.'],
  ['tennis','Table tennis',46,248,'Move across the baseline and return after one bounce. Block by lining up, or time a drive. Move forward for topspin and back for a slower cut. First to five.'],
  ['football','Foosball',55,258,'Slide your players together. The row nearest the ball is active. Time a kick as the ball reaches it. Bank off the walls or pass between rows. First to five.'],
  ['hoops','Free throw',46,258,'Line up horizontally. Hold and release Shoot or flick up. Lead the moving basket from shot three. Score two points for each basket in five attempts.'],
  ['darts','Darts',55,268,'Drag or use the arrows to aim. Hold to steady the reticle, then release before fatigue sets in. Clear 101 in four visits of three darts. Finish on a double or the inner bull. Going below zero, leaving one or missing the double busts the visit.'],
  ['beat','Pulse',106,246,'Press Tap when the moving light reaches the centre. A precise hit scores ten and a near hit scores three. The light speeds up over five attempts.'],
].map(([kind,name,x,z,rules])=>({kind,name,x,z,rules,arrival:'arena-'+kind}));

export const outdoorGames=[
  ['archery','Archery',172,305,'Play three arrows per stage at East Field. The board moves from 18 to 32, 50 and 70 metres. Score up to 120.'],
  ['boat','Speedboat Racing',201,306,'Race friends through 11 gates off East Beach. In practice, beat the 84-second rival or choose Free ride. Pass through the numbered gates in order. Steer with the arrows or the screen buttons. Ease off in turns. Watch for fins even on a free ride. Change course to dodge a charge. Hard impacts or losing your grip end your run.'],
].map(([kind,name,x,z,rules])=>({kind,name,x,z,rules,arrival:'arena-'+kind,y:0}));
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
    ['Hedge Maze','hedge-maze','hedge-maze'],['Pilolo','park-pilolo','pilolo'],['City Hunter · Hide & Seek','market-hide-seek','hide-and-seek'],
  ]],
  ['Field & water',outdoorGames.map(({name,arrival,kind})=>[name,arrival,kind==='archery'?'archery':'sunset-arcade',null,kind==='archery'?null:kind])],
  ['Sunset Arcade',arcadeGames.map(({name,arrival,kind})=>[name,arrival,kind==='archery'?'archery':'sunset-arcade',null,kind==='archery'?null:kind])],
].map(([title,rows])=>({title,games:rows.map(([name,arrival,slug,venue,anchor])=>({
  name,arrival,venue,guide:'/games/'+slug+'/'+(anchor?'#'+anchor:''),
}))}));
