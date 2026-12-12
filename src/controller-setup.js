import { h } from './business/kit.js';
import './controller-setup.css';

const preference = 'tradecity.controller.preferred';
const variants = {
  dualsense: { label:'PS5 DualSense', confirm:'✕', back:'○', talk:'□', map:'△', face:['✕','○','□','△'], voice:'L1', sprint:'R2', menu:'Options' },
  standard: { label:'Xbox / standard', confirm:'A', back:'B', talk:'X', map:'Y', face:['A','B','X','Y'], voice:'LB', sprint:'RT', menu:'Menu' },
};
export function standardPads() {
  try { return Array.from(navigator.getGamepads?.() ?? []).filter(pad=>pad?.connected !== false && pad?.mapping==='standard'); }
  catch { return []; }
}
export function activePad() {
  const pads=standardPads();
  const wanted=localStorage.getItem(preference);
  return pads.find(pad=>deviceKey(pad)===wanted)??pads[0];
}
const deviceKey = pad => pad.id + '/' + pad.index;
const isDualSense=pad=>Boolean(pad && /dualsense|054c.*(?:0ce6|0df2)|wireless controller.*0ce6/i.test(pad.id));

export function controllerGlyph(action, pad) {
  return variants[isDualSense(pad)?'dualsense':'standard'][action];
}

export function controllerPanel() {
  let kind=isDualSense(activePad())?'dualsense':'standard';
  if (!activePad()) kind='dualsense';
  const choices=h('div.controller-choices',{'aria-label':'Controller guides'});
  const status=h('p.controller-status',{role:'status'},'Waiting for controller');
  const title=h('h3.controller-title','Pair your controller');
  const select=h('select',{'aria-label':'Use controller',hidden:true});
  select.addEventListener('change',()=>{const pad=standardPads().find(p=>String(p.index)===select.value);if(pad)localStorage.setItem(preference,deviceKey(pad));});
  const stages=h('ul.controller-lesson',{'aria-label':'Connection and input checks'});
  const labels=h('dl.controller-bindings');
  const directions=h('ol.controller-help');
  const nextInput=h('p.controller-next',{role:'status'});
  const testCaption=h('h3.controller-title','Check your inputs');
  const vibrations=h('button.player-secondary',{type:'button',disabled:true,hidden:true},'Test vibration');
  const layout=h('div.pad-shape',{'aria-hidden':'true'},h('i.pad-center'), h('i.pad-cross'),
    h('i.pad-stick.left'),h('i.pad-stick.right'),h('div.pad-symbols',
      h('i',{dataset:{index:3}},'△'),h('i',{dataset:{index:1}},'○'),h('i',{dataset:{index:0}},'✕'),h('i',{dataset:{index:2}},'□')));
  const pairing=h('section.controller-card',title,directions);
  const test=h('section.controller-card.controller-test',h('div.controller-test-heading',testCaption,status),select,layout,nextInput,stages,vibrations);
  const reference=h('details.controller-card.controller-reference',
    h('summary.controller-title','Street controls'),labels);
  reference.open=matchMedia('(min-width: 720px) and (pointer: fine)').matches;
  const panel=h('div.controller-setup',choices,h('div.controller-steps',pairing,test),reference);
  let step=0, device='', selection='', observed='';
  function draw() {
    const mapping=variants[kind];
    const oldFocus=choices.contains(document.activeElement);
    choices.replaceChildren(...Object.entries(variants).map(([id,v])=>h('button.player-secondary',{
      type:'button','aria-pressed':String(id===kind),title:v.label,onclick(){kind=id;draw();checks();}
    },v.label)));
    if(oldFocus) choices.querySelector('[aria-pressed="true"]')?.focus();
    for(const symbol of layout.querySelectorAll('[data-index]'))symbol.textContent=mapping.face[symbol.dataset.index];
    const steps=kind==='dualsense' ? [
      ['USB-C','Plug in with a USB-C data cable.'],
      ['Bluetooth','Hold Create + PS until the light flashes. Select DualSense in Bluetooth settings.'],
    ] : [
      ['USB','Plug the controller in with a data cable.'],
      ['Bluetooth','Put the controller in pairing mode and select it in your device’s Bluetooth settings.'],
    ];
    directions.replaceChildren(...steps.map(([label,text])=>h('li',h('strong',label),h('span',text))));
    labels.replaceChildren(...[
      ['Left stick','Move'],['Right stick','Look'],[mapping.confirm,'Interact or jump'],[mapping.back,'Sit, stand, or back'],
      [mapping.talk,'Talk to a character'],[mapping.map,'Map'],[mapping.voice,'Hold to talk, or tap to mute in Open mic'],
      [mapping.sprint,'Jog'],[mapping.menu,'Menu'],['D-pad ↑','Open phone'],['D-pad','Move between menu choices'],
      ['Sports','Left stick to aim or steer. Hold and release '+mapping.sprint+' to shoot or bowl.'],
      ['Racing',mapping.sprint+' gas · '+(kind==='dualsense'?'L2':'LT')+' brake · '+mapping.map+' camera (kart)'],
      ['Golf',mapping.talk+' ball · '+mapping.map+' course · Right stick zoom · Shoulders change club · Options leaves the round'],
      ['After Dark',mapping.confirm+' tag · '+mapping.back+' crouch · '+mapping.talk+' power · Options opens round menu'],
    ].flatMap(([control, effect])=>[h('dt',control),h('dd',effect)]));
  }
  function checks() {
    const mapping=variants[kind];
    const checksToShow=['Move left stick','Move right stick','Press '+mapping.confirm,'Hold '+mapping.voice];
    nextInput.textContent=device ? step===4 ? 'All four inputs registered.' : checksToShow[step] : 'Press '+mapping.confirm+' after pairing.';
    stages.hidden=!device;
    pairing.hidden=Boolean(device);
    stages.replaceChildren(...checksToShow.map((text,i)=>h('li', { className:i<step?'tested':i===step?'next':'' },
      h('span',{ 'aria-label':i<step?'Complete':i===step?'Next':'Pending' },i<step?'✓':i===step?'●':'○'),text)));
  }
  vibrations.onclick=async()=>{
    const motor=activePad()?.vibrationActuator;
    try {
      if (!motor?.playEffect) throw Error();
      await motor.playEffect('dual-rumble',{duration:250,strongMagnitude:.24,weakMagnitude:.40});
    } catch { status.textContent='This controller or browser does not expose vibration.'; }
  };
  function tick(){
    if(!panel.isConnected || !panel.closest('dialog')?.open)return;
    const pads=standardPads(), pad=activePad();
    const devices=pads.map(deviceKey).join('|');
    if(devices!==selection){
      selection=devices;select.hidden=pads.length<2;
      select.replaceChildren(...pads.map(item=>h('option',{value:item.index},isDualSense(item)?'DualSense '+(item.index+1):item.id)));
    }
    if(pad&&select.value!==String(pad.index))select.value=String(pad.index);
    const id=pad?deviceKey(pad):'';
    if(id!==device){
      device=id;step=0;
      if(pad){kind=isDualSense(pad)?'dualsense':'standard';draw();}
      checks();
    }
    const connected=pad ? step===4?'Ready':'Connected' : 'Waiting';
    status.dataset.connected=String(Boolean(pad));
    if(connected!==observed){observed=connected;status.textContent=connected;}
    const q=pad?.axes??[], buttons=pad?.buttons??[];
    const input=[Math.hypot(q[0]??0,q[1]??0)>.35,Math.hypot(q[2]??0,q[3]??0)>.35,buttons[0]?.pressed,buttons[4]?.pressed];
    if(step<4&&input[step]){step++;checks();if(step===4){observed='Ready';status.textContent=observed;}}
    for(const [i,stick] of [...layout.querySelectorAll('.pad-stick')].entries()){
      stick.style.setProperty('--x',(q[i*2]??0)*5+'px');stick.style.setProperty('--y',(q[i*2+1]??0)*5+'px');
    }
    for(const button of layout.querySelectorAll('[data-index]'))button.classList.toggle('pressed',Boolean(buttons[button.dataset.index]?.pressed));
    const motor=pad?.vibrationActuator;
    vibrations.hidden=!(motor?.playEffect&&(!motor.effects||motor.effects.includes('dual-rumble')));
    vibrations.disabled=vibrations.hidden;
    requestAnimationFrame(tick);
  }
  draw();checks();requestAnimationFrame(tick);
  return panel;
}

