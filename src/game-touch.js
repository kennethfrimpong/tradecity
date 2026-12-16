import { gameLevel } from './sound-levels.js';
// Local player feedback only. Never pulse a spectator's handset for a remote move.
const pulses={
  step:[11,.025,.12],roll:[23,.09,.25],score:[26,.14,.27],
  capture:[65,.42,.66],home:[90,.32,.52],danger:[25,.16,.28],bump:[55,.12,.23]
};
let usingPad=false,preferredPad,until=0,dangerAt=-Infinity;
export function registerPad(pad){
  preferredPad=pad?.index;
  usingPad=!!pad;
}
if(typeof window!=='undefined'){
  for(const type of ['pointerdown','keydown'])window.addEventListener(type,()=>{usingPad=false;},{capture:true,passive:true});
}
/** @param {string} kind @param {{pad?: Gamepad}} [options] */
export function pulse(kind,options={}){
  const api=globalThis.navigator,profile=pulses[kind];
  if(!api||!Object.hasOwn(pulses,kind)||globalThis.document?.hidden||api.userActivation?.hasBeenActive===false)return false;
  const now=performance.now();
  if(now<until||(kind==='danger'&&now-dangerAt<950))return false;
  try{
    const strength=gameLevel('haptics')/100;
    if(!(strength>0&&strength<=1))return false;
    const [ms,heavy,light]=profile;
    const pad=options.pad??(usingPad&&api.getGamepads?.()[preferredPad]);
    const motor=pad?.vibrationActuator;
    if(motor?.playEffect&&(!motor.effects||motor.effects.includes('dual-rumble'))){
      Promise.resolve(motor.playEffect('dual-rumble',{duration:ms,strongMagnitude:heavy*strength,weakMagnitude:light*strength})).catch(()=>{});
    }else if(!pad&&api.maxTouchPoints>0&&api.vibrate){
      if(!api.vibrate(Math.round(ms*strength)))return false;
    }else return false;
    if(kind==='danger')dangerAt=now;
    until=now+Math.max(48,ms);
    return true;
  }catch{return false;}
}
