// Draw without replacement. On a refill keep the last take out of the
// first draw, even for a two-take pool and a deterministic random source.
export function audioRotation(random=Math.random){
  const pools=new Map();
  return (name,count)=>{
    if(count<=1)return 0;
    let pool=pools.get(name);
    if(!pool||pool.count!==count){
      pool={count,last:-1,left:[]};
      pools.set(name,pool);
    }
    const {left,last}=pool;
    if(!left.length)for(let i=0;i<count;i++)left.push(i);
    const exclude=left.length===count&&last>=0;
    let index=Math.floor(random()*(left.length-Number(exclude)));
    if(exclude&&index>=last)index++;
    return pool.last=left.splice(index,1)[0];
  };
}
