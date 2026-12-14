export const symbols={
  dualsense:['✕','○','□','△','L1','R1','L2','R2','Create','Options','L3','R3','↑','↓','←','→'],
  standard:['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS','↑','↓','←','→']
};
export const identity=()=>Array.from({length:16},(_,i)=>i);
export const family=pad=>/dual[ -]?(?:sense|shock)|playstation|054c.*(?:0ce6|0df2|09cc|05c4)|wireless controller.*0ce6/i.test(pad?.id)?'dualsense':'standard';
const key=kind=>'tradecity.keys.v1.'+kind;
const saved=new Map();
export function validMap(map){
  return Array.isArray(map)&&map.length===16&&identity().every(index=>map.includes(index));
}
export function layout(kind){
  if(!saved.has(kind)){
    let map;
    try{map=JSON.parse(localStorage.getItem(key(kind)));}catch{}
    saved.set(kind,validMap(map)?map:identity());
  }
  return saved.get(kind);
}
export function save(kind,map){
  if(!validMap(map))return false;
  saved.set(kind,map);
  try{localStorage.setItem(key(kind),JSON.stringify(map));return true;}catch{return false;}
}
export function swap(map,action,physical){
  const next=map.slice(),other=next.indexOf(physical);
  if(other>=0&&Number.isInteger(action)&&action>=0&&action<16)[next[action],next[other]]=[next[other],next[action]];
  return next;
}
const idle=Object.freeze({pressed:false,touched:false,value:0});
export function axis(value){
  if(!Number.isFinite(value)||Math.abs(value)<=.17)return 0;
  return Math.sign(value)*Math.min(1,(Math.abs(value)-.17)/.83);
}
export function mappedPad(raw){
  if(!raw)return;
  const map=layout(family(raw));
  const {id,index,connected,mapping,axes,buttons,vibrationActuator,timestamp}=raw;
  return {raw,id,index,connected,mapping,axes,vibrationActuator,timestamp,
    buttons:Array.from({length:Math.max(buttons.length,16)},(_,i)=>buttons[map[i]??i]??idle)};
}
