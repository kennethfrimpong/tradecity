import { Chess } from 'chess.js';
import { npcLevel, rankBotMoves } from './npc-difficulty.js';

export const gameNames = { chess: 'Chess', oware: 'Mancala', ludo: 'Ludo' };
export const ludoColors = ['Red', 'Gold', 'Green', 'Blue'];
export const tableSeats = game => game === 'ludo' ? 4 : 2;
const chessClockMs = 600_000;
const chessIncrementMs = 5_000;

const chessMoves = board => board.moves({verbose:true}).map(({from,to,promotion})=>({kind:'chess',from,to,promotion}));

export function expireChessClock(state,time){
  if(state.game!=='chess'||state.winner!==null||!state.clock||time-state.clock.since<state.clock.remaining[state.turn])return false;
  state.clock.remaining[state.turn]=0;
  const opponent=state.turn===0?'b':'w';
  // The flag only wins if the opponent could still mate: a lone king, or a lone minor piece against a bare king, cannot.
  const pieces=state.chess.board().flat().filter(piece=>piece&&piece.type!=='k');
  const theirs=pieces.filter(piece=>piece.color===opponent);
  const canMate=theirs.length>1||theirs.length===1&&(!['n','b'].includes(theirs[0].type)||pieces.length>1);
  state.winner=canMate?1-state.turn:-1;
  state.result='Time expired';state.revision++;
  return true;
}

function moveChess(state,move,time){
  if(move.kind!=='chess'||typeof move.from!=='string'||typeof move.to!=='string'||
    !/^[a-h][1-8]$/.test(move.from)||!/^[a-h][1-8]$/.test(move.to)||
    move.promotion!==undefined&&!['q','r','b','n'].includes(move.promotion))return false;
  let played;
  try {played=state.chess.move({from:move.from,to:move.to,promotion:move.promotion});}
  catch {return false;}
  const {from,to,san,captured}=played;
  state.last={seat:state.turn,from,to,san,captured};
  if(state.clock){
    state.clock.remaining[state.turn]+=chessIncrementMs-Math.max(0,time-state.clock.since);
    state.clock.since=time;
  }
  state.turn=1-state.turn;
  if(state.chess.isCheckmate()){state.winner=1-state.turn;state.result='Checkmate';}
  else if(state.chess.isDraw()){state.winner=-1;state.result=state.chess.isStalemate()?'Stalemate':'Drawn position';}
  return true;
}

function sow(pits, from) {
  const after = [...pits];
  const trail = [];
  let seeds = after[from], last = from;
  after[from] = 0;
  while (seeds > 0) {
    last = (last + 1) % 12;
    if (last === from) continue;
    after[last]++;
    trail.push(last);
    seeds--;
  }
  return { after, last, trail };
}

export function owareMoves(state) {
  const first = state.turn * 6;
  const hasFood = state.pits.slice(6 - first, 12 - first).some(Boolean);
  return Array.from({ length: 6 }, (_, i) => first + i).filter(index =>
    state.pits[index] && (hasFood || sow(state.pits, index).after.slice(6 - first, 12 - first).some(Boolean)));
}

function finishOware(state) {
  state.score[0] += state.pits.slice(0, 6).reduce((a, b) => a + b, 0);
  state.score[1] += state.pits.slice(6).reduce((a, b) => a + b, 0);
  state.pits.fill(0);
  state.winner = state.score[0] === state.score[1] ? -1 : state.score[0] > state.score[1] ? 0 : 1;
}

export const owareTiming={pickup:450,between:320,fall:210,settle:320,bank:360};
export function owareMoveDuration(last){
  if(!last?.trail?.length)return 0;
  const t=owareTiming;
  return t.pickup+(last.trail.length-1)*t.between+t.fall+t.settle+(last.taken?.length??0)*t.bank;
}
function moveOware(state, move) {
  if (move.kind !== 'pit' || !owareMoves(state).includes(move.index)) return false;
  const { after, last, trail } = sow(state.pits, move.index);
  const owner = state.turn;
  const opponent = 1 - owner;
  const capture = [];
  for (let index = last; Math.floor(index / 6) === opponent && (after[index] === 2 || after[index] === 3); index = (index + 11) % 12) {
    capture.push(index);
  }
  const captured = capture.reduce((sum, index) => sum + after[index], 0);
  const remaining = after.slice(opponent * 6, opponent * 6 + 6).reduce((a, b) => a + b, 0);
  // A grand slam is a legal sow, with the opposing seeds left in play.
  const awarded = captured < remaining ? captured : 0;
  if (awarded) for (const index of capture) after[index] = 0;
  const before=state.pits;
  state.pits = after;
  state.last = { before,bankBefore:[...state.score],seat: owner, index: move.index, captured: awarded, trail, taken: awarded ? capture : [] };
  state.score[owner] += awarded;
  state.turn = opponent;
  if (state.score[owner] >= 25) state.winner = owner;
  else if (state.score[0] === 24 && state.score[1] === 24) state.winner = -1;
  else {
    const key = [state.turn, ...after].join(',');
    if (awarded) state.positions.clear();
    const repeated = (state.positions.get(key) ?? 0) + 1;
    state.positions.set(key, repeated);
    if (!owareMoves(state).length) finishOware(state);
    else if (repeated >= 3) finishOware(state);
  }
  return true;
}

