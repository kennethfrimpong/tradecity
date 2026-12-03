import { rankLooks } from './recreation-board.mjs';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { mazeCourse } from '../src/accra-park-layout.js';

const DAY=86_400_000, LIMIT=30;
function monday(now) {
  const day=Math.floor(now/DAY);
  return new Date((day-(day+3)%7)*DAY).toISOString().slice(0,10);
}

const key=entry=>JSON.stringify(entry.names.map(name=>name.toLowerCase()).sort());

export function createMazeBoard(path) {
  let data=null;
  if(path){
    try{data=JSON.parse(readFileSync(path,'utf8'));}
    catch(error){if(error.code!=='ENOENT')console.error('Maze leaderboard could not be read:',error.code??error.name);}
  }
  const week=(now)=>{
    const start=monday(now);
    if(data?.week!==start||data?.course!==mazeCourse)data={week:start,course:mazeCourse,solo:[],team:[]};
    return data;
  };
  function board(now) {
    const {solo,team,week:starts}=week(now);
    return {week:starts,solo:solo.slice(0,10),team:team.slice(0,10)};
  }
  function save(now,score) {
    const prior=week(now);
    if(score.course!==prior.course||!['solo','team'].includes(score.mode))return false;
    const list=prior[score.mode];
    const old=list.find(entry=>key(entry)===key(score));
    const looks=rankLooks(score.names,score.looks);
    const ms=Math.min(old?.ms??Infinity,score.ms);
    if(old&&old.ms===ms&&!looks)return true;
    const next=[...list.filter(entry=>entry!==old),{names:score.names,...(looks?{looks}:{}),ms}]
      .sort((a,b)=>a.ms-b.ms).slice(0,LIMIT);
    const update={...prior,[score.mode]:next};
    if(path){
      try{
        writeFileSync(path+'.tmp',JSON.stringify(update)+'\n',{mode:0o600});
        renameSync(path+'.tmp',path);
      }catch(error){console.error('Maze leaderboard could not be saved:',error.code??error.name);return false;}
    }
    data=update;
    return true;
  }
  function placement(now,score){
    const index=week(now)[score.mode]?.findIndex(entry=>key(entry)===key(score));
    return index>=0?{rank:index+1}:null;
  }
  return {board,save,placement};
}
