import {storyPlan,nextStreak} from './ludo-story.js';
import {victoryStage} from './ludo-reel.js';
import {venues} from './venue-cast.js';

const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let dance=Math.floor(Math.random()*3);
let currentAppearance,pending,level=0,latest,exit,cue,react;
export function initVenue({feedback,reactTo,escort,appearance}){
  currentAppearance=appearance;cue=feedback;react=reactTo;exit=escort;
}
export function resetVenue(){
  pending=latest=null;level=0;
}

// A result belongs to the next reveal of this game, never to a standings refresh.
export function venueResult(game,tone,story={}){
  const row=pending?.game===game&&pending.until>performance.now()?pending.row:null;
  pending=null;
  level=row?.level??nextStreak(level,tone);
  const plan=storyPlan(tone==='complete'?'win':tone,level,row?.guard);
  if(plan?.win){
    plan.style=dance;
    dance=(dance+1)%3;
  }
  if(plan)Object.assign(plan,{slot:row?.slot??0,multiple:!!row?.multiple});
  latest={game,plan,watch:row?.watch,until:performance.now()+14000};
  react?.(game,tone);
  if(!plan)return;
  if(!plan.win){
    exit?.(game,plan,story.stats);
    return;
  }
  const player=currentAppearance?.();
  return victoryStage({...story,...player,game,cue:cue??story.cue,look:player?.look??row?.look??story.look??0,plan});
}

export function receiveVerdict({game,rows},me){
  if(!Object.hasOwn(venues,game)||!Array.isArray(rows))return;
  const row=rows.find(r=>r.id===me);

  const others=rows.filter(r=>r.id!==me&&r.level);
  if(row)pending={row:{...row,watch:others.map(r=>r.id)},game,until:performance.now()+90000};
  if(!row&&others.length&&!document.hidden)react?.(game,'loss');
}

export function winnerView({game,id}){
  if(latest?.game!==game||latest.until<performance.now()||!latest.plan?.win||
    !latest.watch?.includes(id)||reduce()||document.hidden)return null;
  return document.querySelector('dialog[open] .match-result,dialog[open] .sport-results,dialog[open] .arena-sheet')?.closest('dialog');
}
