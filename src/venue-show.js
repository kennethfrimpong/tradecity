import {h} from './business/kit.js';
import {commentaryMode} from './commentary.js';
import {storyPlan,nextStreak} from './ludo-story.js';
import {resultReel} from './ludo-reel.js';
import {venues} from './venue-cast.js';

const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let currentLook,pending,level=0,toast,timer,latest,exit,cue,react;
export function initVenue({feedback,reactTo,escort,look}){
  currentLook=look;cue=feedback;react=reactTo;exit=escort;
}
function clear(){
  clearTimeout(timer);
  toast?.remove();toast=null;
}
export function resetVenue(){
  pending=latest=null;level=0;clear();
}

// A result belongs to the next reveal of this game, never to a standings refresh.
export function venueResult(game,tone,story={}){
  const row=pending?.game===game&&pending.until>performance.now()?pending.row:null;
  pending=null;
  level=row?.level??nextStreak(level,tone);
  const plan=storyPlan(tone,level,commentaryMode(),row?.guard);
  if(plan)Object.assign(plan,{slot:row?.slot??0,multiple:!!row?.multiple});
  latest={game,plan,watch:row?.watch,until:performance.now()+14000};
  react?.(game,tone);
  if(!plan||plan.win&&game!=='ludo')return;
  const live=!!exit&&!plan.win&&!reduce();
  const reel=resultReel({tone,game,cue,...story,look:row?.look??currentLook?.()??story.look??0,plan,live});
  if(live&&reel)exit(game,plan,reel);
  return reel;
}

export function receiveVerdict({game,rows},me){
  if(!Object.hasOwn(venues,game)||!Array.isArray(rows))return;
  const row=rows.find(r=>r.id===me);

  const others=rows.filter(r=>r.id!==me&&r.level);
  if(row)pending={row:{...row,watch:others.map(r=>r.id)},game,until:performance.now()+90000};
  if(!others.length||document.hidden||commentaryMode()!=='banter')return;
  if(!row)react?.(game,'loss');
  // Allow the last move to land. Keep other live matches clear.
  const prior=latest;
  clear();
  timer=setTimeout(()=>show(others,game,!!row,prior),row?10700:9900);
}
function show(rows,game,playing,prior){
  if(document.hidden||commentaryMode()!=='banter'||!rows.length)return;
  const dialog=document.querySelector('dialog[open]');
  const finished=dialog?.querySelector('.match-result,.sport-results,.arena-sheet');
  if(dialog&&!finished||playing&&latest!==prior&&latest?.game!==game)return;
  if(playing&&latest?.game===game&&latest?.plan&&!latest.plan.win&&!finished)return;
  const close=h('button',{type:'button','aria-label':'Dismiss room replay',onclick:clear},'×');
  const label=h('strong',venues[game][0]+' · Escorted out');
  const body=h('div');
  toast=h('aside.venue-toast',{'aria-label':'Room replay'},h('header',label,close),body);
  (dialog?.querySelector('.match-result-body,.sport-results,.arena-sheet')??document.body).append(toast);
  function watch(entry){
    if(!toast?.isConnected)return;
    clearTimeout(timer);
    label.textContent=entry.name+' · '+venues[game][0];
    const plan=storyPlan('loss',entry.level,'banter',entry.guard);
    plan.multiple=entry.multiple;
    body.replaceChildren(resultReel({tone:'loss',look:entry.look,game,plan,compact:!reduce()}));
    timer=setTimeout(clear,7000);
  }
  const links=h('div.venue-replays');
  for(const r of rows)links.append(h('button',{type:'button',onclick:()=>watch(r)},'▶ '+r.name+' · '+r.level));
  if(links.childElementCount)toast.append(links);
  timer=setTimeout(clear,7500);
}

export function winnerView({game,id}){
  if(latest?.game!==game||latest.until<performance.now()||!latest.plan?.win||
    !latest.watch?.includes(id)||reduce()||document.hidden)return null;
  return document.querySelector('dialog[open] .match-result,dialog[open] .sport-results,dialog[open] .arena-sheet')?.closest('dialog');
}
