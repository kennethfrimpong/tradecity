import { h } from './business/kit.js';
import './controller-setup.css';
import {family,mappedPad,layout as bindings,symbols} from './controller-bindings.js';
import {dismissGuide,guideOpen,openGuide,padFeedback} from './controller-guide.js';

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
  if(pads.length<=1)return mappedPad(pads[0]);
  let wanted;
  try{wanted=localStorage.getItem(preference);}catch{}
  return mappedPad(pads.find(pad=>deviceKey(pad)===wanted)??pads[0]);
}
const deviceKey = pad => pad.id + '/' + pad.index;
const isDualSense=pad=>family(pad)==='dualsense';

export function controllerGlyph(action, pad) {
  const kind=family(pad),index={confirm:0,back:1,talk:2,map:3,voice:4,sprint:7,menu:9}[action];
  return index==null?variants[kind][action]:symbols[kind][bindings(kind)[index]];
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
  const edit=h('button.player-secondary',{type:'button',onclick:()=>openGuide(activePad())},'Edit controls');
  const test=h('section.controller-card.controller-test',edit,h('div.controller-test-heading',testCaption,status),select,layout,nextInput,stages,vibrations);
  const reference=h('details.controller-card.controller-reference',
    h('summary.controller-title','Street controls'),labels);
  reference.open=matchMedia('(min-width: 720px) and (pointer: fine)').matches;
  const panel=h('div.controller-setup',choices,h('div.controller-steps',pairing,test),reference);
  let step=0, device='', selection='', observed='',currentMap;
  function keySet(){
    const key=i=>symbols[kind][bindings(kind)[i]];
    return {...variants[kind],confirm:key(0),back:key(1),talk:key(2),map:key(3),voice:key(4),assist:key(5),brake:key(6),sprint:key(7),menu:key(9),camera:key(11),phone:key(12)};
  }
  function draw() {
    const mapping=keySet();
    currentMap=bindings(kind);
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
      ['Left stick','Move'],['Right stick','Look'],[mapping.camera,'Cycle walking camera'],[mapping.confirm,'Interact or jump'],[mapping.back,'Sit, stand, or back'],
      [mapping.talk,'Talk to a character'],[mapping.map,'Map'],[mapping.voice,'Hold to talk, or tap to mute in Open mic'],
      [mapping.sprint,'Jog'],[mapping.menu,'Menu'],[mapping.phone,'Open phone'],['D-pad','Move between menu choices'],
      ['Sports','Left stick to aim or steer. Hold and release '+mapping.sprint+' to shoot or bowl.'],
      ['Racing',mapping.sprint+' gas · '+mapping.brake+' brake · '+mapping.map+' camera (kart)'],
      ['Golf',mapping.talk+' ball · '+mapping.map+' course · Right stick zoom · Shoulders change club · '+mapping.menu+' leaves the round'],
      ['City Hunter',mapping.confirm+' tag · '+mapping.back+' crouch · '+mapping.talk+' power · '+mapping.map+' climb · '+mapping.assist+' rally · '+mapping.brake+' size · '+mapping.menu+' round menu'],
    ].flatMap(([control, effect])=>[h('dt',control),h('dd',effect)]));
  }
  function checks() {
    const mapping=keySet();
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
    edit.hidden=!pad;
    if(bindings(kind)!==currentMap){draw();checks();}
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
    for(const button of layout.querySelectorAll('[data-index]'))button.classList.toggle('pressed',Boolean(pad?.raw.buttons[button.dataset.index]?.pressed));
    const motor=pad?.vibrationActuator;
    vibrations.hidden=!(motor?.playEffect&&(!motor.effects||motor.effects.includes('dual-rumble')));
    vibrations.disabled=vibrations.hidden;
    requestAnimationFrame(tick);
  }
  draw();checks();requestAnimationFrame(tick);
  return panel;
}

export function controllerMenuInput(panel, buttons, previous, back) {
  if(guideOpen())return;
  padFeedback(buttons,previous);
  if(buttons[1]&&!previous[1]){back();return;}
  if(![0,12,13,14,15].some(i=>buttons[i]&&!previous[i]))return;
  const controls=[...panel.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), summary')]
    .filter(isPadTarget);
  const focused=controls.indexOf(document.activeElement);
  const range=controls[focused];
  const left=buttons[14]&&!previous[14],right=buttons[15]&&!previous[15];
  if(range?.matches('select')&&(left||right)){
    const options=Array.from(range.options).filter(o=>!o.matches(':disabled')&&!o.hidden);
    const i=options.indexOf(range.selectedOptions[0])+(right?1:-1);
    if(options[i]){
      options[i].selected=true;
      range.dispatchEvent(new Event('input',{bubbles:true}));
      range.dispatchEvent(new Event('change',{bubbles:true}));
    }
    return;
  }
  if(range?.matches('input[type="range"][data-pad-step]')&&(left||right)){
    const delta=Number(range.dataset.padStep)*(right?1:-1);
    range.value=String(Math.max(Number(range.min),Math.min(Number(range.max),Number(range.value)+delta)));
    range.dispatchEvent(new Event('input',{bubbles:true}));
    return;
  }
  const next=buttons[12]&&!previous[12]||buttons[14]&&!previous[14] ? -1 :
    buttons[13]&&!previous[13]||buttons[15]&&!previous[15] ? 1 : 0;
  if(next&&controls.length){
    if(focused>=0&&moveFocus(panel,Number(right)-Number(left),left||right?0:next,controls))return;
    const index=focused<0?(next>0?0:controls.length-1):(focused+next+controls.length)%controls.length;
    controls[index].focus();
  }

  if(buttons[0]&&!previous[0]){
    if(focused<0)controls[0]?.focus();
    else controls[focused].click();
  }
}

