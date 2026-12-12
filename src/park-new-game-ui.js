import { h } from './business/kit.js';
import { marketCard,marketSuits,marketPairs } from './kite-calabash-rules.js';
import { dotsEdges,dotsSize } from './dots-rules.js';
import { poolSurface,poolTable,ballGroup,groupName,cuePlace } from './park-pool-rules.js';
import { golfHoles,golfSpeed,maxPutts } from './park-golf-rules.js';
import { simulateBalls,simulatePool } from './park-ball-physics.js';
import './park-new-game-ui.css';

const button=(label,action,disabled=false)=>h('button.rec-control',{type:'button',onclick:action,disabled},label);
export function newGameStats(state) {
  if(state.game==='kite-calabash')return state.counts.map(count=>count+(count===1?' card':' cards'));
  if(state.game==='eight-ball')return state.groups.map((group,index)=>{
    if(!group)return 'Open table';
    return state.score[index]===7?'On the 8':`${groupName[group]} · ${state.score[index]}/7`;
  });
  if(state.game==='golf')return state.score.map((score,index)=>score+(state.done[index]?0:state.strokes[index])+' strokes');
  if(state.game==='mini-golf')return state.score.map((score,index)=>{
    const strokes=score+(state.done[index]?0:state.putts[index]);
    return strokes+(strokes===1?' stroke':' strokes');
  });
  return state.score;
}

// Original suit stamps, drawn in a shared 48-unit square.
const stamps=[
  'M18 9 Q18 1 24 1 Q30 1 30 9 M14 10 H34 M17 12 Q3 24 17 36 H31 Q45 24 31 12 Z M20 12 Q14 24 20 36 M28 12 Q34 24 28 36 M16 39 H32 M24 39 V46',
  'M6 7 H42 V41 H6 Z M6 18 L17 7 M6 31 L30 7 M9 41 L42 8 M22 41 L42 21 M34 41 L42 33 M18 8 L42 32 M6 9 L37 40 M6 23 L24 41 M30 7 L42 19',
  'M6 19 Q24 30 42 19 Q40 39 24 39 Q8 39 6 19 Z M6 19 Q24 9 42 19 M10 27 Q24 36 38 27 M22 10 Q18 7 22 4 M29 10 L32 6',
  'M24 3 L42 18 L24 37 L6 18 Z M24 3 V37 M6 18 H42 M24 37 Q41 41 27 46 M30 38 L37 34 L36 42 Z',
  'M24 2 L30 17 L46 24 L30 30 L24 46 L18 30 L2 24 L18 17 Z M8 8 L12 12 M40 8 L36 12 M8 40 L12 36 M40 40 L36 36'
];
function stamp(index){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 48 48');svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',stamps[index??4]);svg.append(path);return svg;
}
function describe(id){
  const {suit,number,effect}=marketCard(id);
  return suit===null?'Market day · choose a suit':[marketSuits[suit].name,number,effect].filter(Boolean).join(' ');
}
function cardFace(id){
  const {suit,number,effect}=marketCard(id);
  const group=marketSuits[suit];
  return h('span.kc-face',{dataset:{suit:group?.color??'wild'},title:describe(id)},
    h('strong',number??'✦'),stamp(suit),h('small',group?.name??'Market day'),
    effect&&group?h('i',number===3?'Again':number===6?'Turn':'Draw 1'):null);
}

