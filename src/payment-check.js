// Short, bounded verification window after returning from a provider. Callers
// can only recheck an existing reference, never initiate another payment.
export function paymentCheck(active,verify,{schedule=setTimeout,cancel=clearTimeout}={}){
  const delays=[2000,4000,8000,15000];
  let timer,index=0;
  function stop(){
    if(timer!=null)cancel(timer);
    timer=null;
  }
  function next(){
    if(timer!=null||index>=delays.length||!active())return false;
    timer=schedule(()=>{
      timer=null;
      if(active())verify();
    },delays[index++]);
    return true;
  }
  return {next,stop};
}
