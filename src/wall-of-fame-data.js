import { hideGame, hideRoles } from './hide-seek-layout.js';
import { npcLevels, npcRankingMode } from './npc-difficulty.js';
import { eventScoreLabel, eventIds, events, isGolf, supportsSolo } from './recreation-layout.js';

export const fameGames = [
  {id:'chess',name:'Chess',modes:['multiplayer']},
  {id:'oware',name:'Mancala',modes:['multiplayer']},
  {id:'ludo',name:'Ludo',modes:['multiplayer']},
  ...eventIds.map(id=>({id,name:events[id].name,modes:[
    'multiplayer',...npcLevels.map(level=>npcRankingMode('npc',level)),...(supportsSolo(id)?['solo']:[]),
  ]})),
  {id:'maze',name:'Hedge Maze',modes:['solo','team']},
  {id:hideGame,name:'Hide & Seek',modes:hideRoles},
];
export const fameModes = {
  multiplayer:'Multiplayer', solo:'Solo', team:'Team', seeker:'Seekers', hider:'Hiders',
  npc:'NPC · Medium', 'npc-easy':'NPC · Easy', 'npc-advanced':'NPC · Advanced',
};
export function fameScore(id, row) {
  if (id==='kart') return eventScoreLabel(id,row.points);
  if (isGolf(id)) return (100-row.points)+' strokes';
  if (id==='maze'||id==='pilolo') {
    const seconds=Math.floor(row.ms/1000);
    return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+'.'+Math.floor(row.ms%1000/100);
  }
  return row.points+' pts';
}

export const playerInitials=name=>name.trim().split(/\s+/).slice(0,2).map(part=>[...part][0]??'').join('').toUpperCase();