export function kiteCalabashPanel(state,seat,move,animate=false){
  const active=seat===state.turn&&state.winner===null;
  const top=marketCard(state.top),suit=marketSuits[state.suit];
  const field=h('div.kc-choices',{hidden:true,role:'group','aria-label':'Card options'});
  const instruction=h('strong',active?(state.legal.length?'Play a raised card':'Take one card'):'Your hand');
  const hand=h('div.market-cards.kc-cards');
  const ring=h('section.kite-calabash.kc-table',{'aria-label':'Kite & Calabash',dataset:{animate}});
  function choose(card,event){
    const play=extra=>move({kind:'card',card,...extra});
    const wild=marketCard(card).suit===null;
    const pairs=marketPairs(state.hand,card);
    if(!wild&&!pairs.length)return play({});
    const opener=event.currentTarget;
    function close(){field.hidden=true;hand.hidden=false;opener.focus({preventScroll:true});}
    hand.hidden=true;field.hidden=false;
    field.replaceChildren(h('div.kc-line',h('strong',wild?'Choose the next suit':'Double sale · choose the finish'),button('Cancel',close)),
      h('div.kc-options',wild?marketSuits.map(({name,color},index)=>
        h('button',{type:'button',dataset:{suit:color},onclick:()=>play({suit:index})},stamp(index),name)):
        [button('Play one',()=>play({})),...pairs.map(pair=>button('Pair · '+marketSuits[marketCard(pair).suit].name,()=>play({pair}))) ]));
    field.querySelector('.kc-options button').focus({preventScroll:true});
  }
  const take=slot=>move({kind:'market-draw',slot});
  const row=h('div.kc-offer',state.market.map((id,slot)=>id==null?h('span.kc-empty'):
    h('button.kc-card',{type:'button',disabled:!active,onclick:()=>take(slot),'aria-label':'Take '+describe(id)+' and pass'},cardFace(id))));
  const deck=h('button.kc-deck',{type:'button',disabled:!active||!state.canDraw,onclick:()=>take(-1)},
    h('b',state.deckCount||'–'),state.deckCount?'Draw':state.canDraw?'Pass':'Empty');
  const banner=state.last?.pair!==undefined?'Double sale':state.counts.some(n=>n===1)?'Last card!':state.direction===1?'Clockwise':'Reverse';
  ring.append(h('div.kc-line',h('span.kc-suit',{dataset:{suit:suit.color}},stamp(state.suit),suit.name+(top.number?' or '+top.number:'')),
    h('span',banner+' '+(state.direction===1?'↻':'↺'))),
    h('div.kc-cloth',h('div.kc-discard',cardFace(state.top)),deck),
    h('div.kc-stall',h('div',h('strong','Open market'),h('small',seat===null?'Face up':'Take one and pass')),row));
  if(seat!==null){
    const cards=[...state.hand].sort((a,b)=>Number(state.legal.includes(b))-Number(state.legal.includes(a))||a-b);
    for(const id of cards){
      const playable=active&&state.legal.includes(id),pair=marketPairs(cards,id).length>0;
      hand.append(h('button.kc-card',{type:'button',disabled:!playable,dataset:{eventKey:'market-'+id},
        'aria-label':describe(id)+(pair?' · pair available':''),onclick:event=>choose(id,event)},
        cardFace(id),pair&&playable?h('span.kc-pair','×2'):null));
    }
    ring.append(h('div.market-hand.kc-hand',h('div.kc-line',instruction,h('span',cards.length+' in hand')),hand,field));
  }
  return ring;
}

export function dotsPanel(state,seat,move){
  const {columns,rows}=dotsSize;
  const grid=h('div.dots-board',{'aria-label':'Dots and Boxes board'});
  const position=(x,y)=>`left:${(x+.28)/(columns+.56)*100}%;top:${(y+.28)/(rows+.56)*100}%`;
  for(const [index,owner] of state.owners.entries()){
    if(owner===-1)continue;
    grid.append(h('span.dots-box',{style:position(index%columns+.5,Math.floor(index/columns)+.5),
      dataset:{owner},'aria-label':`Box ${index+1} claimed by player ${owner+1}`},owner===0?'◆':'●'));
  }
  for(const [index,edge] of dotsEdges.entries()){
    const owner=state.edges[index];
    const line=h('button.dots-edge',{type:'button',style:position(edge.x+(edge.horizontal?.5:0),edge.y+(edge.horizontal?0:.5)),
      dataset:{owner,last:state.last?.edge===index,edge:edge.horizontal?'horizontal':'vertical',eventKey:'edge-'+index},
      disabled:seat!==state.turn||owner!==-1||state.winner!==null,
      'aria-label':`${edge.horizontal?'Horizontal':'Vertical'} line at row ${edge.y+1}, column ${edge.x+1}`,
      onclick:()=>move({kind:'edge',edge:index})});
    grid.append(line);
  }
  for(let y=0;y<=rows;y++)for(let x=0;x<=columns;x++){
    grid.append(h('span.dots-pin',{style:position(x,y),'aria-hidden':'true'}));
  }
  return grid;
}

