import { randomInt } from 'node:crypto';
import { nearParkTable } from '../src/accra-park-layout.js';
import { gameNames, newTableGame, npcTableMove, tableMove, tableSnapshot } from '../src/terrace-rules.js';

const npcNames = ['Auntie Esi', 'Kojo', 'Abena', 'Kofi'];
const seatLimit = game => game === 'oware' ? 2 : 4;
const gameIds = Object.keys(gameNames);
const waitingFor = 10 * 60_000;
const matchLimit = 45 * 60_000;

export function createTerraceGames(send, { now = Date.now, roll = () => randomInt(1, 7), record, requestBoard } = {}) {
  const push = (player, message) => send(player.socket, message);
  const note = (player, reason) => push(player, { t: 'table-note', reason });
  const tables = room => room.terraceTables ??= new Map();
  const list = room => [...tables(room).values()].map(table =>
    ({ game: table.game, occupied: table.people.length, playing: Boolean(table.round) }));
  const availability = room => {
    const message = { t: 'table-tables', tables: list(room) };
    for (const player of room.players.values()) push(player, message);
  };
  const broadcast = table => {
    const round = table.round && tableSnapshot(table.round);
    for (const [seat, player] of table.people.entries()) push(player, {
      t: 'table-state', game: table.game, phase: !round ? 'lobby' : round.winner === null ? 'playing' : 'finished',
      seat, host: seat === 0, players: table.names ?? table.people.map(p => p.name), round,
    });
  };
  const available = (player, game) => !player.inTaxi && !player.dispatchCrew && player.at &&
    nearParkTable(game, player.at[0], player.at[2], player.at[1], 4.2);
  function release(table, reason) {
    tables(table.room).delete(table.game);
    for (const player of table.people) {
      player.terraceTable = null;
      if (reason) push(player, { t: 'table-state', phase: 'idle', game: table.game, reason });
    }
    availability(table.room);
  }
  function leave(player) {
    const table = player.terraceTable;
    if (!table) return;
    player.terraceTable = null;
    if (table.round) {
      if (table.round.winner !== null) {
        tables(table.room).delete(table.game);
        for (const p of table.people) p.terraceTable = null;
        availability(table.room);
      } else release(table, 'A player left the table. Open a new match to play again.');
      return;
    }
    table.people = table.people.filter(p => p !== player);
    if (table.people.length) broadcast(table);
    else tables(table.room).delete(table.game);
    availability(table.room);
  }
  function finish(table){
    record?.(table.people,table.game,table.round.winner,now()-table.started);
    release(table);
  }
  function receive(player, message) {
    const { t, game } = message;
    const room = player.room;
    const current = player.terraceTable;
    if (t === 'table-board' && gameIds.includes(game)) return requestBoard?.(player,game);
    if (t === 'table-sync') return push(player, { t: 'table-tables', tables: list(room) });
    if (t === 'table-leave') {
      leave(player);
      return push(player, { t: 'table-state', phase: 'idle', game: current?.game });
    }
    if (t === 'table-join' && gameIds.includes(game)) {
      if (current) return note(player, 'Leave your current table first.');
      if (!available(player, game)) return note(player, 'Walk up to the table to join.');
      const table = tables(room).get(game) ?? { game, room, people: [], expires: now() + waitingFor };
      if (table.round || table.people.length >= seatLimit(game)) return note(player, 'This table is in use.');
      tables(room).set(game, table);
      table.people.push(player);
      player.terraceTable = table;
      broadcast(table);
      availability(room);
      return;
    }
    if (!current) return;
    if (t === 'table-start' && current.people[0] === player && !current.round) {
      if (current.people.length < 2) return note(player, 'Wait for at least one friend to join.');
      if (current.people.some(p => !available(p, current.game))) return note(player, 'Everyone needs to be by the table.');
      current.names = [...current.people.map(p => p.name), ...npcNames]
        .slice(0, message.fill === true ? seatLimit(current.game) : current.people.length);
      current.started=now();
      current.round = newTableGame(current.game, current.names.length);
      current.expires = now() + matchLimit;
      broadcast(current);
      availability(room);
      return;
    }
    if (t !== 'table-move' || !current.round || message.revision !== current.round.revision) return;
    if (!available(player, current.game)) return note(player, 'Return to the table to take your turn.');
    if (tableMove(current.round, current.people.indexOf(player), message, roll)) {
      current.nextMove = now() + 650;
      broadcast(current);
      if (current.round.winner !== null) finish(current);
    }
  }
  function tick(room, time) {
    for (const table of (room.terraceTables?.values() ?? [])) {
      if (time >= table.expires) {
        release(table, 'This table has closed. Start a new match when you’re ready.');
        continue;
      }
      const round = table.round;
      if (!round || time < table.nextMove || round.winner !== null || round.turn < table.people.length) continue;
      tableMove(round, round.turn, npcTableMove(round), roll);
      table.nextMove = time + 650;
      broadcast(table);
      if (round.winner !== null) finish(table);
    }
  }
  return { receive, tick, leave };
}
