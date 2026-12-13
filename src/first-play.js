import './first-play.css';

// Mounted above the actual game. No quiz or practice requirement.
export const lessons={
  chess:['Chess','Select a piece to see its legal squares.'],
  oware:['Oware','Choose a pit on your side to sow its seeds.'],
  ludo:['Ludo','Flick the die or use Roll, then pick a highlighted token.'],
  dame:['Checkers','Pick a piece. Available captures take priority.'],
  dominoes:['Dominoes','Choose a tile that matches either end.'],
  dots:['Dots and Boxes','Connect two dots. Complete a box to go again.'],
  'kite-calabash':['Kite & Calabash','Choose a card matching the suit or number on top.'],
  'eight-ball':['8-Ball Pool','Use the guide to line up a shot, then set its power.'],
  golf:['Lakeside Golf','Choose a club and drag across the course to aim.'],
  kart:['Palm Circuit','Steer on the left. Hold Gas on the right or use Auto gas. On a keyboard use WASD.'],
  bowling:['Sunset Lanes','Flick forward on the lane or hold Roll for power.'],
  pilolo:['Pilolo','Choose a search area, find the glowing sticks and return.'],
  maze:['Hedge Maze','Collect the markers before reaching the exit.'],
  seek:['City Hunter','Hide across the city or hunt as a giant animal. One surviving hider wins for the team.'],
  hockey:['Air hockey','Move the mallet with a drag. Rush adds a forward sweep.'],
  tennis:['Table tennis','Move across the baseline. Drive after the bounce.'],
  football:['Foosball','Slide your rows and kick with the highlighted one.'],
  hoops:['Free throw','Aim across the lane, then hold and release or flick up.'],
  darts:['Darts','Hold, aim and release. Clear 101 and end with a double.'],
  beat:['Pulse','Tap as the light crosses the centre.'],
  archery:['East Field','Drag on the field and release. The board moves back after each set of three.'],
  boat:['East Beach','Pick a race or free ride. Watch for fins in both modes. Change course when a shark charges.']
};
export function teach(id,replay=false){
  const lesson=lessons[id],parent=[...document.querySelectorAll('dialog[open]')].at(-1);
  if(!lesson||!parent||document.querySelector('.coach[open]'))return;
  const key='tc.guide.v1.'+id;
  try{if(!replay&&new URLSearchParams(location.search).get('tutorial')!=='1'&&localStorage.getItem(key))return;}catch{}
  const [title,action]=lesson;
  const find=selector=>[...parent.querySelectorAll(selector)].find(e=>e.getClientRects().length);
  const steps=(find('.sport-scene')?[
    [find('.sport-keys'),action],
    [find('.sport-top div'),'Check your score and progress here.'],
    [find('.sport-top button'),'Leave here to return to the city.']
  ]:[
    [find('.game-lobby-lead,.rec-primary,.maze-primary'),'Start here. '+action],
    [find('.game-lobby-rank-action button,.game-lobby-ranks h2'),'See this week’s standings here.'],
    [find('.rec-close,button[aria-label^="Close"]'),'Close this panel to return to the city.']
  ]).filter(([el])=>el);
  if(!steps.length)return;
  const layer=document.createElement('dialog');
  layer.className='coach';layer.setAttribute('aria-label',title+' tour');
  layer.innerHTML='<i></i><article><strong></strong><p aria-live="polite"></p><footer><button>Skip</button><button>Next</button></footer></article>';
  const [highlight,card]=layer.children,[skip,next]=card.querySelectorAll('button');
  let i=0;
  const close=()=>layer.close();
  function show(){
    const [el,copy]=steps[i];
    if(!el.isConnected)return close();
    el.scrollIntoView({block:'nearest',behavior:'instant'});
    card.querySelector('strong').textContent=title+'   ·   '+(i+1)+' / '+steps.length;
    card.querySelector('p').textContent=copy;
    next.textContent=i===steps.length-1?'Done':'Next';
    const r=el.getBoundingClientRect(),h=card.offsetHeight,w=card.offsetWidth;
    Object.assign(highlight.style,{left:r.left-4+'px',top:r.top-4+'px',width:r.width+8+'px',height:r.height+8+'px'});
    const above=r.top-h-16,below=r.bottom+16;
    const top=below+h<innerHeight-8?below:above;
    card.style.top=Math.max(8,Math.min(top,innerHeight-h-8))+'px';
    card.style.left=Math.max(8,Math.min((r.left+r.right-w)/2,innerWidth-w-8))+'px';
  }
  skip.onclick=close;next.onclick=()=>++i===steps.length?close():show();
  parent.addEventListener('close',close);
  window.addEventListener('resize',show);
  layer.onclose=()=>{
    window.removeEventListener('resize',show);parent.removeEventListener('close',close);
    try{localStorage.setItem(key,'1');}catch{}
    layer.remove();
  };
  document.body.append(layer);layer.showModal();next.focus();show();
}