const palette=['#fbf4da','#e6ae39','#415ca7','#b94a3c','#83609e','#d47831','#326c4d','#854956','#252b28'];
const pocketNames=['northwest','north middle','northeast','southwest','south middle','southeast'];

export function ballPanel(state,seat,move,options,animate,locked) {
  const golf=state.game==='mini-golf';
  const replay=animate&&state.last?.start&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hole=golf?golfHoles[replay?state.last.hole:state.hole]:null;
  const surface=hole??poolSurface;
  const {width,height,radius}=surface;
  const shotActive=seat===state.turn&&!locked&&state.winner===null;
  const displaySeat=seat??state.turn;
  const picked=state.ballInHand&&options.cue;
  const origin=golf?state.positions[displaySeat]:picked||state.balls[0];
  const controls=h('div.stroke-controls');
  const field=h('div.ball-surface',{dataset:{game:state.game},style:`--surface-ratio:${width}/${height}`,
    'aria-label':golf?hole.name+' putting green':'8-ball table'});
  const inner=h('div.ball-field');
  field.append(inner);
  const area=(x,y)=>`left:${x/width*100}%;top:${y/height*100}%`;
  const ballStyle=(x,y)=>`${area(x,y)};width:${radius*2/width*100}%;aspect-ratio:1`;
  for(const [index,hole] of surface.holes.entries()){
    inner.append(h('button.ball-pocket',{type:'button',disabled:golf||!shotActive,tabIndex:golf?-1:0,
      style:`${area(hole.x,hole.y)};width:${(golf?.26:.123)/width*100}%`,
      'aria-label':golf?'Cup':`Call ${pocketNames[index]} pocket`,dataset:{selected:options.pocket===index},
      onclick:()=>{options.pocket=index;for(const [i,pocket] of inner.querySelectorAll('.ball-pocket').entries())pocket.dataset.selected=String(i===index);sync();}}));
  }
  if(golf){
    if(hole.slope){const {x,y,w,h:depth}=hole.slope;inner.append(h('span.putt-slope',{style:`${area(x,y)};width:${w/width*100}%;height:${depth/height*100}%`,
      title:'Slopes toward the lower rail'}));}
    for(const wall of hole.barriers)inner.append(h('span.putt-barrier',{style:`${area(wall.x,wall.y)};width:${wall.w/width*100}%;height:${wall.h/height*100}%`}));
    inner.append(h('span.putt-tee',{style:area(...hole.tee),'aria-hidden':'true'}));
  }else{
    inner.append(h('span.pool-baulk',{'aria-hidden':'true'}),h('span.pool-spot',{'aria-hidden':'true'}));
  }
  const aim=h('span.ball-aim',{'aria-hidden':'true'});
  inner.append(aim);
  const balls=golf?state.positions:state.balls;
  const last=state.last;
  const frames=replay?(golf?simulateBalls({surface,balls:[last.start],angle:last.angle,speed:golfSpeed(last.power),record:true}):
    simulatePool({table:poolTable,balls:last.start,angle:last.angle,speed:last.speed,spin:last.spin,record:true})).frames:null;
  function ball(index,point){
    const tint=golf?(index===displaySeat?'#fff6dc':'#e9b576'):palette[index===0?0:index===8?8:((index-1)%8)+1];
    const style=ballStyle(...point)+`;--ball-color:${tint}`;
    return h('span.game-ball',{style,dataset:{stripe:!golf&&index>8,cue:!golf&&index===0,ghost:golf&&index!==displaySeat},
      title:golf?index===displaySeat?'Your ball':'Other player’s ball':index===0?'Cue ball':`Ball ${index}`},
      !golf&&index>0?h('b',index):null);
  }
  const nodes=balls.map((point,index)=>{
    const moving=frames&&(!golf||last.seat===index);
    const start=moving?frames[0][golf?0:index]:index===0&&picked?picked:point;
    if(!start)return null;
    const node=ball(index,start);
    if(moving){
      let previous=start;
      const keyframes=frames.map(frame=>{
        const at=frame[golf?0:index];
        if(at)previous=at;
        return {left:`${previous[0]/width*100}%`,top:`${previous[1]/height*100}%`,
          opacity:at?1:0,transform:at?'translate(-50%,-50%)':'translate(-50%,-50%) scale(.25)'};
      });
      node.animate(keyframes,{duration:1400,fill:'forwards'});
    }
    return node;
  });
  inner.append(...nodes.filter(Boolean));
  const target=h('span.stroke-hint',{role:'status'});
  const angle=h('input',{type:'range',min:-180,max:180,step:1,dataset:{padStep:3},value:options.angle,disabled:!shotActive,
    oninput:()=>{options.angle=Number(angle.value);sync();}});
  const power=h('input',{type:'range',min:golf?1:5,max:100,dataset:{padStep:4},value:options.power,disabled:!shotActive,
    oninput:()=>{options.power=Number(power.value);sync();}});
  const degrees=h('small'),force=h('small');
  const onEight=!golf&&!state.breaking&&(state.groups[seat]?state.score[seat]===7:
    !balls.some((point,index)=>point&&ballGroup(index)===1)||!balls.some((point,index)=>point&&ballGroup(index)===2));
  const hit=h('button.rec-primary',{type:'button',onclick:()=>{
    move({kind:golf?'putt':'shot',angle:options.angle,power:options.power,pocket:options.pocket,cue:options.cue});
  }},golf?'Putt':state.breaking?'Break':'Shoot');
  let current=origin;
  const sync=()=>{
    hit.disabled=!shotActive||!current||onEight&&options.pocket==null||state.ballInHand&&!options.cue;
    aim.hidden=!shotActive||!current;
    if(current)aim.style.cssText=`${area(...current)};transform:rotate(${options.angle}deg);width:${12+options.power*.33}%`;
    degrees.textContent=options.angle+'°';
    force.textContent=options.power+'%';
    target.textContent=locked?'':state.ballInHand&&!options.cue?'Ball in hand. Tap the cloth to place the cue ball.':
      onEight&&options.pocket==null?'Call a pocket for the 8.':onEight?`Called ${pocketNames[options.pocket]} pocket`:'Tap the surface or use the aim control.';
  };
  inner.addEventListener('pointerup',event=>{
    if(!shotActive||event.target.closest('.ball-pocket'))return;
    const rect=inner.getBoundingClientRect();
    const x=(event.clientX-rect.left)/rect.width*width,y=(event.clientY-rect.top)/rect.height*height;
    if(state.ballInHand&&!options.cue){
      const placed=cuePlace(balls,x,y);
      if(!placed){target.textContent='Choose a clear spot away from the pockets.';return;}
      current=options.cue=placed;
      nodes[0]?.setAttribute('style',ballStyle(x,y)+';--ball-color:#fbf4da');
    }else if(current){
      options.angle=Math.round(Math.atan2(y-current[1],x-current[0])*180/Math.PI);
      angle.value=options.angle;
    }
    sync();
  });
  if(seat!==null)controls.append(
    h('div.stroke-status',target,state.ballInHand?button('Reposition cue ball',()=>{options.cue=null;current=balls[0];sync();},!shotActive):null),
    h('div.stroke-inputs',h('label',h('span','Aim',degrees),angle),
      h('label',h('span','Power',force),power),hit));
  sync();
  return h('section.ball-game',
    golf?h('div.course-strip',h('strong',`Hole ${(replay?last.hole:state.hole)+1}/${golfHoles.length} · ${hole.name}`),
      h('span',seat!==null?`${state.putts[seat]}/${maxPutts} putts`:null)):null,
    field,controls,
    golf&&state.cards.some(card=>card.length)?h('div.course-card',state.cards.map((card,index)=>h('span',`${index===seat?'You':'Player '+(index+1)} · ${card.join(' / ')||'—'}`))):null);
}
