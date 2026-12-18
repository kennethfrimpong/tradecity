// One lane per fetch + decode, shared across all variants and preload callers.
export function audioJobs(limit=4){
  const queue=[];
  let active=0;
  function drain(){
    while(queue.length&&active<limit){
      active++;
      const {task,resolve,reject}=queue.shift();
      Promise.resolve().then(task).then(resolve,reject).finally(()=>{active--;drain();});
    }
  }
  return task=>new Promise((resolve,reject)=>{
    queue.push({task,resolve,reject});
    drain();
  });
}