// The 52 shared cells and the private five-cell lanes use the same board in the UI.
const redQuarter = [[1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0]];
const rotate = ([x,y]) => [14-y,x];
const rotated = (point, times) => {
  for (let i = 0; i < times; i++) point = rotate(point);
  return point;
};
export const ludoTrack = Array.from({ length: 4 }, (_, seat) => redQuarter.map(point => rotated(point, seat))).flat();
export const ludoHomes = Array.from({ length: 4 }, (_, seat) =>
  Array.from({ length: 5 }, (_, i) => rotated([i+1,7], seat)));
export const ludoYards = Array.from({ length: 4 }, (_, seat) =>
  // Two external racks at each end, shared by the physical and screen boards.
  Array.from({length:4},(_,i)=>[seat===0||seat===3?.6+i*1.32:13.4-i*1.32,seat<2?-1.33:15.33]));
const safe = new Set([8, 21, 34, 47]);
// The last ring cell before the start is the fork into home and isn't part of a token's circuit.
const homeAt = 51, goal = 56;
export const ludoCell = (seat, progress, token) => progress === -1 ? ludoYards[seat][token] :
  progress === goal ? [7,7] : progress >= homeAt ? ludoHomes[seat][progress-homeAt] : ludoTrack[(progress + seat * 13) % 52];
export const ludoSafeCells = [...safe].map(index => ludoTrack[index]);

// Opposite running lanes are separated by the coloured home strip. The
// three end cells of each arm have no parallel lane.
export const ludoFlags=state=>state.preset??(state.region==='NG'?
  {stars:false,side:false,back:false,bank:true}:{stars:true,side:true,back:true,bank:false});
const opposite=ludoTrack.map(([x,y])=>{
  if((y===6||y===8)&&(x<6||x>8))return ludoTrack.findIndex(([u,v])=>u===x&&v===14-y);
  if((x===6||x===8)&&(y<6||y>8))return ludoTrack.findIndex(([u,v])=>u===14-x&&v===y);
  return -1;
});
export const ludoRegion=value=>value==='NG'?'NG':'GH';

// A quick simulation filters out first moves that strand a usable second die.
// The published dice never come from a client. Players only select the order.
function pairOptions(state){
  const plans=[];
  for(const die of new Set(state.dice)){
    const remaining=state.dice.slice();
    remaining.splice(remaining.indexOf(die),1);
    for(const move of singleMoves({...state,die})){
      const tokens=state.tokens.map(row=>row.slice());
      const returns=ludoCaptures(state,move.destination);
      for(const r of returns)tokens[r.seat][r.index]=-1;
      tokens[state.turn][move.index]=returns.length&&ludoFlags(state).bank?goal:move.destination;
      const complete=tokens[state.turn].every(p=>p===goal);
      const both=complete||!remaining.length||singleMoves({...state,tokens,die:remaining[0]}).length>0;
      plans.push({die,move,both});
    }
  }
  return plans.some(p=>p.both)?plans.filter(p=>p.both):plans;
}
export function playableDice(state){
  return state.region==='NG'&&state.dice?.length?[...new Set(pairOptions(state).map(p=>p.die))]:[];
}
export function ludoMoves(state){
  if(state.region!=='NG')return singleMoves(state);
  if(!state.dice?.length)return [];
  return pairOptions(state).filter(p=>p.die===state.die).map(p=>p.move);
}
function singleMoves(state) {
  if (!state.die) return [];
  const me=state.turn, enemies=new Map(),walls=new Set();
  for(const [seat,row] of state.tokens.entries()){
    if(seat===me)continue;
    const seen=new Set();
    for(const p of row)if(p>=0&&p<homeAt){
      const cell=(p+seat*13)%52;
      if(seen.has(cell))walls.add(cell);
      seen.add(cell);
      enemies.set(cell,(enemies.get(cell)??0)+1);
    }
  }
  const shared=p=>(p+me*13)%52;
  const solitary=cell=>(!ludoFlags(state).stars||!safe.has(cell))&&enemies.get(cell)===1;
  return state.tokens[me].flatMap((progress,index,pieces)=>{
    if(progress===goal)return [];
    if(progress<0)return state.die===6&&!walls.has(shared(0))?[{index,destination:0}]:[];
    const destination=progress+state.die;
    const moves=[];
    let clear=destination<=goal;
    if(clear)for(let p=progress+1;p<=destination&&p<homeAt;p++){
      const cell=shared(p);
      if(walls.has(cell)){clear=false;break;}
      const target=opposite[cell],across=(target-me*13+52)%52;
      if(ludoFlags(state).side&&target>=0&&across<homeAt&&solitary(target)&&!pieces.includes(across)){
        moves.push({index,destination:across,side:p});
      }
    }
    // Only offer a detour if there really is a forward destination to choose.
    if(clear)moves.unshift({index,destination});else moves.length=0;
    const back=progress-state.die;
    if(ludoFlags(state).back&&progress<homeAt&&back>=0&&solitary(shared(back))&&!pieces.includes(back)){
      let open=true;
      for(let p=progress-1;p>=back;p--)if(walls.has(shared(p)))open=false;
      if(open)moves.push({index,destination:back,reverse:true});
    }
    return moves;
  });
}

