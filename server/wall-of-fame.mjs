import { fameGames } from '../src/wall-of-fame-data.js';
import { weekStart } from './recreation-board.mjs';

export function createFameBoard(recreation, maze) {
  let cached, dirty=true;
  function read(time) {
    const week=weekStart(time);
    // All room workers share this read snapshot. Writes stay in the existing ranking stores.
    if(cached?.week===week && (!dirty||time-cached.updated<5000))return cached;
    const mazeRows=maze.board(time);
    const games=fameGames.map(({id,modes})=>({id, groups:Object.fromEntries(modes.map(mode=>{
      const rows=id==='maze'
        ? mazeRows[mode].map(({ms,names,looks},index)=>({ms,names,...(looks?{looks}:{}),rank:index+1}))
        : recreation.board(time,id,mode,[]).city;
      return [mode,rows];
    }))}));
    dirty=false;
    cached={week,updated:time,games};
    return cached;
  }
  return {read,invalidate(){dirty=true;}};
}
