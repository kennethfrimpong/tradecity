import assert from 'node:assert/strict';
import { test } from 'node:test';
import { npcLevels, npcRankingMode, recommendNpcLevel } from '../src/npc-difficulty.js';
import { boardReaction } from '../src/recreation-sound.js';
import { newTableGame, npcTableMove, tableMove, tableSnapshot } from '../src/terrace-rules.js';
import { npcAction, playEvent, startEvent } from '../src/park-event-rules.js';
import { createRecreationBoard } from './recreation-board.mjs';

function chessSequence(moves){
  const state=newTableGame('chess',2);
  for(const [from,to] of moves)assert.ok(tableMove(state,state.turn,{kind:'chess',from,to}));
  return state;
}

test('Chess only announces genuine check and Dame captures have no repeated commentary',()=>{
  const capture=chessSequence([['e2','e4'],['d7','d5'],['e4','d5']]);
  assert.equal(capture.last.captured,'p');
  assert.equal(tableSnapshot(capture).check,false);
  assert.equal(boardReaction('chess',capture),null);
  const check=chessSequence([['e2','e4'],['d7','d6'],['f1','b5']]);
  assert.equal(tableSnapshot(check).check,true);
  assert.deepEqual(boardReaction('chess',check),['cheer','check']);
  assert.deepEqual(boardReaction('chess',tableSnapshot(check)),['cheer','check']);
  for(const captures of [1,2,3])assert.equal(boardReaction('dame',{winner:null,last:{captures}}),null);
  assert.deepEqual(boardReaction('dame',{winner:null,last:{captures:2,promotes:true}}),['cheer']);
});

test('all three Chess difficulty levels select legal moves without mutating the position',()=>{
  for(const level of npcLevels){
    const state=newTableGame('chess',2,undefined,level);
    for(let i=0;i<12&&state.winner===null;i++){
      const before=state.chess.fen();
      const move=npcTableMove(state,()=>.38);
      assert.equal(state.chess.fen(),before);
      assert.ok(tableMove(state,state.turn,move),level);
    }
    assert.equal(tableSnapshot(state).difficulty,level);
  }
});

test('NPC levels preserve legal actions and only apply to computer matches',()=>{
  for(const level of npcLevels){
    for(const game of ['dame','dominoes','kite-calabash','dots','eight-ball','mini-golf']){
      const state=startEvent(game,'npc',0,()=>.38,2,level);
      state.turn=1;
      assert.ok(playEvent(state,1,npcAction(state,()=>.38),()=>.38),game+' '+level);
    }
  }
  assert.equal(startEvent('dame','npc',0,undefined,2,'impossible').difficulty,'medium');
  assert.equal(startEvent('dame','multiplayer',0,undefined,2,'advanced').difficulty,undefined);
});

test('calibration needs a finished match and standings stay separate by difficulty',()=>{
  assert.equal(recommendNpcLevel({game:'chess',winner:null}),null);
  assert.equal(recommendNpcLevel({game:'chess',winner:-1}),'medium');
  assert.equal(recommendNpcLevel({game:'chess',winner:0}),'advanced');
  assert.equal(recommendNpcLevel({game:'dame',winner:1,score:[11,12]}),'medium');
  assert.equal(recommendNpcLevel({game:'dame',winner:1,score:[7,20]}),'easy');
  const time=Date.UTC(2026,11,3,12);
  const scores=createRecreationBoard();
  for(const [level,points] of [['medium',3],['easy',6],['advanced',9]]){
    const mode=npcRankingMode('npc',level);
    assert.ok(scores.save(time,'dame',mode,[{members:['ama'],names:['Ama'],points,ms:900}]));
    assert.equal(scores.board(time,'dame',mode,['ama'],['ama']).placements[0].points,points);
  }
  assert.equal(npcRankingMode('multiplayer','easy'),'multiplayer');
  assert.equal(scores.board(time,'dame','npc',['ama']).city[0].points,3);
});
