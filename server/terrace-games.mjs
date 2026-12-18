import { npcLevel } from '../src/npc-difficulty.js';
import { randomInt } from 'node:crypto';
import { nearestParkTable } from '../src/accra-park-layout.js';
import { ludoRegion, endTimedLudo, forcedLudoMove, ludoDuration, owareMoveDuration, expireChessClock, gameNames, newTableGame, npcTableMove, tableMove, tableSeats, tableSnapshot } from '../src/terrace-rules.js';
import { rankingKey } from './park-events.mjs';

const npcNames = {chess:['Nana Kofi'],oware:['Auntie Esi'],ludo:['Kojo','Abena','Kofi']};
const gameIds = Object.keys(gameNames);
const waitingFor = 10 * 60_000;
function startClock(table,minutes){
  const timed=table.game==='ludo'&&[15,30,60].includes(minutes);
  if(timed)table.round.minutes=minutes;
  table.expires=timed?table.started+minutes*60000:Infinity;
  table.assisted=new Set();
  table.deadline=table.started+30000;
}

export function createTerraceGames(send, { now = Date.now, roll = () => randomInt(1, 7), record, requestBoard, boardAudio, audience, physicalDice, countGame, verdict, verifyPreset } = {}) {
  const push = (player, message) => !player.offline && send(player.socket, message);
  const note = (player, reason) => push(player, { t: 'table-note', reason });
  let nextAdvancedChessMove=-Infinity;
  const tables = room => room.terraceTables ??= new Map();
  const list = room => [...tables(room).values()].map(table =>
    ({ game: table.game, table:table.id, region:table.region, preset:table.preset, occupied: table.people.length, playing: Boolean(table.round), practice:Boolean(table.practice) }));
  const availability = room => {
    const message = { t: 'table-tables', tables: list(room) };
    for (const player of room.players.values()) push(player, message);
  };
  const broadcast = table => {
    const round = table.round && tableSnapshot(table.round);
    if(round?.winner!=null&&!table.announced){
      table.announced=true;
      verdict?.(table.game,table.people,(_,i)=>round.winner===-1?'draw':round.winner===i?'win':'loss');
    }
    for (const [seat, player] of table.people.entries()) push(player, {
      t: 'table-state', game: table.game, region:table.region, preset:table.preset, table:table.id, time:now(), phase: !round ? 'lobby' : round.winner === null ? 'playing' : 'finished',
      seat, expires:Number.isFinite(table.expires)?table.expires:null,
      unranked:Boolean(table.unranked), assisted:[...(table.assisted??[])], deadline:!table.practice&&table.game==='ludo'?table.deadline:null,
      roundKey:table.started, looks:table.people.map(p=>p.look), practice:Boolean(table.practice), challenge:Boolean(table.physicalSeats), host: seat === 0, players: table.names ?? table.people.map(p => p.name), round,
    });
    if(round)audience?.changed(table);
  };
  const nearby = (player, game) => !player.inTaxi && !player.dispatchCrew && !player.mazeRun && !player.mazeLobby && player.at &&
    nearestParkTable(player.at[0],player.at[2],player.at[1],3.2,table=>table.id===game);
  const available = (player, table) => nearby(player,table.game)?.tableId===table.id;
  function release(table, reason) {
    audience?.end(table,reason);
    tables(table.room).delete(table.id);
    for (const player of table.people) {
      player.terraceTable = null;
      if (reason) push(player, { t: 'table-state', phase: 'idle', game: table.game, reason });
    }
    availability(table.room);
  }
  function leave(player, resign = false) {
    const table = player.terraceTable;
    if (!table) return;
    const round = table.round, seat = table.people.indexOf(player);
    if(round?.winner===null&&!resign&&table.game==='ludo'&&table.people.some(p=>p!==player&&!p.offline)){
      player.terraceTable=null;
      table.people[seat]={offline:true,name:player.name,look:player.look,id:player.id,
        resume:table.room.held?.has(player.resume)?player.resume:null,account:player.account};
      table.assisted.add(seat);
      table.unranked=true;
      broadcast(table);
      return;
    }
    // Choosing to leave a ranked two-player match concedes it; a dropped connection does not.
    if (resign && round && round.winner === null && !table.practice && table.people.length === 2 && table.names?.length === 2) {
      round.winner = 1 - seat;
      round.result = `${player.name ?? 'Your opponent'} resigned`;
      round.revision++;
      broadcast(table);
      finish(table);
      return;
    }
    player.terraceTable = null;
    if (table.round) {
      if (table.round.winner !== null) {
        tables(table.room).delete(table.id);
        for (const p of table.people) p.terraceTable = null;
        availability(table.room);
      } else release(table, 'A player left the table. Open a new match to play again.');
      return;
    }
    if(table.preset&&seat===0)apply(table,{region:table.region});
    table.people = table.people.filter(p => p !== player);
    if (table.people.length) broadcast(table);
    else tables(table.room).delete(table.id);
    availability(table.room);
  }
  function finish(table){
    countGame?.(table.game,'finished');
    if(!table.practice&&!table.unranked)record?.(table.people,table.game,table.round.winner,now()-table.started);
    release(table);
  }
  function pace(table,time){
    const {round}=table;
    const duration=round.game==='ludo'?ludoDuration(round.last):round.game==='oware'?owareMoveDuration(round.last):0;
    table.busyUntil=time+duration;
    table.deadline=table.busyUntil+30000;
    const think=round.game==='ludo'?(round.die===null?720:560):round.game==='chess'?1120:700;
    table.forced=round.turn<table.people.length?forcedLudoMove(round):null;
    table.nextMove=table.busyUntil+(table.forced?320:think);
  }
  const toss=message=>()=>physicalDice?.(message?.flick)??roll();
  function settings(player,value){
    if(value==null||value==='GH'||value==='NG')return {region:ludoRegion(value)};
    const proof=verifyPreset?.(value);
    if(!player.account||proof?.account!==player.account||!(proof.expires>now())||!proof.preset)return null;
    return {region:proof.preset.region,preset:proof.preset,expires:proof.expires};
  }
  function apply(table,choice){
    table.region=choice.region;
    table.preset=choice.preset;
    table.presetUntil=choice.expires;
    table.unranked=!!choice.preset;
    if(table.round&&choice.preset)table.round.preset=choice.preset;
  }
  const expired='Choose a saved setup again or select a standard rule.';
  function receive(player, message) {
    const { t, game } = message;
    const room = player.room;
    const current = player.terraceTable;
    if (t === 'table-board' && gameIds.includes(game)) {
      if(now()-(player.terraceBoardAsked??-Infinity)<120)return;
      player.terraceBoardAsked=now();return requestBoard?.(player,game);
    }
    if (t === 'table-sync') return push(player, { t: 'table-tables', tables: list(room) });
    if (t === 'table-leave') {
      leave(player, message.resign === true);
      return push(player, { t: 'table-state', phase: 'idle', game: current?.game });
    }
    if (t === 'table-practice' && gameIds.includes(game)) {
      const id=message.table, spot=nearby(player,game);
      if(current || !spot || spot.tableId!==id || tables(room).has(id) ||
        player.chair?.table!==id || !player.chair.practice)return note(player,'This practice table is unavailable.');
      const choice=game==='ludo'?settings(player,message.region):{};
      if(!choice)return note(player,expired);
      const started=now();
      const table={id,game,room,practice:true,people:[player],names:[player.name,...npcNames[game]],
        started,round:newTableGame(game,tableSeats(game),undefined,npcLevel(message.difficulty),choice.region)};
      if(game==='ludo')apply(table,choice);
      startClock(table,message.minutes);
      countGame?.(table.game,'started');
      player.terraceTable=table;
      player.chair=null;
      tables(room).set(id,table);
      broadcast(table);
      availability(room);
      return;
    }
    if (t === 'table-join' && gameIds.includes(game)) {
      if (current) return note(player, 'Leave your current table first.');
      const spot=nearby(player,game);
      if(!spot||message.table&&message.table!==spot.tableId)return note(player,'Walk up to the table to join.');
      const id=spot.tableId;
      if([...room.players.values()].some(p=>p.chair?.table===id && (p!==player || p.chair.practice)))return note(player,'This table is in use.');
      const table = tables(room).get(id) ?? {id,game,room,people:[],expires:now()+waitingFor};
      if(!table.people.length&&game==='ludo'){
        const choice=settings(player,message.region);
        if(!choice)return note(player,expired);
        apply(table,choice);
      }
      player.chair=null;
      if (table.round || table.people.length >= tableSeats(game)) return note(player, 'This table is in use.');
      if(table.people.some(other=>rankingKey(other)===rankingKey(player)))return note(player,'Use a separate player profile for each seat.');
      tables(room).set(id,table);
      table.people.push(player);
      player.terraceTable = table;
      broadcast(table);
      availability(room);
      return;
    }
    if (!current) return;
    if(t==='table-region'&&current.game==='ludo'&&!current.round&&current.people[0]===player){
      const choice=settings(player,message.region);
      if(!choice)return note(player,expired);
      apply(current,choice);
      broadcast(current);availability(room);
      return;
    }
    if (t === 'table-start' && current.people[0] === player && !current.round) {
      if (current.people.length < 2) return note(player, 'Wait for at least one friend to join.');
      if (current.people.some(p => !available(p,current))) return note(player, 'Everyone needs to be by the same table.');
      if(current.preset&&current.presetUntil<=now())return note(player,expired);
      current.names = [...current.people.map(p => p.name), ...npcNames[current.game]]
        .slice(0, message.fill === true ? tableSeats(current.game) : current.people.length);
      current.started=now();
      current.round = newTableGame(current.game,current.names.length,current.started,undefined,current.region);
      if(current.preset)current.round.preset=current.preset;
      boardAudio?.(room,current.id,current.game);
      startClock(current,message.minutes);
      countGame?.(current.game,'started');
      broadcast(current);
      availability(room);
      return;
    }
    if(t==='table-resume'&&current.assisted?.delete(current.people.indexOf(player))){
      if(current.round?.turn===current.people.indexOf(player))current.deadline=now()+30000;
      broadcast(current);
      return;
    }
    if (t !== 'table-move' || !current.round || message.revision !== current.round.revision) return;
    if(now()<current.busyUntil)return;
    if (!available(player,current)) return note(player, 'Return to your table to take your turn.');
    if(expireChessClock(current.round,now())){boardAudio?.(room,current.id,current.game,current.round);broadcast(current);finish(current);return;}
    if (tableMove(current.round,current.people.indexOf(player),message,toss(message),now())) {
      current.assisted?.delete(current.people.indexOf(player));
      pace(current,now());
      boardAudio?.(room,current.id,current.game,current.round);
      broadcast(current);
      if (current.round.winner !== null) finish(current);
    }
  }
  function tick(room, time) {
    for (const table of (room.terraceTables?.values() ?? [])) {
      if(table.round?.game==='ludo'&&time>=table.expires&&time>=(table.busyUntil??0)){
        endTimedLudo(table.round);
        broadcast(table);
        finish(table);
        continue;
      }
      if (!table.round && time >= table.expires) {
        release(table, 'This table has closed. Start a new match when you’re ready.');
        continue;
      }
      const round = table.round;
      if(round&&expireChessClock(round,time)){boardAudio?.(room,table.id,table.game,round);broadcast(table);finish(table);continue;}
      if (!round || time < table.nextMove || round.winner !== null) continue;
      if(!table.forced&&round.turn<table.people.length){
        if(round.game!=='ludo'||table.practice)continue;
        if(!table.assisted.has(round.turn)){
          if(time<table.deadline)continue;
          table.assisted.add(round.turn);
          table.unranked=true;
        }
      }
      if (round.game==='chess' && round.difficulty==='advanced') {
        // Stagger lookahead across rooms sharing this worker.
        if (time<nextAdvancedChessMove)continue;
        nextAdvancedChessMove=time+40;
      }
      table.nextMove = time + 650;
      if(!tableMove(round, round.turn, table.forced??npcTableMove(round), toss()))continue;
      pace(table,time);
      boardAudio?.(room,table.id,table.game,round);
      broadcast(table);
      if (round.winner !== null) finish(table);
    }
  }
  function reconnect(player,ticket){
    if(!ticket)return;
    for(const table of tables(player.room).values()){
      const i=table.people.findIndex(p=>p.offline&&p.resume===ticket&&(!p.account||p.account===player.account));
      if(i<0)continue;
      table.people[i]=player;
      player.terraceTable=table;
      table.assisted.delete(i);
      if(table.round.turn===i)table.deadline=now()+30000;
      broadcast(table);
      return;
    }
  }
  return { receive, tick, leave, reconnect };
}
