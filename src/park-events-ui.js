import {ruleStrip} from './board-rules-ui.js';
import {finishGame} from './daily-games.js';
import {fullBoard} from './competition.js';
import {pulse} from './game-touch.js';
import {teach} from './first-play.js';
import {arenaSession} from './arena-session.js';
import {stationNear,playStation} from './arena-gallery.js';
import {createSportsGround} from './sports-world.js';
import {laneAt} from './sports-layout.js';
import { npcLevelLabel, npcLevels, npcRankingMode } from './npc-difficulty.js';
import { calibrateNpcMatch, npcDifficultyPicker, npcMatchNote, npcMatchSettings } from './npc-difficulty-ui.js';
import { ballPanel, dotsPanel, newGameStats } from './park-new-game-ui.js';
import { createPoolPlay } from './park-pool-play.js';
import { createPiloloVisuals } from './pilolo-visuals.js';
import { matchFeedback } from './game-sound-cues.js';
import { createPool3D,poolRest,poolWalkStep } from './park-pool-3d.js';
import { golfHoles } from './park-golf-rules.js';
import { playInput } from './play-input.js';
import { createLakesideGolfView } from './lakeside-golf-view.js';
import { nearestParkTable } from './accra-park-layout.js';
import {venueResult} from './venue-show.js';
import { gameLobby,matchLineup, matchOutcome, resultAction, resultPresenter } from './match-presentation.js';
import { uiIcon } from './ui-icons.js';
import * as THREE from 'three';
import { h } from './business/kit.js';
import { createSportsVenue } from './sports-venue.js';
import { advanceRace,drive } from './palm-circuit.js';
import { isSport,atEvent,eventCapacity,eventModes,eventScoreLabel,events,isGolf,isParkTableEvent,modeLabel,onPuttingCourse,parkEventTable,piloloMaxSticks,piloloScopes,shotPace,supportsSolo } from './recreation-layout.js';
import { parkTableArrivalId } from './accra-park-layout.js';
import { eventSnapshot,thinkingTime,finishHunt,modernEventGames,npcAction,parkOpponent,piloloPace,playEvent,piloloComplete,rivalSticks,startEvent,takeStick } from './park-event-rules.js';
import { damePuzzleCount, dots } from './park-table-rules.js';
import { actor } from './visit-people.js';
import { activityInvite } from './activity-invite.js';
import { drawRecreation } from './terrace-ui.js';
import './park-events-ui.css';

const action=(text,onclick,style='',disabled=false,key)=>h('button',{className:style==='primary'?'rec-primary':'rec-control',
  type:'button',onclick,disabled,dataset:key?{eventKey:key}:undefined},text);
const instructions={
  dots:'Draw one line between two dots. If you close a box, it counts for you and you draw again. The most boxes wins.',
  'eight-ball':'Tap the cloth or use the aim slider, set power, then shoot. On an open table the first legal pot after the break assigns solids or stripes. Hit your group first. A foul gives the next player ball in hand. Clear your group, then call and sink the 8. An early 8 or a wrong-pocket 8 loses.',
  'mini-golf':'Aim and putt across three greens. Bank off the rails and go around barriers. The shaded ridge slopes toward the lower rail. Each hole is capped at seven putts. Fewest strokes wins.',
  kart:[
    'Finish first over 3, 5 or 10 laps. Only 3-lap races count for rankings. The first finisher starts a window of up to 30 seconds for the rest of the field.',
    'Touch · Hold Gas or turn on Auto gas. Slide between the arrows to steer. Brake before bends and accelerate as you straighten out.',
    'Keyboard · Steer with A and D or ← →. Hold W or ↑ for gas. Brake with S, ↓ or Space.',
    'Use Camera or C to change views. If stuck, slow to a stop and use Recover or R.',
  ],
  bowling:[
    'Score the most points over ten frames. You get two rolls per frame unless you clear all ten pins on the first roll.',
    'Touch · Drag sideways to aim and flick up to roll. Flick faster for power. Curve the end of the swipe or adjust Hook before rolling. Tap Roll for standard power or hold and release for a custom speed.',
    'Keyboard · Use ← → to aim, ↑ ↓ to adjust hook and Space to roll.',
    'A strike scores ten plus your next two rolls. A spare scores ten plus your next roll. In frame ten, a strike earns two extra rolls and a spare earns one. Twelve strikes score 300.',
  ],
  golf:'Go to your ball and choose a club. Drag to aim and set power, then strike in the gold zone. Putts take one tap. Turn on one-tap swings in Shot setup for the other clubs. Water drops on the bank. Out of bounds replays the last lie. Each costs one penalty stroke. Lowest score over three holes wins.',
  dame:'Move diagonally. Captures are compulsory in a match. Find the longest capture chain. Men can capture backwards, and kings travel along diagonals.',
  dominoes:'Play a tile on either open end with matching pips. The first tile can be any tile. If neither end matches, draw until a tile fits or the pile is empty, then pass. Empty your hand first, or hold the fewest pips if nobody can play.',
  pilolo:'Choose a search area, find the glowing sticks, then return to this sign. Teammates share their progress.',
};
const soloNames={kart:'Play solo',bowling:'Play solo','eight-ball':'Practice a rack','mini-golf':'Play solo',golf:'Play solo',dame:'Capture puzzles',dominoes:'Tile puzzles',pilolo:'Solo hunt'};