export function watchControllerMenu(dialog, back) {
  let previous=[], stopped=false, device='';
  const step=()=>{
    if(stopped||!dialog.open)return;
    if(document.hidden||!document.hasFocus()){device='';requestAnimationFrame(step);return;}
    const pad=activePad();controllerChange(pad);
    const buttons=pad?.buttons.map(button=>button.pressed)??[];
    const [x=0,y=0]=pad?.axes??[];
    buttons[12]||=y<-.62;buttons[13]||=y>.62;buttons[14]||=x<-.62;buttons[15]||=x>.62;
    const current=pad?deviceKey(pad):'';
    if(device!==current){device=current;previous=buttons;}
    if(pad&&buttons[8]&&!previous[8]&&!guideOpen())openGuide(pad);
    controllerMenuInput(dialog,buttons,previous,back);
    previous=buttons;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return ()=>{stopped=true;};
}

let lastDevice='',notice,fade;
export function controllerChange(pad){
  const next=pad?deviceKey(pad):'';
  if(next===lastDevice)return;
  lastDevice=next;
  document.documentElement.toggleAttribute('data-pad-present',!!pad);
  if(!pad){dismissGuide();document.documentElement.removeAttribute('data-gamepad-nav');}
  // A navigation from the lobby into town keeps the same device attached.
  let show=!!pad;
  try{
    if(sessionStorage.getItem('tc.guide')===next)show=false;
    sessionStorage.setItem('tc.guide',next);
  }catch{}
  if(show)openGuide(pad);
  notice??=h('div.controller-notice',{role:'status','aria-live':'polite'});
  if(!notice.isConnected)document.body.append(notice);
  notice.hidden=false;
  notice.textContent=pad?(isDualSense(pad)?'DualSense connected':'Controller connected'):'Controller disconnected';
  clearTimeout(fade);fade=setTimeout(()=>{notice.hidden=true;},2400);
}

// On mobile the folded audio panel can report full-size rectangles while
// closed. These controls cannot receive focus and would swallow D-pad input.
function isPadTarget(item){
  if(item.closest('[hidden],[inert],[aria-hidden="true"]'))return false;
  const details=item.closest('details:not([open])');
  if(details&&details.querySelector('summary')!==item)return false;
  if(item.checkVisibility)return item.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
  return item.getClientRects().length&&getComputedStyle(item).visibility==='visible';
}

// A directional press should reach the next visible card, skipping inert
// carousel slides. No layout reads until a navigation button is pressed.
function moveFocus(root,dx,dy,controls){
  const active=document.activeElement;
  const first=root.querySelector('.home-primary');
  if(!root.contains(active)){first?.focus();return;}
  const from=active.getBoundingClientRect();
  let best=Infinity,next;
  for(const item of controls??root.querySelectorAll('button:not(:disabled),a[href],summary')){
    if(item===active||(!controls&&!isPadTarget(item)))continue;
    const box=item.getBoundingClientRect();
    if(!box.width||!box.height)continue;
    const x=box.left-from.left+(box.width-from.width)/2;
    const y=box.top-from.top+(box.height-from.height)/2;
    const along=x*dx+y*dy,across=Math.abs(x*dy-y*dx);
    const overlap=dy ? box.top<from.bottom-5&&box.bottom>from.top+5 : box.left<from.right-5&&box.right>from.left+5;
    if(overlap&&!item.closest('.discover-controls'))continue;
    if(along<6||along<across*.12)continue;
    const gap=across-(dy?box.width+from.width:box.height+from.height)/2;
    const score=along+across*.43+Math.max(0,gap)*4;
    if(score<best){best=score;next=item;}
  }
  next?.focus();
  return Boolean(next);
}

export function watchLobbyPad(root){
  if(!root||!navigator.getGamepads)return;
  let previous=[],device='',timer;
  function poll(){
    if(!root.isConnected)return;
    const pad=!document.hidden&&activePad();
    if(!document.hidden)controllerChange(pad);
    timer=setTimeout(poll,pad?32:450);
    if(!pad){previous=[];device='';return;}
    const buttons=pad.buttons.map(button=>button.pressed);
    const [x=0,y=0]=pad.axes;
    buttons[12]||=y<-.62;buttons[13]||=y>.62;buttons[14]||=x<-.62;buttons[15]||=x>.62;
    const key=deviceKey(pad),edge=i=>buttons[i]&&!previous[i];
    if(guideOpen()){device=key;previous=buttons;return;}
    if(device===key&&edge(8))openGuide(pad);
    if(device===key&&[0,1,12,13,14,15].some(edge)){
      if(!document.querySelector('dialog[open]'))padFeedback(buttons,previous);
      const dialog=document.querySelector('dialog[open]');
      if(dialog)controllerMenuInput(dialog,buttons,previous,()=>dialog.requestClose?dialog.requestClose():dialog.close());
      else if(edge(0)){
        if(root.contains(document.activeElement))document.activeElement.click();
        else root.querySelector('.home-primary')?.focus();
      }else if(edge(1))root.querySelector('.home-primary')?.focus();
      else moveFocus(root,Number(edge(15))-Number(edge(14)),Number(edge(13))-Number(edge(12)));
    }
    device=key;previous=buttons;
  }
  const wake=()=>{clearTimeout(timer);poll();};
  for(const type of ['gamepadconnected','gamepaddisconnected','visibilitychange'])window.addEventListener(type,wake);
  poll();
  return ()=>{
    clearTimeout(timer);
    for(const type of ['gamepadconnected','gamepaddisconnected','visibilitychange'])window.removeEventListener(type,wake);
  };
}
