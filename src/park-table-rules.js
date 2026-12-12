const diagonals=[[-1,-1],[1,-1],[-1,1],[1,1]];
const sign=seat=>seat===0?1:-1;
const slot=(x,y)=>x>=0&&x<10&&y>=0&&y<10?y*10+x:-1;

function dameJumps(board,index,piece,removed) {
  const moves=[];
  for(const [dx,dy] of diagonals) {
    let opponent=-1;
    for(let distance=1;distance<10;distance++){
      const to=slot(index%10+dx*distance,Math.floor(index/10)+dy*distance);
      if(to<0)break;
      if(board[to]){
        if(Math.sign(board[to])===Math.sign(piece)||opponent>=0||removed.includes(to))break;
        opponent=to;
      } else if(opponent>=0) {
        moves.push({to,over:opponent});
        if(Math.abs(piece)===1)break;
      } else if(Math.abs(piece)===1)break;
    }
  }
  return moves;
}
function chains(board,index,piece,removed=[],path=[]){
  const jumps=dameJumps(board,index,piece,removed);
  if(!jumps.length)return path.length?[{path,taken:removed}]:[];
  return jumps.flatMap(({to,over})=>{
    const next=[...board];
    next[index]=0;next[to]=piece;
    return chains(next,to,piece,[...removed,over],[...path,to]);
  });
}
export function dameLegal(board,seat,practice=false) {
  const moves=[], captures=[];
  for(let from=0;from<100;from++){
    const piece=board[from];
    if(Math.sign(piece)!==sign(seat))continue;
    for(const chain of chains(board,from,piece))captures.push({from,...chain});
    for(const [dx,dy] of diagonals) {
      if(Math.abs(piece)===1&&dy!==-sign(seat))continue;
      for(let step=1;step<10;step++){
        const to=slot(from%10+dx*step,Math.floor(from/10)+dy*step);
        if(to<0||board[to])break;
        moves.push({from,path:[to],taken:[]});
        if(Math.abs(piece)===1)break;
      }
    }
  }
  if(practice)return [...captures,...moves];
  if(!captures.length)return moves;
  const max=Math.max(...captures.map(m=>m.taken.length));
  return captures.filter(m=>m.taken.length===max);
}
const pieces=new Map([[0,[[54,1],[45,-1],[27,-1],[63,1],[72,-1]]],[1,[[58,1],[47,-1],[25,-1],[63,1],[32,-1]]],
  [2,[[72,1],[63,-1],[45,-1],[27,-1],[81,1]]],[3,[[56,1],[45,-1],[23,-1],[65,1],[76,-1]]],[4,[[74,1],[65,-1],[47,-1],[27,-1],[85,1]]]]);
