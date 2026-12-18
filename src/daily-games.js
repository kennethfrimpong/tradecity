import {gameGroups} from './game-directory.js';

export const gameId=arrival=>arrival.replace(/^(park-|terrace-|arena-)/,'').replace(/-a$/,'')
  .replace('market-hide-seek','seek').replace('hedge-maze','maze');
const ids=new Set(gameGroups.flatMap(group=>group.games.map(g=>gameId(g.arrival))));
const aliases={hide_and_seek:'seek',hedge_maze:'maze','mini-golf':'golf'};
const key='tc.games.daily.v1';
const localDay=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
const valid=list=>Array.isArray(list)?[...new Set(list.filter(id=>ids.has(id)))]:[];
let fallback;

// A local scorecard, independent of online standings. No names, timestamps of
// individual matches, or rewards with monetary value. Reset at local midnight.
export function dailyGames(date=new Date()){
  let saved=fallback;
  if(!saved)try{saved=JSON.parse(localStorage.getItem(key));}catch{}
  const day=localDay(date);
  const today=saved?.day===day?valid(saved.today):[];
  const keep=saved?.day===day||saved?.day===day-1&&valid(saved.today).length>=3;
  const streak=keep&&Number.isSafeInteger(saved.streak)&&saved.streak>0?saved.streak:0;
  return {day,today,streak,seen:valid(saved?.seen)};
}

export function finishGame(game,date=new Date()){
  const id=aliases[game]??game;
  if(!ids.has(id))return;
  const card=dailyGames(date);
  if(card.today.includes(id))return;
  card.today.push(id);
  const fresh=!card.seen.includes(id);
  if(fresh)card.seen.push(id);
  if(card.today.length===3)card.streak++;
  try{localStorage.setItem(key,JSON.stringify(card));fallback=undefined;}catch{fallback=card;}
  const milestone=fresh&&[5,10,ids.size].includes(card.seen.length);
  if(card.today.length<=3||milestone)return {...card,milestone};
}
