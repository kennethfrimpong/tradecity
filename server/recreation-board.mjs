import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { hideGame,hideRoles } from '../src/hide-seek-layout.js';
import { eventIds, eventModes, isGolf } from '../src/recreation-layout.js';

const games=new Set([...eventIds,'chess','oware','ludo','dispatch']);
const DAY=86_400_000;
const limit=80;
export function weekStart(time) {
  const day=Math.floor(time/DAY);
  return new Date((day-(day+3)%7)*DAY).toISOString().slice(0,10);
}
const validScores=(game,mode)=>game===hideGame?hideRoles.includes(mode):games.has(game)&&(eventModes.includes(mode)||eventIds.includes(game)&&['npc-easy','npc-advanced'].includes(mode));
export const rankLooks=(names,looks)=>Array.isArray(looks)
  ? names.map((_,index)=>Number.isInteger(looks[index])&&looks[index]>=0&&looks[index]<20?looks[index]:null)
  : undefined;
const order=(a,b)=>b.points-a.points||a.ms-b.ms||a.at-b.at;
export function createRecreationBoard(path) {
  let data={};
  if(path)try {data=JSON.parse(readFileSync(path,'utf8'))??{};}
  catch(error){if(error.code!=='ENOENT')console.warn('Recreation rankings read failed:',error.code??error.name);}
  function board(time,game,mode,keys,personalKeys=[]){
    const week=weekStart(time);
    const list=validScores(game,mode)&&data.week===week?data.rows?.[game]?.[mode]??[]:[];
    const publicRows=list.map(({names,looks,points,ms,attempts},i)=>({names,looks,points,ms,attempts,rank:i+1}));
    return {game,mode,week,city:publicRows.slice(0,10),room:publicRows.filter((_,i)=>list[i].members.every(key=>keys.includes(key))).slice(0,10),
      placements:personalKeys.map(key=>publicRows[list.findIndex(row=>row.members.includes(key))]??null)};
  }
  function save(time,game,mode,entries){
    if(!validScores(game,mode)||!Array.isArray(entries)||!entries.length)return false;
    const week=weekStart(time), rows=data.week===week?data.rows:{};
    const prior=rows[game]?.[mode]??[];
    let next=[...prior];
    for(const entry of entries){
      const {members,names,points,ms}=entry;
      if(!members?.length||members.length>4||members.length!==names?.length||
        !Number.isInteger(points)||points<0||points>1500||!Number.isInteger(ms)||ms<0||ms>2_700_000) return false;
      const key=[...members].sort().join('|');
      const looks=rankLooks(names,entry.looks);
      const current={key,members,names,looks,points,ms,at:time,attempts:1};
      const old=next.find(row=>row.key===key);
      if(old){
        next=next.filter(row=>row!==old);
        if(game==='kart'||game==='bowling'||game==='pilolo'||isGolf(game)||mode==='solo'){
          const best=order(current,old)<0?current:old;
          next.push(looks?{...best,members,names,looks}:best);
        }
        else next.push({...current,points:Math.min(1500,old.points+points),ms:Math.min(old.ms,ms),attempts:old.attempts+1});
      } else next.push(current);
    }
    next.sort(order);
    const updated={week,rows:{...rows,[game]:{...rows[game],[mode]:next.slice(0,limit)}}};
    if(path){
      try {
        writeFileSync(path+'.tmp',JSON.stringify(updated)+'\n',{mode:0o600});
        renameSync(path+'.tmp',path);
      } catch(error) {console.warn('Recreation rankings save failed:',error.code??error.name);return false;}
    }
    data=updated;return true;
  }
  return {board,save};
}