export function ludoRoute(last){
  if(last?.index===undefined)return [];
  const stop=last.side??last.to;
  const path=[last.from];
  for(let i=1;i<=Math.min(6,Math.abs(stop-last.from));i++)path.push(last.from+i*Math.sign(stop-last.from));
  if(last.side!=null)path.push(last.to);
  return path;
}

// Count entry as space one. Only pieces still on the board break a tie on home count.
export function ludoProgress(pieces){
  let home=0,spaces=0;
  for(const pos of pieces){
    if(pos===goal)home++;
    else spaces+=pos+1;
  }
  return {home,spaces};
}
export function ludoScore(round,seat){
  const {home,spaces}=ludoProgress(round.tokens[seat]);
  return round.timedOut?`${home}/4 · ${spaces} ${spaces===1?'space':'spaces'}`:`${home}/4`;
}
export function endTimedLudo(round){
  if(round.game!=='ludo'||round.winner!==null)return;
  const scores=round.tokens.map(ludoProgress).map(({home,spaces})=>1000*home+spaces);
  const best=Math.max(...scores);
  round.winner=scores.indexOf(best)===scores.lastIndexOf(best)?scores.indexOf(best):-1;
  round.timedOut=true;
  round.result='Time up · most pieces home, then spaces on the board';
  round.revision++;
  round.last=null;
}

function nextLudo(state) {
  if(state.region==='NG'){
    state.die=playableDice(state)[0]??null;
    if(state.die!==null)return;
    state.dice=[];
    if(!state.doubleSix)state.turn=(state.turn+1)%state.tokens.length;
    state.doubleSix=false;
    return;
  }
  if (state.die !== 6 || state.sixes >= 3) {
    state.turn = (state.turn + 1) % state.tokens.length;
    state.sixes = 0;
  }
  state.die = null;
}

// A replay and the next legal action share one clock, including captures.
// All unplayed pieces in the yard lead to the same position. A reverse
// capture is a separate decision, even when just one piece can move.
export function forcedLudoMove(state){
  if(state.game!=='ludo'||!state.die||state.winner!==null)return null;
  if(playableDice(state).length>1)return null;
  const choices=ludoMoves(state), first=choices[0];
  if(!first||choices.some(m=>m.destination!==first.destination||m.reverse!==first.reverse||m.side!==first.side||state.tokens[state.turn][m.index]!==state.tokens[state.turn][first.index]))return null;
  return {kind:'token',index:first.index,reverse:!!first.reverse};
}

export function ludoTravel(last){
  if(last?.index==null)return 0;
  return last.from===-1?530:245*(ludoRoute(last).length-1);
}
export function ludoDuration(last){
  if(!last)return 0;
  if(last.index===undefined)return Math.max(last.launch?.duration??1150,last.secondLaunch?.duration??0)+230;
  const travel=ludoTravel(last);
  return travel+(last.captured||last.home?560:0)+155;
}
// Only call for a legal move. Use the same set of opponents for the
// destination preview and the actual return to the yard.
export function ludoCaptures(state,destination) {
  const owner=state.turn;
  if(destination<0||destination>=homeAt)return [];
  const cell=(destination+owner*13)%52;
  if(ludoFlags(state).stars&&safe.has(cell))return [];
  const returns=[];
  state.tokens.forEach((pieces,seat)=>{
    if(seat===owner)return;
    pieces.forEach((progress,index)=>{
      if(progress>=0&&progress<homeAt&&(progress+seat*13)%52===cell)
        returns.push({seat,index,from:progress});
    });
  });
  return returns;
}

