import {arcadeGames,outdoorGames} from './game-directory.js';
export const deck=5.4;
const pulse=arcadeGames.find(game=>game.kind==='beat');
export const stations=[...arcadeGames,...[[0,46,268],[1,116,254],[2,106,254],[4,116,264],[3,106,264]].map(([i,x,z])=>({...arcadeGames[i],x,z})),...[109,112,115].map(x=>({...pulse,x}))];
export function stationNear({x,y,z}){
  if(Math.abs(y)<.46&&x>224&&Math.abs(z-311)<2.13)return outdoorGames.find(s=>s.kind==='boat');
  if(Math.abs(y)<.46)return outdoorGames.find(s=>Math.abs(x-s.x)<(s.kind==="archery"?4.8:2.8)&&s.z-z<6&&s.z-z>-1);
  if(Math.abs(y-deck)>.46)return;
  return stations.find(s=>Math.abs(s.x-x)<(s.kind==='beat'?1.02:1.85)&&s.z-z<3.3&&s.z-z>-.3);
}

export const tableGames=['hockey','tennis','football'];
export const turnGames=['archery','darts','hoops'];
export const maxSeats=kind=>tableGames.includes(kind)?2:kind==='boat'?6:4;
export const pulseInterval=2600;
export const pulsePosition=(index,ms)=>Math.sin((ms/1000-1.3)*(3.2+.56*index))*.46;
