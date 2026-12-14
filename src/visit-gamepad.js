import { activePad, controllerChange, controllerGlyph, controllerMenuInput } from './controller-setup.js';
import {guideOpen,openGuide} from './controller-guide.js';
import {axis} from './controller-bindings.js';

export function createVisitGamepad(actions) {
  let active, previous = [], guided=false, rescan=false;
  const state = { x: 0, z: 0, lookX: 0, lookY: 0, sprint: false };
  function release(){
    if(active){rescan=true;actions.voice(false);actions.disconnect?.();}
    active=null;previous=[];guided=false;
    Object.assign(state,{x:0,z:0,lookX:0,lookY:0,sprint:false});
  }
  function tick() {
    if(document.hidden||!document.hasFocus()){release();return;}
    const pad = activePad();
    if(rescan||pad?.index!==active?.index||pad?.id!==active?.id){
      release();
      rescan=false;
      controllerChange(pad);
      if(pad)previous=pad.buttons.map(button=>button.pressed);
    }
    if(!pad)return;
    active = pad;
    const buttons = pad.buttons.map(button => button.pressed);
    if(buttons[8]&&!previous[8]&&!guideOpen())openGuide(pad);
    if(guideOpen()){
      if(!guided){actions.voice(false);actions.disconnect?.();}
      guided=true;previous=buttons;
      Object.assign(state,{x:0,z:0,lookX:0,lookY:0,sprint:false});
      return;
    }
    if(guided){
      // On slow devices the first frame back may arrive after the grace period.
      previous=buttons;
      guided=buttons.some(Boolean);
      return;
    }
    const coach=document.querySelector('.coach[open]');
    if(coach){
      controllerMenuInput(coach,buttons,previous,()=>coach.close());
      previous=buttons;actions.voice(false);
      Object.assign(state,{x:0,z:0,lookX:0,lookY:0,sprint:false});
      return;
    }
    if (actions.takeover?.(pad, buttons, previous)) {
      if(actions.dining?.())actions.voice(Boolean(buttons[4]));
      else if(previous[4])actions.voice(false);
      previous = buttons;
      Object.assign(state, { x: 0, z: 0, lookX: 0, lookY: 0, sprint: false });
      return;
    }
    const panel = actions.panel?.();
    if (panel) {
      const [x=0,y=0]=pad.axes;
      buttons[12]||=y<-.62;buttons[13]||=y>.62;buttons[14]||=x<-.62;buttons[15]||=x>.62;
      controllerMenuInput(panel,buttons,previous,actions.back);
      if(actions.tableVoice?.())actions.voice(Boolean(buttons[4]));
      else actions.voice(false);
      previous=buttons;
      Object.assign(state,{x:0,z:0,lookX:0,lookY:0,sprint:false});
      return;
    }
    for (const [index, action] of [[0, actions.interact], [1, actions.back], [2, actions.talk], [3, actions.map], [9, actions.menu], [11, actions.camera], [12, actions.phone]]) {
      if (buttons[index] && !previous[index]) action();
    }
    if (Boolean(buttons[4]) !== Boolean(previous[4])) actions.voice(Boolean(buttons[4]));
    previous = buttons;
    Object.assign(state, { x: axis(pad.axes[0]), z: axis(pad.axes[1]), lookX: axis(pad.axes[2]), lookY: axis(pad.axes[3]), sprint: pad.buttons[7]?.value > .45 });
  }
  function bump() {
    const motor = active?.vibrationActuator;
    if (motor?.playEffect && (!motor.effects || motor.effects.includes('dual-rumble'))) {
      try{Promise.resolve(motor.playEffect('dual-rumble', { duration: 55, strongMagnitude: .12, weakMagnitude: .23 })).catch(()=>{});}catch{}
    }
  }
  return { state, tick, release, bump, glyph:action=>active?controllerGlyph(action,active):null };
}
