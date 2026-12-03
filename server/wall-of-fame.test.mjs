import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFameBoard } from './wall-of-fame.mjs';
import { createRecreationBoard } from './recreation-board.mjs';
import { createMazeBoard } from './park-maze-board.mjs';
import { mazeCourse } from '../src/accra-park-layout.js';
import { fameGames } from '../src/wall-of-fame-data.js';

test('Wall of Fame groups existing weekly leaderboards and refreshes after recorded scores',()=>{
  const time=Date.UTC(2026,11,3,12);
  const recreation=createRecreationBoard();
  const maze=createMazeBoard();
  const wall=createFameBoard(recreation,maze);
  const before=wall.read(time);
  assert.equal(before.games.length,fameGames.length);
  assert.equal(wall.read(time+6000),before);
  for(const [mode,points] of [['npc-easy',8],['multiplayer',3]]){
    assert.ok(recreation.save(time,'dame',mode,[{members:['profile-ama'],names:['Ama'],points,ms:2000}]));
  }
  assert.ok(maze.save(time,{course:mazeCourse,names:['Kojo'],mode:'solo',ms:12400}));
  wall.invalidate();
  assert.equal(wall.read(time+4000),before);
  const update=wall.read(time+5100);
  const dame=update.games.find(game=>game.id==='dame').groups;
  assert.equal(dame['npc-easy'][0].points,8);
  assert.equal(dame.multiplayer[0].points,3);
  assert.deepEqual(update.games.find(game=>game.id==='maze').groups.solo,[{rank:1,names:['Kojo'],ms:12400}]);
  assert.equal(JSON.stringify(update).includes('profile-ama'),false);
  const nextWeek=wall.read(time+7*86400000);
  assert.equal(nextWeek.games.flatMap(game=>Object.values(game.groups)).flat().length,0);
});