export function damePanel(view,seat,selected,move,choose,animate){
  const board=view.board, legal=view.legal, path=selected;
  const available=new Set(path.length?
    legal.filter(m=>m.from===path[0]&&path.slice(1).every((value,i)=>m.path[i]===value)).map(m=>m.path[path.length-1]):
    legal.map(m=>m.from));
  const order=Array.from({length:100},(_,i)=>seat===1?99-i:i);
  return h('section.dame-grid',{'aria-label':'Checkers board'},order.map(index=>{
    const row=Math.floor(index/10), dark=(row+index%10)%2, piece=board[index];
    const enabled=available.has(index)||path[0]===index;
    const token=piece?h('span.dame-piece',{dataset:{side:piece>0?'light':'dark',king:Math.abs(piece)===2}},h('i',{'aria-hidden':'true'})):null;
    if(token&&animate&&view.last?.to===index&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const sign=seat===0?1:-1;
      const path=[view.last.from,...(view.last.path??[index])];
      token.animate(path.map(at=>({transform:`translate(${((at%10)-(index%10))*125*sign}%,${(Math.floor(at/10)-row)*125*sign}%)`})),
        {duration:Math.min(460,170+path.length*90),easing:'ease-out'});
    }
    const title=`${String.fromCharCode(65+index%10)}${10-row}`+(piece?(piece>0?', Ivory':', Green')+(Math.abs(piece)===2?' king':' piece'):'');
    if(!dark)return h('span.dame-square',{'aria-hidden':'true'});
    return h('button.dame-square',{type:'button',disabled:!enabled,'aria-label':title,dataset:{eventKey:'dame-'+index,selected:path.includes(index),
      target:path.length>0&&available.has(index),last:index===view.last?.from||index===view.last?.to,capture:view.last?.taken?.includes(index)??false},
      onclick:()=>{
        if(path[0]===index)return choose([]);
        if(!path.length)return choose([index]);
        const next=[...path,index];
        if(legal.some(m=>m.from===path[0]&&m.path.length===next.length-1&&m.path.every((value,i)=>value===next[i+1]))){
          choose([],false);move({kind:'dame',from:path[0],path:next.slice(1)});
        } else choose(next);
      }},token);
  }));
}
const pipPositions=[[0,0],[2,2],[0,2],[2,0],[0,1],[2,1],[1,1]];
function pips(value){
  const indexes=value===1?[6]:value===2?[0,1]:value===3?[0,1,6]:value===4?[0,1,2,3]:value===5?[0,1,2,3,6]:value===6?[0,1,2,3,4,5]:[];
  return h('span.domino-half',{'aria-hidden':'true'},indexes.map(i=>h('i',{style:`grid-column:${pipPositions[i][0]+1};grid-row:${pipPositions[i][1]+1}`})));
}
const domino=(tile,fresh=false)=>h('span.domino-tile',{'aria-label':tile.join(' and '),dataset:{fresh}},tile.map(pips));
export function dominoPanel(view,seat,move,selected,choose,animate){
  const canMove=view.winner===null&&view.turn===seat;
  const ends=view.ends;
  const options=view.legal.filter(m=>m.index===selected);
  const recent=view.last?.tile&&(view.last.end===0?0:view.chain.length-1);
  const chain=view.chain.length?h('div.domino-chain',{'aria-label':'Tile chain',tabIndex:0},view.chain.map((tile,index)=>domino(tile,animate&&index===recent))):null;
  if(chain)requestAnimationFrame(()=>{if(chain.isConnected&&recent!==0)chain.scrollLeft=chain.scrollWidth;});
  return h('div.park-dominoes',
    h('div.domino-layout',
      h('div.domino-ends',h('span',ends?['Left ',h('b',ends[0])]:h('b','Open table')),ends?h('span','Right ',h('b',ends[1])):null),
      chain),
    seat===null?null:h('div.domino-hand',{'aria-label':'Your tiles'},view.hand.map(index=>h('button.domino-choice',{type:'button',disabled:!canMove||!view.legal.some(m=>m.index===index),
      'aria-label':dots[index].join(' and '),dataset:{eventKey:'domino-'+index,selected:index===selected},onclick:()=>{
        const moves=view.legal.filter(m=>m.index===index);
        if(moves.length===1){choose(null,false);move(moves[0]);}else choose(index);
      }},domino(dots[index])))),
    options.length>1?h('div.park-event-actions',options.map(option=>action(option.end?'Place right':'Place left',()=>{choose(null,false);move(option);},'primary'))):null,
    seat===null?h('small','Draw pile '+view.bag):view.mode!=='solo'?h('small',`Opponent has ${view.counts[1-seat]} tiles · Draw pile ${view.bag}`):null,
    canMove&&!view.legal.length&&view.mode!=='solo'?action(view.bag?'Draw one':'Pass turn',()=>move({kind:view.bag?'draw':'pass'}),'primary'):null,
    canMove&&view.mode==='solo'?action('Next layout',()=>move({kind:'next'})):null);
}
export function createParkEventUI({localPieces,watchMatch,button,dialog,strip,collect,player,send,room,onOpen,onClose,canOpen,controls,localSeat,say,stand,goToGolfBall,golfer,golfServices,localAudio,resultMusic,gameCue,poolSound,poolRoll,poolStance,poolNpc,piloloSound,cue}){
  // 8-ball plays on its own full-screen layer (2D table or the 3D table in the park).
  let lastPad=0;
  let pool3d=null, golfView,sport,ground,gallery,laps=3;
  let galleryLens,arena,galleryGame;
  function releaseGallery(){
    gallery?.dispose();gallery=null;galleryGame=null;
    if(!galleryLens)return;
    const {camera,up,zoom,near,far}=galleryLens;
    camera.up.copy(up);camera.near=near;camera.far=far;camera.zoom=zoom;
    camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<.85?72:58;
    camera.clearViewOffset();camera.updateProjectionMatrix();
    galleryLens=null;
  }
  const lane=()=>selected==='bowling'?laneAt(player.x,player.z):undefined;
  const pool=createPoolPlay({audio:{pool:poolSound,roll:poolRoll},scene3d:{pick:(...a)=>pool3d?.pick(...a),render:o=>pool3d?.render(o)},onMode:()=>draw()});
  const poolOn=()=>selected==='eight-ball'&&tab==='play'&&Boolean(tableId)&&Boolean(playState())&&active?.phase!=='lobby'&&
    (playState().winner===null||pool.busy());
  const poolMatch=()=>selected==='eight-ball'&&Boolean(playState())&&(playState().winner===null||pool.busy());
  let difficulty, recommendation, rankingLevel='medium';
  const finishPractice=round=>{
    recommendation=calibrateNpcMatch(selected,round,difficulty)??recommendation;
  };
  let connected=false,selected='dame',active=null,offline=null,board=null,mode='solo',tab='play',notice='',lobbies=[];
  let searchArea='lawn';
  let tableId, golfBalls=[], cueRevision=0;
  let strokeRevision=0,nextStroke=0,strokeTimer;
  const aim={angle:0,power:56,pocket:null,cue:null};
  const result=resultPresenter(resultMusic);
  function sportResult(game,tone,story){
    resultMusic?.(tone);
    return venueResult(game,tone,story);
  }
  const feedback=matchFeedback(cue);
  function pickedStick(view){
    piloloSound?.(piloloComplete(view)?'all-sticks':'collect',view.score[0]);
    if(view.score[0]===view.sticks.length-1)cue?.('game-call',{call:'pilolo-last'});
    pulse('score');
  }
  let potRevision=-1;
  let selectDame=[],selectDomino=null,offset=0,botAt=0,offlineView,drawnRevision=0;
  let worldScene,findRoute,piloloVisuals,rivalActor,rivalLoading=false,rivalRoute=null,rivalStarted=null;
  const target=new THREE.Vector3();
  const huntClock=h('time'),huntStatus=h('span'),huntMarks=Array.from({length:piloloMaxSticks},()=>h('i'));
  strip.replaceChildren(huntClock,huntStatus,h('span.pilolo-marks',{'aria-hidden':'true'},huntMarks));
  let rivalTime=0;
  const playState=()=>{
    if(!offline)return active?.state;
    if(offlineView?.revision!==offline.revision)offlineView=eventSnapshot(offline,0,Date.now());
    return offlineView;
  };
  const eventNow=()=>Date.now()+offset;
  const request=(t,fields={})=>send({t:'park-'+t,...fields});
  // Resigning takes a second tap within three seconds, so a stray tap can't throw a match.
  let confirmUntil=0, leavingRound;
  const quitLabel=()=>offline?'End practice':resigns()?(Date.now()<confirmUntil?'Tap again to resign':'Resign'):'Leave game';
  const leaveRound=()=>{
    if(active&&active.phase!=='finished'){
      leavingRound=active.roundKey;
      request('leave',{resign:resigns()});
    }
    fresh();
    stand();
  };
  const quit=()=>{
    if(resigns()&&Date.now()>=confirmUntil){confirmUntil=Date.now()+3000;draw();setTimeout(draw,3050);return;}
    leaveRound();
    dialog.close();
  };
  // Leaving a live ranked head-to-head match concedes it, so the button says so.
  const resigns=()=>Boolean(!offline&&active?.phase==='playing'&&active.mode==='multiplayer'&&active.names?.length===2&&
    !isSport(selected)&&!isGolf(selected)&&selected!=='pilolo');
  const tableAt=id=>parkEventTable(id,player.x,player.z,player.y)?.tableId;
  const fresh=()=>{
    sport?.dispose();sport=null;
    clearTimeout(strokeTimer);strokeRevision=nextStroke=cueRevision=0;
    golfView?.dispose();golfView=null;
    confirmUntil=0;pool.reset();npcPlan=null;
    if(selected==='eight-ball'&&offline)poolStance?.(null,false);
    Object.assign(aim,{angle:0,power:selected==='mini-golf'?73:selected==='eight-ball'?88:56,pocket:null,cue:null});board=null;active=null;offline=null;offlineView=null;difficulty=null;recommendation=null;notice='';selectDame=[];selectDomino=null;potRevision=-1;drawnRevision=0;};
  const missed=()=>{notice='The round is waiting for a room connection.';draw();};
  const names=()=>active?.names??(offline?.mode==='npc'?['You',parkOpponent[selected]]:['You']);
  const start=next=>{
    fresh();mode=next;
    if(next==='npc'){difficulty=npcMatchSettings(selected);rankingLevel=difficulty.level;}
    if(connected){if(!request('play',{game:selected,table:tableId,mode:next,difficulty:difficulty?.level,searchArea,laps}))missed();return;}
    if(next==='multiplayer')return;
    offline=startEvent(selected,next,Date.now(),undefined,undefined,difficulty?.level,searchArea,{lane:lane(),laps});
    botAt=Date.now()+530;
    if(selected==='pilolo')dialog.close();
    else if(tableId){ if(selected==='eight-ball')poolStance?.(tableId,next==='npc');else {localSeat(tableId,next==='npc');localPieces?.(tableId,playState());} if(next==='npc')say(tableId,'start',1); }
    draw();
  };
  let boardTimer;
  const boardRequest=()=>{
    board=null;clearTimeout(boardTimer);
    if(connected)boardTimer=setTimeout(()=>request('board',{game:selected,mode,difficulty:mode==='npc'?rankingLevel:undefined}),155);
  };
  function changeTab(next){
    tab=next;notice='';
    if(next==='board')boardRequest();
    draw();
  }
  function move(fields){
    const view=playState();
    if(!view||Date.now()<nextStroke)return;
    if(offline){
      if(playEvent(offline,0,fields,undefined,selected==='golf'?golfServices.carts():undefined)){
        botAt=Date.now()+Math.max(530,thinkingTime(selected,offline.revision),shotPace(selected,offline))+(selected==='golf'?600:0);
        if(tableId)localAudio?.(tableId,selected,playState());
        if(offline.winner!==null)finishPractice(offline);
        draw();
      }
    }else if(!request('move',{...fields,revision:view.revision}))missed();
  }
  function leaderboard(){
    const choices=eventModes.filter(id=>id!=='solo'||supportsSolo(selected));
    const picker=(title,options,current,label,onchange)=>h('label.rank-picker',h('span',title),
      h('select',{onchange:e=>{onchange(e.target.value);boardRequest();draw();}},
        options.map(value=>h('option',{value,selected:value===current},label(value)))));
    return h('div.rec-content',h('div.rank-division',
      picker('Game mode',choices,mode,id=>modeLabel[id],value=>mode=value),
      mode==='npc'?picker('Difficulty',npcLevels,rankingLevel,npcLevelLabel,value=>rankingLevel=value):null),
      !connected?h('p.rec-muted','Connect to see the standings.'):board?fullBoard(board):h('p.rec-muted','Loading standings…'));
  }
  const formatTime=ms=>`${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}`;
  const areaOptions=()=>h('label.pilolo-area','Search area',h('select',{onchange:event=>{searchArea=event.currentTarget.value;}},
    Object.entries(piloloScopes).map(([value,scope])=>h('option',{value,selected:value===searchArea},scope.label+' · '+scope.count+' sticks'))));
  const meetAt=()=>tableId?parkTableArrivalId(tableId):selected==='bowling'?'park-bowling-'+((active?.lane??lane())+1):'park-'+selected;
  const introductions={
    kart:['Race to the line','Brake before the bend and accelerate out.'],
    bowling:['Ten frames','Aim for the pocket and chase a perfect 300.'],
    golf:['Three holes','Up to four players. Fewest strokes wins.'],
    'mini-golf':['Three holes','Bank your shots and read the slope.'],
    'eight-ball':['Solids or stripes','Clear your group, then call a pocket for the 8.'],
    dame:['Set up a jump','Capture or block every opposing piece.'],
    dominoes:['Clear your hand','Match a tile to either open end.'],
    dots:['Claim the most boxes','Close a box to take another turn.'],
    pilolo:['Find the sticks','Collect the glowing sticks and run back to the sign.'],
  };
  function menu(){
    const lobby=lobbies.find(l=>l.game===selected&&l.table===tableId&&l.lane===lane());
    const [headline,detail]=introductions[selected]??[null,events[selected].summary];
    return gameLobby({game:selected,headline:selected==='bowling'?'Lane '+(lane()+1)+' · '+headline:headline,detail,connected,board,
      primary:tableId&&lobby?.playing?action('Watch match',()=>watchMatch(dialog,tableId),'primary'):action(lobby&&!lobby.playing?`Join ${isSport(selected)||selected==='golf'?'group':'table'} · ${lobby.count} waiting`:isSport(selected)||selected==='golf'?'Play with friends':'Play nearby',()=>start('multiplayer'),'primary',!connected||Boolean(lobby?.playing)),
      secondary:isSport(selected)&&lobby?.playing?[h('span.rec-muted',selected==='kart'?'Race in progress. Watch from the grandstand.':'Lane in use. Walk over to an open lane.')]:
        tableId&&lobby?.playing?[h('span.rec-muted','This table is in use. Try another table to play.')]:
        [selected==='kart'&&lobby?h('span.rec-muted',lobby.laps+' laps'):selected==='kart'?h('label.pilolo-area','Race distance',h('select',{onchange:e=>{laps=Number(e.target.value);}},
          [3,5,10].map(n=>h('option',{value:n,selected:n===laps},n+' laps'+(n===3?' · Ranked':''))))):selected==='pilolo'?areaOptions():null,npcDifficultyPicker(selected),action('Play vs NPC',()=>start('npc')),supportsSolo(selected)?action(soloNames[selected],()=>start('solo')):null],
      invite:connected?activityInvite(room(),meetAt(),'Game invite link',true):null,
      openRanks:()=>changeTab('board')});
  }
  function lobby(){
    return h('div.rec-content',h('p',active.host?'Share the invite and meet here.':'Waiting for the host to start.'),
      h('ol.rec-players',active.names.map(name=>h('li',name))),
      h('p.rec-muted',`${active.names.length}/${eventCapacity(selected)} players`+(selected==='kart'?' · '+active.laps+' laps':selected==='bowling'?' · Lane '+(active.lane+1):'')),
      selected==='pilolo'?(active.host?areaOptions():h('p',piloloScopes[active.searchArea??'lawn'].label)):null,
      activityInvite(room(),meetAt(),'Park game room invite'),
      active.host?action('Start match',()=>request('start',{searchArea}),'primary',active.names.length<2):null,
      action('Leave lobby',quit));
  }
  function match(){
    const view=playState(), seat=active?.seat??0, playing=view.winner===null;
    const animate=drawnRevision!==view.revision;
    if(animate&&playing&&view.last){
      if(selected==='dominoes'&&view.last.tile&&view.counts?.[view.last.seat]===1)
        cue?.('promotion',{call:'dominoes-last'});
      if(selected==='dots'&&view.last.points>0){
        cue?.('streak',{step:view.last.points,finish:view.last.points===2,call:view.last.points===2?'dots-chain':null});
        if(seat===view.last.seat)pulse('score');
      }
    }
    if(selected==='eight-ball'&&(playing||pool.busy())&&tab==='play'){
      drawnRevision=view.revision;
      pool.update(view,{seat:active?.seat??0,move,names:names(),settled:()=>draw()});
      if(!pool.busy()&&view.last&&!view.last.foul&&view.last.potted?.length>0&&potRevision!==view.revision){
        potRevision=view.revision;
        cue?.('streak',{step:view.last.potted.length,call:'pool-pot'});
        if(view.last.seat===seat)pulse('score');
      }
      if(!pool.busy())feedback.update(offline??active?.roundKey,view,seat);
      return pool.element;
    }
    if(modernEventGames.includes(selected)&&view.last&&view.revision!==cueRevision&&selected!=='eight-ball'){
      cueRevision=view.revision;
      gameCue?.(selected,view.last);
    }
    if(shotPace(selected)&&selected!=='eight-ball'&&view.last?.start&&view.revision!==strokeRevision){
      strokeRevision=view.revision;
      const pace=shotPace(selected,view);
      nextStroke=Date.now()+pace;
      aim.cue=null;aim.pocket=null;
      clearTimeout(strokeTimer);strokeTimer=setTimeout(draw,pace);
    }
    const inMotion=Date.now()<nextStroke;
    if(!inMotion&&selected!=='pilolo')feedback.update(offline??active?.roundKey,view,seat);
    drawnRevision=view.revision;
    const isHunt=selected==='pilolo';
    const solo=view.mode==='solo';
    const opponent=names()[view.turn];
    const stats=modernEventGames.includes(selected)?newGameStats(view):view.score;
    if(!playing&&!inMotion){
      golfView?.dispose();golfView=null;
      const outcome=matchOutcome(view.winner,seat,names(),view.winner===0&&(solo||isHunt));
      const detail=selected==='eight-ball'&&view.mode==='solo'&&view.winner===1?
        'The rack ended when the 8 dropped early, on a foul or in an uncalled pocket.':view.result??outcome.detail;
      return result(active?.roundKey??offline??`${selected}:${view.started}`,{...outcome,game:selected,detail,
        stats:isHunt?[[`${view.score[0]}/${view.sticks.length}`,'Sticks found'],[formatTime(Math.max(0,(view.ended??view.time)-view.started)),'Time']]:
          names().map((name,index)=>[stats[index],index===seat?'You':name]),
        ranked:!!active&&(!isHunt||view.area==='lawn')&&(selected!=='kart'||view.laps===3),board,
        rank:board?.mode===npcRankingMode(view.mode,view.difficulty)?board?.placement:null,
        note:npcMatchNote(view,recommendation),actions:[
          resultAction(view.mode==='multiplayer'?'Back to play':'Play again',view.mode==='multiplayer'?'back':'replay',()=>{
            if(view.mode==='multiplayer'||isHunt){fresh();stand();tab='play';draw();}else start(view.mode);
          },true),resultAction('Rankings','ranks',()=>changeTab('board'))]});
    }
    const puzzles=selected==='dame'&&view.mode==='solo';
    const title=inMotion?'Ball in motion':isHunt?'Find the marked sticks':
      puzzles?`Puzzle ${Math.min(view.round+1,damePuzzleCount())} of ${damePuzzleCount()} · find the longest capture`:
      view.turn===seat?'Your turn':opponent+' is playing';
    // After each puzzle: did that move find the best capture?
    const puzzleFeedback=puzzles&&view.last?(view.last.best&&view.last.points===view.last.best?
      `Best capture: ${view.last.points} piece${view.last.points===1?'':'s'}`:`${view.last.points} of ${view.last.best} possible`):null;
    const surface=selected==='dame'?damePanel(view,seat,selectDame,move,(path,redraw=true)=>{selectDame=path;if(redraw)draw();},animate):
      selected==='dominoes'?dominoPanel(view,seat,move,selectDomino,(tile,redraw=true)=>{selectDomino=tile;if(redraw)draw();},animate):
      selected==='dots'?dotsPanel(view,seat,move):
      shotPace(selected)?ballPanel(view,seat,move,aim,animate,inMotion):
      h('p',`${view.score[0]} of ${view.sticks.length} found${playing?' · Return to the Great Lawn sign once all sticks are collected.':''}`);
    const scores=!isHunt?matchLineup({players:names(),looks:active?.looks,seat,round:view,values:stats,animate,
      practice:view.mode!=='multiplayer'}):null;
    return h('div.rec-content.rec-match',
      h('div.rec-match-lead',scores,h('div.rec-turn',{role:'status'},h('strong',title),puzzleFeedback?h('span',puzzleFeedback):view.last?.points&&selected==='dame'?h('span',view.last.points+' captures'):
        !inMotion&&view.last?.foul?h('span','Foul · ball in hand'):
        view.last?.effect?h('span',view.last.effect):
        view.last?.penalty?h('span',view.last.surface==='water'?'Water · one penalty stroke':'Out of bounds · one penalty stroke'):
        view.last?.capped?h('span','Stroke limit reached'):null)),h('div.rec-play-area',surface),ruleStrip(selected,view),
      playing&&isHunt?action('Back to the park',()=>dialog.close(),'primary'):null,
      action(quitLabel(),quit));
  }
  function drawGolf(){
    const view=playState();
    if(selected!=='golf'||!view){
      if(golfView){
        golfView.dispose();golfView=null;
        if(canOpen())dialog.showModal();
      }
      return false;
    }
    const animate=drawnRevision!==view.revision;
    if(animate && view.last){

      cueRevision=strokeRevision=view.revision;
      const pace=shotPace('golf',view);
      nextStroke=Date.now()+pace;
      clearTimeout(strokeTimer);
      strokeTimer=setTimeout(draw,pace+30);
    }
    const locked=Date.now()<nextStroke;
    if(view.winner!==null&&!locked){
      if(golfView){
        golfView.dispose();golfView=null;
        if(!dialog.open&&canOpen())dialog.showModal();
      }
      return false;
    }
    if(!golfView){
      if(dialog.open)dialog.close();
      golfView=createLakesideGolfView(worldScene,player,goToGolfBall,()=>{
        leaveRound();onClose();
      },golfer,golfServices);
    }
    drawnRevision=view.revision;
    golfView.update(view,{seat:active?.seat??0,move,animate,locked,names:names()});
    return true;
  }
  function draw(){
    if(gallery||arena)return;
    if((selected==='golf'||golfView)&&drawGolf())return;
    if(!dialog.open)return;
    dialog.dataset.boardGame=selected;
    if(isSport(selected)&&playState()){
      sport??=createSportsVenue({dialog,ground,game:selected,bus:golfServices.sportBus,resultMusic:(tone,story)=>sportResult(selected,tone,story),move,leave:quit,
        again:()=>{fresh();tab='play';draw();},
        drive:cmd=>offline?drive(offline,0,cmd,Date.now()):request('drive',cmd)});
      sport.update(playState(),active?.seat??0,names(),active?.ids);
      return;
    }
    dialog.dataset.poolView=String(poolOn());
    dialog.setAttribute('closedby',poolMatch()?'none':'closerequest');
    dialog.dataset.tableView=String(!poolOn()&&tab==='play'&&(Boolean(tableId)||isGolf(selected)||selected==='dots')&&(playState()?.winner===null||Date.now()<nextStroke));
    const focused=document.activeElement;
    const focus=focused?.dataset.eventKey;
    const hand=dialog.querySelector('.domino-hand');
    const handScroll=hand?.scrollLeft??0;
    const matchOptions=dialog.dataset.tableView==='true'||dialog.dataset.poolView==='true'?[
      ['Rules','book',()=>changeTab('rules')],['Rankings','ranks',()=>changeTab('board')],
      ...(selected==='eight-ball'?[]:[[quitLabel(),'exit',quit]]),
    ]:[];
    const venue=tableId?`${events[selected].venue} · Table ${tableId.at(-1).toUpperCase()}`:events[selected].venue;
    drawRecreation(dialog,venue,events[selected].name,'park-event-title',(tableId||isGolf(selected))&&controls?.(),matchOptions,
      h('nav.park-filter.park-event-tabs', [['play','Play'],['board','Rankings'],['rules','Rules']].map(([id,label])=>
        h('button',{type:'button','aria-pressed':tab===id,onclick:()=>changeTab(id)},label))),
      tab==='board'?leaderboard():tab==='rules'?h('div.rec-content',ruleStrip(selected,{}),[].concat(instructions[selected]).map(text=>h('p',text))):
        active?.phase==='lobby'?lobby():playState()?match():menu(),
      h('footer.rec-footer',h('span',{role:'status'},notice)));
    const close=dialog.querySelector('.rec-close');
    const poolExit=selected==='eight-ball'&&(offline||active)&&active?.phase!=='finished'&&
      (playState()?.winner==null||pool.busy());
    close.classList.toggle('pool-exit',Boolean(poolExit));
    if(poolExit){
      const label=resigns()?quitLabel():'Leave 8-ball';
      close.textContent=label;close.setAttribute('aria-label',label);close.title=label;close.onclick=quit;
    }else if(!close.firstElementChild){
      close.replaceChildren(uiIcon('close'));
      close.setAttribute('aria-label','Close '+events[selected].name);
      close.title='Close';close.onclick=()=>dialog.close();
    }
    if(focus)Array.from(dialog.querySelectorAll('[data-event-key]')).find(el=>el.dataset.eventKey===focus&&!el.disabled)?.focus({preventScroll:true});
    const nextHand=dialog.querySelector('.domino-hand');
    if(nextHand&&handScroll)nextHand.scrollLeft=handScroll;
  }
  function nearby(){
    const {x,z,y}=player;
    return nearestParkTable(x,z,y,2.4,table=>isParkTableEvent(table.id))?.id??
      ['golf','pilolo','kart','bowling'].find(id=>atEvent(id,x,z,y));
  }
  function open(){
    if(dialog.open||golfView||!canOpen()||piloloVisuals?.starting())return;
    const station=stationNear(player);
    if(station&&!active&&!offline){
      onOpen();dialog.showModal();
      arena=arenaSession({station,dialog,send,room,connected,release:releaseGallery,resultMusic:(tone,story)=>sportResult(station.kind,tone,story),
        launch(link){galleryGame=link?.state.seat<0?null:station.kind;gallery=playStation(worldScene,dialog,station,golfServices.sportBus,tone=>{
          if(!link&&(station.kind!=='boat'||tone==='win'))finishGame(station.kind);
          const reel=sportResult(station.kind,tone);
          if(!reel)return;

          const wrap=h('section.venue-solo',reel);
          dialog.append(wrap);
          setTimeout(()=>wrap.remove(),7800);
        },link);if(!link)teach(station.kind);}});
      return;
    }
    const closeGame=nearby();
    if(!closeGame&&!offline&&!active)return;
    const nextTable=tableAt(closeGame);
    if(closeGame&&(closeGame!==selected||nextTable!==tableId)&&(active?.phase==='finished'||offline?.winner!=null))fresh();
    if(!offline&&!active){selected=closeGame??selected;tableId=nextTable;}
    tab='play';onOpen();dialog.showModal();draw();
    dialog.querySelector('h1')?.focus();
    if(!active&&!offline)teach(selected);
    if(connected){request('sync');if(!active&&!offline){mode='multiplayer';boardRequest();}}
  }
  function collectOrFinish(){
    const state=playState();
    if(!state||selected!=='pilolo'||state.winner!==null||piloloVisuals?.starting())return;
    if(piloloComplete(state)&&atEvent('pilolo',player.x,player.z,player.y)){
      if(offline){if(finishHunt(offline,Date.now()))finishPractice(offline);open();}else request('hunt-end');
      return;
    }
    const index=stickNear(state);
    if(index<0)return;
    if(offline){
      if(takeStick(offline,index,Date.now()))pickedStick(offline);
    }else request('stick',{index});
  }
  const stickNear=state=>Math.abs(player.y)<.55?state.sticks.findIndex(([x,z],i)=>!(state.found&(1<<i))&&
    Math.hypot(x-player.x,z-player.z)<1.32):-1;
  button.onclick=open;strip.onclick=open;collect.onclick=collectOrFinish;
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&dialog.open&&poolMatch())event.preventDefault();
  },true);
  dialog.addEventListener('cancel',event=>{
    if(poolMatch()){
      event.preventDefault();
      notice='Use Leave 8-ball to exit this match.';
      draw();
    }
  });
  dialog.addEventListener('close',()=>{
    arena?.dispose();arena=null;releaseGallery();
    if((isSport(selected)||selected==='eight-ball')&&(active||offline)){
      // A browser or another screen can close the dialog without using its button.
      if(active&&active.phase!=='finished')request('leave');
      fresh();stand();
    }
    onClose();
  });
  function mount(place,route,camera){
    ground=createSportsGround(place,player,golfer,golfServices.remote,golfServices.sportBus);
    worldScene=place;findRoute=route;
    pool3d=createPool3D(place);pool3d.setCamera(camera);
    const ball=new THREE.SphereGeometry(.092,16,10);
    golfBalls=['#fff2ca','#edb069'].map(color=>{
      const mesh=new THREE.Mesh(ball,new THREE.MeshStandardMaterial({color,roughness:.36}));
      mesh.visible=false;place.add(mesh);return mesh;
    });
    piloloVisuals=createPiloloVisuals(place,piloloSound);
  }
  function animateRival(view,time){
    const dt=Math.min(.07,Math.max(0,(time-rivalTime)/1000));rivalTime=time;
    if(view?.game!=='pilolo'||view.mode!=='npc'||view.winner!==null||time<view.started){
      if(rivalActor)rivalActor.group.visible=false;
      return;
    }
    if(!rivalActor&&!rivalLoading){
      rivalLoading=true;
      actor(worldScene,'reader','Idle',{gait:'quick'}).then(person=>{
        person.group.visible=false;rivalActor=person;
      }).catch(()=>{});
    }
    if(rivalStarted!==view.started){
      rivalStarted=view.started;
      const stops=[events.pilolo.point,...view.sticks,events.pilolo.point];
      rivalRoute=stops.slice(1).map((point,index)=>{
        const path=findRoute?.(stops[index],{point},true)??[];
        let length=0;
        const markers=path.map(([x,z],i)=>{
          if(i)length+=Math.hypot(x-path[i-1][0],z-path[i-1][1]);
          return {x,z,length};
        });
        return {markers,length};
      });
    }
    if(!rivalActor)return;
    const [legMs,returnMs]=piloloPace(view);
    const elapsed=Math.max(0,time-view.started), leg=Math.min(4,Math.floor(elapsed/legMs));
    const duration=leg===4?returnMs:legMs;
    const route=rivalRoute[leg],distance=Math.min(1,(elapsed-leg*legMs)/duration)*route.length;
    const marker=route.markers.findIndex(point=>point.length>=distance&&point.length>0);
    if(marker<1){rivalActor.group.visible=false;return;}
    const before=route.markers[marker-1], after=route.markers[marker];
    const blend=(distance-before.length)/(after.length-before.length);
    target.set(THREE.MathUtils.lerp(before.x,after.x,blend),.012,THREE.MathUtils.lerp(before.z,after.z,blend));
    const group=rivalActor.group;
    group.position.copy(target);group.rotation.y=Math.atan2(before.x-after.x,before.z-after.z);
    group.visible=true;rivalActor.animate(dt,elapsed>=4*legMs+returnMs?0:Math.min(4.9,route.length*1000/duration));
  }
  function tickGames(){
    const time=offline?Date.now():eventNow();
    if(offline&&offline.winner===null){
      if(selected==='kart'&&advanceRace(offline,time))draw();
      // At the pool table the NPC waits for the balls to stop, then lines up its shot.
      if(selected==='eight-ball'&&pool.busy())botAt=Math.max(botAt,time+1900);
      // At the pool table the NPC plans its shot first, walks round to the cue ball, then plays.
      if(selected==='eight-ball'&&offline.mode==='npc'&&offline.turn===1&&!pool.busy()){
        if(npcPlan?.revision!==offline.revision)npcPlan={revision:offline.revision,command:npcAction(offline)};
        const eta=npcWalk(npcStance());
        if(eta>0)botAt=Math.max(botAt,time+eta*1000+800);
      }
      if(offline.mode==='npc'&&time>=botAt){
        const command=npcPlan?.revision===offline.revision?npcPlan.command:npcAction(offline);
        if(command&&playEvent(offline,1,command,undefined,selected==='golf'?golfServices.carts():undefined)){
          botAt=time+Math.max(620,thinkingTime(selected,offline.revision),shotPace(selected,offline));
          if(tableId)localAudio?.(tableId,selected,playState());
          if(offline.winner!==null){
            finishPractice(offline);
            if(tableId)say(tableId,'finish',1);
          }
          draw();
        }
      }
    }
    const view=playState(), hunt=view?.game==='pilolo'&&view.winner===null;
    animateRival(view,time);
    for(const [index,ball] of golfBalls.entries()){
      const coordinate=view?.game==='mini-golf'&&view.winner===null?view.positions[index]:null;
      ball.visible=Boolean(coordinate);
      if(coordinate){
        const [x,z]=golfHoles[view.hole].world;
        ball.position.set(x+coordinate[0],.15,z+coordinate[1]);
      }
    }
    piloloVisuals?.update(view,time);
    const starting=hunt&&time<view.started;
    strip.hidden=!hunt;
    collect.hidden=!hunt||starting||!(stickNear(view)>=0||piloloComplete(view)&&atEvent('pilolo',player.x,player.z,player.y));
    if(hunt){
      const count=view.score[0],total=view.sticks.length,rival=view.mode==='npc'?rivalSticks(view,time):null;
      const label=starting?piloloScopes[view.area??'lawn'].label:time-view.started<700?'Go!':count===total?'Return to sign':`Pilolo · ${count}/${total}${rival===null?'':' · Rival '+rival+'/'+total}`;
      const clock=starting?String(Math.ceil((view.started-time)/1000)):formatTime(Math.max(0,time-view.started));
      if(huntStatus.textContent!==label)huntStatus.textContent=label;
      if(huntClock.textContent!==clock)huntClock.textContent=clock;
      huntMarks.forEach((mark,index)=>{mark.hidden=index>=total;mark.dataset.found=String(index<count);});
      const accessible=`${label} · ${count} of ${total} sticks`;
      if(strip.getAttribute('aria-label')!==accessible)strip.setAttribute('aria-label',accessible);
      collect.lastElementChild.textContent=count===total?'Finish hunt':'Pick up stick';
    }
  }
  // Dev builds only: lets a test script line up and play pool shots.
  if(import.meta.env?.DEV)globalThis.__TC_POOL__={render:()=>pool.renderState(),state:()=>playState()};
  function poolFrame(){
    const on=dialog.open&&dialog.dataset.poolView==='true';
    pool3d?.attach(on||pool.busy()?tableId:null);
    if(on)pool.frame();
    if(!on&&!playState())pool.reset();
    if(selected==='eight-ball'&&offline?.mode==='npc')npcWalk(npcStance());
  }
  // Who stands where at the pool table. The shooter stands behind the cue ball, bent
  // over the cue until just after the strike; the other player waits off a corner.
  let npcPlan=null;
  function shooterSpot(seat,o,planned){
    const replay=o.replay;
    if(replay?.last&&replay.last.seat===seat){
      const spot=pool3d?.stance([replay.last.start[0]],replay.last.angle,tableId);
      return spot&&{...spot,aiming:performance.now()<replay.start+450};
    }
    if(planned&&!replay)return planned;
    return {...poolRest(tableId,seat),aiming:false};
  }
  function npcStance(){
    const o=pool.renderState();
    if(!o||!tableId)return null;
    let planned=null;
    const command=npcPlan?.revision===offline?.revision?npcPlan.command:null;
    if(offline?.turn===1&&command?.kind==='shot'){
      const cue=command.cue??o.view.balls[0];
      const spot=cue&&pool3d?.stance([cue],command.angle,tableId);
      if(spot)planned={...spot,aiming:true};
    }
    return shooterSpot(1,o,planned);
  }
  function npcWalk(spot){return spot&&tableId?poolNpc?.(tableId,spot,(from,to)=>poolWalkStep(tableId,from,to))??0:0;}
  return {
    golfPose(){golfView?.pose();},
    golfStance:()=>golfView?.stance(),
    mount,tick(){tickGames();poolFrame();},
    starting:()=>Boolean(piloloVisuals?.starting()),
    frameIntro:(camera,look)=>piloloVisuals?.frame(camera,look),
    /** Camera pose while the 3D pool table is in play, or null. */
    camera(dt){
      if(golfView)return golfView.frame();
      if(dialog.dataset.poolView!=='true'||!dialog.open||pool.mode!=='3d')return null;
      return pool3d?.rig(pool.renderState(),dt)??null;
    },
    /** Where the local player should stand at the pool table, and the next step there (or null to walk freely). */
    poolSpot(x,z){
      if(dialog.dataset.poolView!=='true'||!dialog.open||!pool.renderState())return null;
      const o=pool.renderState(),seat=o.seat;
      if(seat==null)return null;
      const aiming=o.canShoot&&pool.mode==='3d'&&!pool.topView;
      const spot=o.canShoot?{...pool3d?.stance(o.balls,o.aim.angle,tableId),aiming}:shooterSpot(seat,o,null);
      if(!spot||!Number.isFinite(spot.x))return null;
      return {...spot,next:poolWalkStep(tableId,[x,z],[spot.x,spot.z])};
    },
    playingActivity:()=>galleryGame||((offline||active?.phase==='playing')?(selected==='mini-golf'?'golf':selected):null),
    oceanView:()=>gallery?.ocean,
    racing:()=>Boolean(dialog.open&&sport&&selected==='kart'&&playState()),
    raceActors:()=>ground.raceActors,
    renderSport(camera,dt){sport?.render(camera,dt);ground?.tick(dt,camera);if(gallery){
      galleryLens??={camera,up:camera.up.clone(),near:camera.near,far:camera.far,zoom:camera.zoom};
      gallery.render(camera,dt);arena?.paint();
    }},
    hidePlayer:()=>Boolean(gallery)||dialog.open&&dialog.dataset.poolView==='true'&&pool.mode==='3d'&&!pool.topView&&Boolean(pool.renderState()?.canShoot),
    gamepad(pad,buttons,previous){
      if(dialog.open&&dialog.dataset.poolView==='true')return pool.gamepad(pad,buttons,previous,quit);
      const target=dialog.open?(gallery??sport):golfView;
      if(!target)return false;
      const now=performance.now(),input=playInput(pad,buttons,previous,(now-lastPad)/1000);
      lastPad=now;
      if(gallery&&input.back){dialog.close();return true;}
      return target.gamepad?.(input)??false;
    },
    clearPad(){(gallery??sport??golfView)?.clearPad?.();},
    leaveTable(reason=''){
      if(!tableId||(!offline&&!active))return;
      if(active&&active.phase!=='finished')request('leave');
      fresh();
      notice=reason;
      draw();
    },
    update(){
      const close=(selected==='mini-golf'&&(active||offline)&&onPuttingCourse(player.x,player.z,player.y))?'mini-golf':nearby();
      const station=stationNear(player);
      if(station&&!offline&&!active){
        button.hidden=false;button.lastElementChild.textContent='Play '+station.name;return;
      }
      button.hidden=!close||Boolean(golfView)||!strip.hidden;
      if(close)button.lastElementChild.textContent=close==='bowling'?'Bowl · Lane '+(laneAt(player.x,player.z)+1):(active?.phase==='playing'||offline&&offline.winner===null)?'Resume '+events[selected].name:'Play '+events[close].name;
    },
    connection(ready){
      connected=ready;lobbies=[];
      arena?.connection(ready);
      if(active&&active.phase!=='finished'){fresh();notice='The room connection changed.';}
      if(ready){
        request('sync');
        if(dialog.open&&!active&&!offline){mode='multiplayer';boardRequest();}
      }
      draw();
    },
    receive(message){
      if(message.t==='park-board'&&arena){arena.receive(message);return;}
      if(message.t==='park-arena'){
        if(arena)arena.receive(message);
        else if(message.id)send({t:'park-arena',op:'leave',id:message.id});
        return;
      }
      if(message.t==='park-grounds'){ground?.observe(message);return;}
      if(message.t==='park-lobbies'){
        lobbies=message.games;
        if(playState()||tab!=='play')return;
      }
      else if(message.t==='park-note')notice=message.reason;
      else if(message.t==='park-board'){
        if(message.game===selected&&message.mode===npcRankingMode(mode,rankingLevel))board=message;
        if(!message.unranked&&message.saved===false)notice='The ranking could not be saved.';
        if(Date.now()<nextStroke)return;
      }else if(message.t==='park-state'){
        if(message.phase==='finished'&&leavingRound!=null&&message.roundKey===leavingRound)return;
        if(message.phase==='idle')leavingRound=undefined;
        if(message.phase==='idle'){const wasTable=Boolean(active?.table);
          if(!offline)fresh();
          notice=message.reason??'';if(wasTable)stand();}
        else {
          const previous=active?.phase;
          const previousHunt=active?.roundKey===message.roundKey&&active?.game==='pilolo'?active.state:null;
          if(previousHunt&&message.state?.score?.[0]>previousHunt.score[0]){
            pickedStick(message.state);
          }
          if(message.phase==='playing'&&previous!=='playing')board=null;
          active=message;selected=message.game;mode=message.mode;tableId=message.table;
          if(message.state)offset=message.state.time-Date.now();
          selectDame=[];selectDomino=null;
          if(message.mode==='npc'){
            if(message.phase==='playing'&&previous!=='playing'){
              rankingLevel=message.state.difficulty??'medium';
              if(message.table)say(message.table,'start',1);
            }
            if(message.phase==='finished'&&previous!=='finished'){
              finishPractice(message.state);
              if(message.table)say(message.table,'finish',1);
            }
          }
          if(message.challenge&&message.phase==='playing'&&!dialog.open&&canOpen())open();
          if(message.game==='pilolo'&&message.phase==='playing'&&previous!=='playing'&&dialog.open)dialog.close();
          if(message.phase==='finished'&&!dialog.open&&canOpen())open();
        }
      }
      draw();
    },
    info:()=>({connected,selected,state:playState(),active,pool:pool.active()?{...pool.info(),world:pool3d?.info()??null}:null}),
  };
}
