import { gardenWalk, inGarden } from './garden-layout.js';

export function createGardenWalk(button,player,onStart) {
  let next=0;
  let finishedUntil=0;
  const last=gardenWalk.length-1;
  const distanceTo=([x,z])=>Math.hypot(player.x-x,player.z-z);
  const nearStart=()=>inGarden(player.x,player.z)&&distanceTo(gardenWalk[0])<1.62;

  button.onclick=()=>{
    if(next){
      next=0;
      return;
    }
    if(!nearStart())return;
    onStart();
    finishedUntil=0;
    next=1;
  };

  function update(now) {
    if(next && !inGarden(player.x,player.z))next=0;
    if(next && distanceTo(gardenWalk[next])<1.40){
      next++;
      if(next>last){
        next=0;
        finishedUntil=now+4800;
      }
    }
    button.hidden=!(next||nearStart());
    const action=next?'Leave garden loop':'Start garden loop';
    if(button.lastElementChild.textContent!==action)button.lastElementChild.textContent=action;
    if(next)return `Garden loop · ${next-1}/${last}`;
    return now<finishedUntil?'Garden loop complete':'';
  }

  return {
    update,
    objective:()=>next?gardenWalk[next]:null,
    info:()=>({next:next||null,complete:performance.now()<finishedUntil}),
  };
}