export function controllerMenuInput(panel, buttons, previous, back) {
  if(buttons[1]&&!previous[1]){back();return;}
  const controls=[...panel.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), summary')]
    .filter(control=>control.getClientRects().length);
  const focused=controls.indexOf(document.activeElement);
  const range=controls[focused];
  const left=buttons[14]&&!previous[14],right=buttons[15]&&!previous[15];
  if(range?.matches('input[type="range"][data-pad-step]')&&(left||right)){
    const delta=Number(range.dataset.padStep)*(right?1:-1);
    range.value=String(Math.max(Number(range.min),Math.min(Number(range.max),Number(range.value)+delta)));
    range.dispatchEvent(new Event('input',{bubbles:true}));
    return;
  }
  const next=buttons[12]&&!previous[12]||buttons[14]&&!previous[14] ? -1 :
    buttons[13]&&!previous[13]||buttons[15]&&!previous[15] ? 1 : 0;
  if(next&&controls.length){
    const index=focused<0?(next>0?0:controls.length-1):(focused+next+controls.length)%controls.length;
    controls[index].focus();
  }
  const lesson=panel.querySelector('.controller-setup');
  const checking=lesson && lesson.querySelectorAll('.tested').length<4;
  if(buttons[0]&&!previous[0]&&focused>=0&&!checking)controls[focused].click();
}

export function watchControllerMenu(dialog, back) {
  let previous=[], stopped=false;
  const step=()=>{
    if(stopped||!dialog.open)return;
    const buttons=activePad()?.buttons.map(button=>button.pressed)??[];
    controllerMenuInput(dialog,buttons,previous,back);
    previous=buttons;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return ()=>{stopped=true;};
}