function moveLudo(state, move, roll) {
  if (move.kind === 'roll' && state.die === null) {
    const toss=roll();
    state.die=typeof toss==='number'?toss:toss.face;
    if(state.region==='NG'){
      const other=roll();
      state.dice=[state.die,typeof other==='number'?other:other.face];
      state.doubleSix=state.dice.every(d=>d===6);
      state.last={seat:state.turn,roll:state.die,pair:state.dice.slice(),launch:toss.launch,secondLaunch:other.launch};
      nextLudo(state);
      if(!state.die)state.last.skipped=true;
      return true;
    }
    const six = state.die === 6;
    if (six) state.sixes++;
    else state.sixes = 0;
    state.last = { seat: state.turn, roll: state.die };
    if(typeof toss==='object')state.last.launch=toss.launch;
    if (state.sixes === 3) state.last.thirdSix=true;
    if (state.sixes === 3 || !ludoMoves(state).length) {
      state.last.skipped = true;
      nextLudo(state);
    }
    return true;
  }
  const die=state.region==='NG'&&move.die!==undefined?move.die:state.die;
  const choice = move.kind === 'token' && ludoMoves({...state,die}).find(option => option.index === move.index && Boolean(option.reverse)===(move.reverse===true)&&option.side===move.side);
  if (!choice) return false;
  const { index, destination } = choice;
  const owner = state.turn;
  const from = state.tokens[owner][index];
  const returns=ludoCaptures(state,destination);
  const captured=returns.length;
  for(const item of returns)state.tokens[item.seat][item.index]=-1;
  const banked=ludoFlags(state).bank&&captured>0;
  if(state.region==='NG'){
    state.dice.splice(state.dice.indexOf(die),1);
  }
  state.tokens[owner][index] = banked?goal:destination;
  state.last = { seat: owner, index, from, to: destination, roll: die, ...(banked?{banked:true}:{}), captured, returns, capturedSeats:returns.map(r=>r.seat), ...(choice.side!=null?{side:choice.side}:{}), home: banked||destination === goal };
  if (state.tokens[owner].every(progress => progress === goal)) {
    state.die = null;
    if(state.region==='NG')state.dice=[];
    state.winner = owner;
  } else nextLudo(state);
  return true;
}

export function newTableGame(game, seats, startTime, difficulty, region) {
  const round = { game, turn: 0, winner: null, last: null, revision: 0 };
  if (difficulty !== undefined) round.difficulty = npcLevel(difficulty);
  if(game==='chess')return {...round,chess:new Chess(),clock:startTime===undefined?null:{since:startTime,remaining:[chessClockMs,chessClockMs]}};
  if (game === 'oware') {
    const pits = Array(12).fill(4);
    return { ...round, pits, score: [0, 0], positions: new Map([[[0, ...pits].join(','), 1]]) };
  }
  return { ...round, region:ludoRegion(region), ...(region==='NG'?{dice:[]}:{}), tokens: Array.from({ length: seats }, () => Array(4).fill(-1)), die: null, sixes: 0 };
}

export function tableMove(state, seat, move, roll, time=Date.now()) {
  if (state.winner !== null || seat !== state.turn) return false;
  const moved = state.game === 'chess' ? moveChess(state,move,time) : state.game === 'oware' ? moveOware(state, move) : moveLudo(state, move, roll);
  if (moved) state.revision++;
  return moved;
}

export function tableSnapshot(state) {
  const { positions,chess, ...visible } = state;
  if(chess)return {...visible,board:chess.board().flat(),check:chess.inCheck(),legal:state.winner===null?chessMoves(chess):[]};
  return { ...visible, legal: state.winner !== null ? [] :
    state.game === 'oware' ? owareMoves(state) : [...new Set(ludoMoves(state).map(choice => choice.index))] };
}

const chessValue = {p:1,n:3.2,b:3.3,r:5,q:9,k:0};

