import { rankingKey } from './park-events.mjs';
import { parkGamePlace, parkGameTables } from '../src/accra-park-layout.js';

const offerLife = 120_000;
const rankedIds = new Set(['chess', 'oware', 'ludo']);
const tableById = new Map(parkGameTables.map(table => [table.tableId, table]));

export function createTableChairs(send, terrace, recreation, now = Date.now, audience) {
  const push = (p, message) => send(p.socket, message);
  const note = (p, reason) => push(p, {t:'chair-note', reason});
  const sitters = (room, table) => [...room.players.values()].filter(p => p.chair?.table === table);
  const terraceAt = (room, table) => room.terraceTables?.get(table);
  const parkAt = (room, table) => [...(room.parkEvents ?? [])].find(g => g.table === table);
  const active = (room, table) => terraceAt(room, table) || parkAt(room, table);
  const closeEnough = (p, spot, radius) => p.at && Math.abs(p.at[1] - spot.y) < .65 &&
    Math.hypot(p.at[0] - spot.x, p.at[2] - spot.z) <= radius;
  function seated(p, chair) {
    return (p.at?.[5] >> 1) === 1 && closeEnough(p, parkGamePlace(chair.table, chair.index), .39);
  }
  const leave = p => { p.chair = null; };

  function receive(p, message) {
    if (message.t === 'chair-leave') { leave(p); return; }
    const {table, index} = message;
    const spot = parkGamePlace(table, index);
    const layout = tableById.get(table);
    if (!spot || !layout || p.inTaxi || p.dispatchCrew || p.terraceTable || p.parkEvent || p.mazeRun || p.mazeLobby) return;
    const peers = sitters(p.room, table);
    const game = active(p.room, table);
    if (message.t === 'chair-sit' || message.t === 'chair-practice') {
      const practice = message.t === 'chair-practice';
      if (practice && (!rankedIds.has(layout.id) || index !== 0)) return;
      if (!practice && index > 1) return note(p, 'Use one of the two facing seats to start a challenge.');
      if (!closeEnough(p, spot, practice ? 3 : 1.3)) return note(p, 'Move closer to the chair.');
      if (game || peers.some(other => other !== p && (practice || other.chair.practice || other.chair.index === index))) {
        return note(p, 'This seat is in use.');
      }
      p.chair = {table, index, practice, expires:now() + 30_000, offerUntil:0};
      return push(p, {t:'chair-seated', table, index, practice});
    }
    const chair = p.chair;
    if (!chair || chair.table !== table || chair.index !== index || chair.practice || game || !seated(p, chair)) return;
    if (message.t === 'chair-offer' || message.t === 'chair-cancel') {
      const target=peers.find(other=>other!==p&&other.id===message.to&&seated(other,other.chair));
      if(message.t==='chair-offer'&&message.to!==undefined&&!target)return note(p,'That player has left the seat.');
      chair.offerUntil = message.t === 'chair-offer' ? now() + offerLife : 0;
      chair.target = target?.id;
      return;
    }
    if (message.t !== 'chair-accept') return;
    const host = peers.find(other => other.id === message.from && other !== p && other.chair.offerUntil > now() &&
      (other.chair.target===undefined||other.chair.target===p.id) && seated(other, other.chair));
    if (!host) return note(p, 'That challenge has expired.');
    if(rankingKey(host)===rankingKey(p))return note(p,'Use separate player profiles for the two seats.');
    const previous = new Map([[host,host.chair.index],[p,index]]);
    const ranked = rankedIds.has(layout.id);
    const join = person => ranked ? terrace.receive(person,{t:'table-join',game:layout.id,table}) :
      recreation.receive(person,{t:'park-play',game:layout.id,table,mode:'multiplayer'});
    leave(host);
    leave(p);
    join(host);
    join(p);
    const match = active(p.room, table);
    if (!match?.people.includes(p) || !match.people.includes(host)) {
      if (ranked) terrace.leave(host);
      else recreation.leave(host);
      for(const person of [host,p])note(person,'The challenge could not start. Try again from the table.');
      return;
    }
    match.physicalSeats = previous;
    if (ranked) terrace.receive(host,{t:'table-start',fill:true});
    else recreation.receive(host,{t:'park-start'});
  }

  function track(p) {
    if (!p.chair) return;
    if(seated(p,p.chair)){p.chair.arrived=true;return;}
    if(p.chair.arrived && !closeEnough(p,parkGamePlace(p.chair.table,p.chair.index),.48) ||
      !p.chair.arrived && now()>=p.chair.expires)leave(p);
  }

  function tick(room) {
    const byTable=new Map();
    for (const p of room.players.values()) {
      track(p);
      if(!p.chair)continue;
      const list=byTable.get(p.chair.table)??[];
      list.push(p);
      byTable.set(p.chair.table,list);
    }
    const games = [];
    const challenges = [], seats=[];
    for (const {tableId} of parkGameTables) {
      const sitting = byTable.get(tableId)??[];
      const match = active(room, tableId);
      const practice = sitting.find(p => p.chair.practice);
      if (match || practice) {
        const players = match?.people ?? [practice];
        const positions = players.map((p,index)=>[p.id,match?.physicalSeats?.get(p) ?? index]);
        const total = match ? match.names?.length ?? (match.mode === 'npc' ? positions.length+1 : positions.length) :
          tableById.get(tableId).seats;
        const used = new Set(positions.map(([, index]) => index));
        const bots = Array.from({length:tableById.get(tableId).seats}, (_, i) => i)
          .filter(i=>!used.has(i)).slice(0,total-positions.length);
        games.push({table:tableId,positions,bots,...(match?audience?.describe(room,match):{})});
      }
      for (const p of sitting) {
        if(!seated(p,p.chair)||p.chair.practice)continue;
        seats.push({id:p.id,name:p.name,table:tableId});
        if(p.chair.offerUntil > now() && (p.chair.target===undefined || sitting.some(other=>other.id===p.chair.target&&seated(other,other.chair)))){
          challenges.push({by:p.id,name:p.name,table:tableId,to:p.chair.target});
        }
      }
    }
    const state = JSON.stringify({t:'chair-world',games,challenges,seats});
    for (const p of room.players.values()) {
      if (p.chairSnapshot === state) continue;
      p.chairSnapshot = state;
      push(p, state);
    }
  }

  return {receive, leave, tick};
}
