export const fieldX=172,fieldZ=305;
export const distances=[18,32,50,70];
export function fieldRound(){
  const hits=[];
  return {
    hits,
    get level(){return Math.min(3,Math.floor(hits.length/3));},
    get total(){return hits.reduce((sum,h)=>sum+h.score,0);},
    get complete(){return hits.length===12;},
    land(x,y){
      if(this.complete||!Number.isFinite(x)||!Number.isFinite(y))return;
      const score=Math.max(0,10-Math.floor(Math.hypot(x,y)/.125));
      const hit={level:this.level,score,x,y};
      hits.push(hit);
      return hit;
    }
  };
}
