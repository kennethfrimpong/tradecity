// Reset only after a room welcomes us. TCP open alone doesn't mean we got in.
export function reconnectDelay(random=Math.random){
  let delay=1000;
  return {
    next(){
      const wait=delay+random()*Math.min(2000,delay*.4);
      delay=Math.min(15000,delay*2);
      return wait;
    },
    reset(){delay=1000;}
  };
}