function damePosition(puzzle=null){
  const board=Array(100).fill(0);
  if(puzzle!==null)for(const [i,p] of pieces.get(puzzle))board[i]=p;
  else for(let i=0;i<100;i++){
    const row=Math.floor(i/10);
    if((row+i%10)%2)board[i]=row<4?-1:row>5?1:0;
  }
  return board;
}
export const sameMove=(a,b)=>a?.from===b?.from&&Array.isArray(b?.path)&&a.path.length===b.path.length&&a.path.every((point,i)=>point===b.path[i]);
export const damePuzzleCount=()=>pieces.size;
export function initDame(mode){
  const board=damePosition(mode==='solo'?0:null);
  return {board,mode,turn:0,round:0,score:[0,0],kingMoves:0,seen:new Map(),winner:null,last:null};
}
export function moveDame(state,seat,move){
  if(seat!==state.turn||move.kind!=='dame')return false;
  const legal=dameLegal(state.board,seat), chosen=legal.find(m=>sameMove(m,move));
  if(state.mode==='solo'){
    if(!Number.isInteger(move.from)||!Array.isArray(move.path)||move.path.length<1||move.path.length>20||
      !move.path.every(i=>Number.isInteger(i)&&i>=0&&i<100))return false;
    if(!chosen&&!dameLegal(state.board,seat,true).some(m=>sameMove(m,move)))return false;
    const points=chosen?.taken.length??0;
    // Dame forces the longest capture, so every legal move is the best one; anything else scores 0.
    const best=Math.max(0,...legal.map(m=>m.taken.length));
    state.score[0]+=points;
    state.last={points,best};
    state.round++;
    if(state.round===pieces.size)state.winner=0;
    else state.board=damePosition(state.round);
    return true;
  }
  if(!chosen)return false;
  const piece=state.board[chosen.from], to=chosen.path.at(-1);
  state.board[chosen.from]=0;
  for(const i of chosen.taken)state.board[i]=0;
  const promotes=piece===1&&to<10||piece===-1&&to>=90;
  state.board[to]=promotes?piece*2:piece;
  state.score[seat]+=chosen.taken.length;
  state.last={seat,from:chosen.from,to,path:chosen.path,taken:chosen.taken,captures:chosen.taken.length,promotes};
  state.turn=1-seat;
  if(!dameLegal(state.board,state.turn).length)state.winner=seat;
  else {
    state.kingMoves=(!chosen.taken.length&&Math.abs(piece)===2)?state.kingMoves+1:0;
    if(!state.kingMoves)state.seen.clear();
    const key=state.board.join(',')+':'+state.turn;
    const repeated=(state.seen.get(key)??0)+1;
    state.seen.set(key,repeated);
    if(repeated>=3||state.kingMoves>=50)state.winner=-1;
  }
  return true;
}
export const dots=Array.from({length:7},(_,a)=>Array.from({length:7-a},(_,i)=>[a,a+i])).flat();
const tileId=(a,b)=>dots.findIndex(([x,y])=>x===Math.min(a,b)&&y===Math.max(a,b));
const dominoPuzzles=[
  {ends:[1,6],hand:[[1,5],[0,6],[2,5],[2,3],[2,4]]},
  {ends:[2,5],hand:[[0,2],[2,6],[1,5],[3,4],[1,3]]},
  {ends:[0,3],hand:[[0,2],[0,5],[3,4],[3,6],[2,6]]},
  {ends:[4,6],hand:[[2,4],[0,4],[5,6],[2,5],[2,3]]},
  {ends:[1,4],hand:[[1,4],[4,5],[0,1],[0,0],[3,6]]},
];
function dominoPuzzle(state){
  const {ends,hand}=dominoPuzzles[state.round];
  state.ends=[...ends];state.hands=[hand.map(([a,b])=>tileId(a,b))];state.chain=[[...ends]];
}
export function initDominoes(mode,random){
  const state={mode,turn:0,score:[0,0],round:0,winner:null,last:null,passes:0,ends:null,chain:[]};
  if(mode==='solo'){dominoPuzzle(state);return state;}
  const bag=dots.map((_,i)=>i);
  for(let i=bag.length-1;i>0;i--){
    const swap=Math.floor(random()*(i+1));
    [bag[i],bag[swap]]=[bag[swap],bag[i]];
  }
  state.hands=[bag.splice(0,7),bag.splice(0,7)];
  state.bag=bag;
  return state;
}
export function dominoMoves(state,seat){
  return state.hands[seat].flatMap(index=>{
    const ends=state.ends, pips=dots[index];
    if(!ends)return [{kind:'tile',index,end:1}];
    return ends.flatMap((edge,end)=>pips.includes(edge)?[{kind:'tile',index,end}]:[]);
  });
}
const handPips=hand=>hand.reduce((sum,id)=>sum+dots[id][0]+dots[id][1],0);
export function moveDomino(state,seat,move) {
  if(seat!==state.turn)return false;
  const legal=dominoMoves(state,seat);
  if(move.kind==='tile'&&legal.some(m=>m.index===move.index&&m.end===move.end)){
    const [a,b]=dots[move.index],edge=state.ends?.[move.end];
    const outward=a===edge?b:a;
    const placed=!state.ends?[a,b]:move.end?[edge,outward]:[outward,edge];
    if(!state.ends)state.ends=[...placed];
    else state.ends[move.end]=outward;
    if(move.end)state.chain.push(placed);else state.chain.unshift(placed);
    state.hands[seat]=state.hands[seat].filter(id=>id!==move.index);
    state.passes=0;
    state.last={seat,tile:placed,end:move.end};
    if(state.mode==='solo'){
      state.score[0]++;
      if(!dominoMoves(state,0).length)return nextPuzzle(state);
    } else if(!state.hands[seat].length){
      state.winner=seat;state.score[seat]=handPips(state.hands[1-seat]);
    } else state.turn=1-seat;
    return true;
  }
  if(state.mode==='solo')return move.kind==='next'&&nextPuzzle(state);
  if(legal.length)return false;
  if(move.kind==='draw'&&state.bag.length){
    state.hands[seat].push(state.bag.pop());state.last={seat,drew:true};
    return true;
  }
  if(move.kind==='pass'&&!state.bag.length){
    state.passes++;state.last={seat,passed:true};state.turn=1-seat;
    if(state.passes===2){
      const [a,b]=state.hands.map(handPips);
      state.winner=a===b?-1:a<b?0:1;
      if(state.winner>=0)state.score[state.winner]=Math.abs(a-b);
    }
    return true;
  }
  return false;
}
function nextPuzzle(state){
  state.round++;
  if(state.round===dominoPuzzles.length)state.winner=0;
  else dominoPuzzle(state);
  return true;
}
