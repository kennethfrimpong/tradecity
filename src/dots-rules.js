export const dotsSize={columns:4,rows:3};
export const dotsEdges=[];
export const dotBoxes=[];
const {columns,rows}=dotsSize;
const horizontal=(x,y)=>y*columns+x;
const vertical=(x,y)=>columns*(rows+1)+y*(columns+1)+x;
for(let y=0;y<=rows;y++)for(let x=0;x<columns;x++)dotsEdges.push({x,y,horizontal:true});
for(let y=0;y<rows;y++)for(let x=0;x<=columns;x++)dotsEdges.push({x,y,horizontal:false});
for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
  dotBoxes.push([horizontal(x,y),horizontal(x,y+1),vertical(x,y),vertical(x+1,y)]);
}
const boxesByEdge=dotsEdges.map((_,edge)=>dotBoxes.flatMap((box,index)=>box.includes(edge)?[index]:[]));

export const dotsBoard=()=>({edges:Array(dotsEdges.length).fill(-1),owners:Array(dotBoxes.length).fill(-1)});

export function moveDots(state,seat,move){
  const edge=move.edge;
  if(state.turn!==seat||move.kind!=='edge'||!Number.isInteger(edge)||state.edges[edge]!==-1)return false;
  state.edges[edge]=seat;
  let count=0;
  for(const index of boxesByEdge[edge]){
    if(dotBoxes[index].every(line=>state.edges[line]!==-1)){
      state.owners[index]=seat;
      count++;
    }
  }
  state.score[seat]+=count;
  state.last={seat,edge,points:count};
  if(state.owners.every(owner=>owner!==-1)){
    state.winner=state.score[0]===state.score[1]?-1:state.score[0]>state.score[1]?0:1;
  }else if(!count)state.turn=1-seat;
  return true;
}

export function dotsBot(state,random,level){
  const candidates=state.edges.flatMap((owner,edge)=>{
    if(owner!==-1)return [];
    const open=boxesByEdge[edge].map(index=>dotBoxes[index].filter(line=>state.edges[line]===-1).length);
    const takes=open.filter(count=>count===1).length;
    const offers=open.filter(count=>count===2).length;
    if(level==='easy')return [{edge,rank:takes*.35+random()}];
    const other=level==='advanced'&&offers
      ? dotBoxes.filter(box=>!box.includes(edge)&&box.filter(line=>state.edges[line]===-1).length===1).length
      : 0;
    return [{edge,rank:takes*8-offers*(level==='advanced'?4:3)-(takes?0:other*.8)+random()}];
  });
  candidates.sort((a,b)=>b.rank-a.rank);
  return {kind:'edge',edge:candidates[0].edge};
}