function chessBot(board, level, random) {
  const legal = board.moves({verbose:true});
  if (!legal.length) return null;
  const merit = move => {
    const center = 'cdef'.includes(move.to[0]) && '3456'.includes(move.to[1]);
    const develops = ['n','b'].includes(move.piece) && '18'.includes(move.from[1]);
    return (move.san.endsWith('#') ? 100 : 0) + (chessValue[move.captured] ?? 0) +
      (chessValue[move.promotion] ?? 0) * .9 + (center ? .24 : 0) + (develops ? .27 : 0) +
      (move.san.startsWith('O-O') ? .65 : 0);
  };
  const ranked = rankBotMoves(legal, merit, random);
  let move = ranked[0];
  if (level === 'easy' && !move.san.endsWith('#')) {
    const shortlist = ranked.slice(0, Math.min(legal.length, 9));
    move = shortlist[Math.floor(random()*shortlist.length)];
  }
  if (level !== 'easy' && !move.san.endsWith('#')) {
    // Search a bounded shortlist to keep a busy room worker responsive.
    const candidates = ranked.slice(0, level === 'advanced' ? 9 : 4);
    const evaluated = rankBotMoves(candidates, candidate => {
      board.move(candidate);
      try {
        const enemy = board.turn();
        const defended = board.attackers(candidate.to, candidate.color).length;
        const hanging = board.attackers(candidate.to, enemy).length && !defended
          ? chessValue[candidate.promotion ?? candidate.piece] : 0;
        if (level === 'medium') return merit(candidate) - hanging * .82;
        const threat = board.moves({verbose:true}).reduce((worst, reply) => {
          if (reply.san.endsWith('#')) return 100;
          if (!reply.captured) return worst;
          const defenders = board.attackers(reply.to, candidate.color).length;
          const target = chessValue[reply.captured];
          return Math.max(worst, defenders ? target - chessValue[reply.piece] : target);
        }, 0);
        return merit(candidate) - threat - hanging * .15;
      } finally { board.undo(); }
    },random);
    move = evaluated[0];
  }
  const {from,to,promotion} = move;
  return {kind:'chess',from,to,promotion};
}

function owareBot(state, level, random) {
  const choices = owareMoves(state);
  const pick = moves => moves[Math.floor(random()*moves.length)];
  if (level === 'easy') return {kind:'pit',index:pick(choices)};
  const after = (round,index) => {
    const next = {...round,score:[...round.score],positions:new Map(round.positions)};
    moveOware(next,{kind:'pit',index});
    return next;
  };
  const ranked = rankBotMoves(choices, index => {
    const played = after(state,index);
    if (played.winner === state.turn) return 30;
    if (played.winner === 1 - state.turn) return -30;
    const reward = played.last.captured;
    if (level === 'medium' || played.winner !== null) return reward;
    const worst = Math.max(0,...owareMoves(played).map(reply => {
      const response = after(played,reply);
      return response.winner === played.turn ? 25 : response.last.captured;
    }));
    return reward - worst;
  },random);
  return {kind:'pit',index:ranked[0]};
}

export function npcTableMove(state, random = Math.random) {
  const level = npcLevel(state.difficulty);
  if (state.chess) return chessBot(state.chess,level,random);
  if (state.game === 'oware') return owareBot(state,level,random);
  if (state.die === null) return {kind:'roll'};
  const choices = state.region==='NG'?pairOptions(state).map(({move,die})=>({...move,die})):ludoMoves(state);
  const token=choice=>({kind:'token',...(choice?.die?{die:choice.die}:{}),index:choice?.index,...(choice?.reverse?{reverse:true}:{}),...(choice?.side!=null?{side:choice.side}:{})});
  if (level === 'easy') return token(choices[Math.floor(random()*choices.length)]);
  const ranked = rankBotMoves(choices, ({destination}) => {
    if(ludoFlags(state).bank&&ludoCaptures(state,destination).length)return 12;
    if (destination === goal) return 10;
    if (destination === 0) return 5;
    if (level === 'medium') return 0;
    if (destination >= homeAt) return 4;
    const cell = (destination + state.turn * 13) % 52;
    if (ludoFlags(state).stars&&safe.has(cell)) return 3 + destination / 52;
    let rank = destination / 52;
    state.tokens.forEach((pieces,seat) => {
      if (seat === state.turn) return;
      for (const progress of pieces) {
        if (progress < 0 || progress >= homeAt) continue;
        const gap = (cell - (progress + seat * 13) % 52 + 52) % 52;
        if (gap === 0) rank += 6;
        else if (gap <= 6) rank -= 1;
      }
    });
    return rank;
  },random);
  return token(ranked[0]);
}
