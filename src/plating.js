import { heatLevels, kitchens, kitchenTickets as tickets, money, sides, subtotal } from './menu.js';

const kitchen = kitchens.ama;
const ingredients = [
  { id: 'rice', name: 'Waakye', detail: 'Scoop', preview: 'rice-1' },
  ...kitchen.sides.map(id => ({ id, name: sides[id].name, detail: '+' + money(sides[id].price), preview: id })),
  { id: 'shito', name: 'Shito', detail: 'Ladle', preview: 'shito-hot' },
];
export function createPlating(dialog, getMeal, getTray, feedback) {
  let plate, selected, scoops, challenge, ticketIndex = -1, message, drag;
  let served = 0;
  const placements = new Map();
  const history = [];

  function reset() {
    selected = 'rice';
    scoops = 0;
    challenge = false;
    message = 'Set your first scoop on the plate.';
    history.length = 0;
    placements.clear();
    ticketIndex = (ticketIndex + 1) % tickets.length;
  }
  reset();

  function markup() {
    return `<div class="plating-layout">
      <div class="worktop"><button class="plate-target" type="button" data-plate-target aria-label="Place selected ingredient on plate"></button>
      <div class="plating-status" role="status"></div></div>
      <div class="mise"><div class="mise-heading"><strong>Serving pans</strong><button type="button" class="challenge-switch" data-challenge></button></div>
      <div class="customer-ticket" hidden></div>
      <div class="food-pans">${ingredients.map(({id,name,detail}) => `<button type="button" class="food-pan" data-food="${id}">
      <img alt="" draggable="false"><span>${name}<small>${detail}</small></span></button>`).join('')}</div>
      <p class="plating-help">Drag from a pan, or choose an ingredient and tap the plate.</p>
      </div></div>
      <footer class="ticket-actions plating-actions"><div class="plating-utility"><button type="button" class="ticket-link" data-ticket="methods">Order modes</button>
      <button type="button" class="ticket-link" data-undo>Undo</button></div>
      <span>Meal subtotal<strong id="ticket-subtotal"></strong></span>
      <button type="button" class="ticket-primary" data-ticket="review">Review order →</button></footer>`;
  }

  function mount() {
    plate = getTray();
    plate.show(dialog.querySelector('[data-plate-target]'));
    for (const item of ingredients) {
      const field=dialog.querySelector(`[data-food="${item.id}"] img`);
      field.src=plate.thumbnail(item.preview,field);
    }
    refresh();
  }
  function refresh(animated) {
    const meal = getMeal();
    const ids = [...Array.from({length:scoops},(_,i)=>'rice-'+(i+1)), ...meal.sides];
    if (meal.heat !== 'none') ids.push('shito-'+meal.heat);
    plate.set(ids,placements,animated);
    for (const pan of dialog.querySelectorAll('[data-food]')) {
      pan.setAttribute('aria-pressed',String(pan.dataset.food === selected));
      pan.classList.toggle('served', pan.dataset.food === 'rice' ? scoops > 0 : pan.dataset.food === 'shito' ? meal.heat !== 'none' : meal.sides.has(pan.dataset.food));
    }
    dialog.querySelector('.plating-status').textContent = message;
    dialog.querySelector('[data-undo]').disabled = !history.length;
    dialog.querySelector('[data-ticket="review"]').disabled = scoops === 0;
    dialog.querySelector('#ticket-subtotal').textContent = money((scoops ? subtotal(meal) : 0));
    const toggle = dialog.querySelector('[data-challenge]');
    toggle.textContent = challenge ? 'Free plating' : 'Try a ticket';
    const note = dialog.querySelector('.customer-ticket');
    note.hidden = !challenge;
    if (challenge) {
      const ticket = tickets[ticketIndex];
      const checks = [[ticket.scoops+' scoop'+(ticket.scoops>1?'s':''),scoops===ticket.scoops],
        ...ticket.sides.map(id=>[sides[id].name,meal.sides.has(id)]),
        [ticket.heat === 'none' ? 'No shito' : heatLevels[ticket.heat]+' shito',meal.heat===ticket.heat]];
      const match = checks.every(([,ok])=>ok) && meal.sides.size === ticket.sides.length;
      note.innerHTML = `<strong>${ticket.name}’s order ${served ? '· '+served+' served' : ''}</strong><span>${checks.map(([label,ok])=>`<i class="${ok?'done':''}">${ok?'✓ ':''}${label}</i>`).join(' · ')}</span>${match ? `<button type="button" data-hand-over>Hand plate to ${ticket.name} →</button>` : ''}`;
    }
  }
  function choose(id) {
    selected = id;
    message = id === 'rice' ? 'Place a scoop. Two scoops make a large.' : id === 'shito' ? 'One ladle for mild, two for hot.' : 'Place '+sides[id].name.toLowerCase()+' on the plate.';
    refresh();
  }
  function serve(point) {
    const meal = getMeal();
    if (!scoops && selected !== 'rice') { message = 'Start with a scoop of waakye.'; refresh(); return; }
    const prev = { scoops, heat:meal.heat, sides:new Set(meal.sides), points:new Map(placements) };
    let id = selected;
    if (selected === 'rice') {
      if (scoops === 2) { message = 'Large portion served. Choose a side.'; refresh(); return; }
      scoops++;
      id = 'rice-'+scoops;
      meal.portion = scoops === 2 ? 'large' : 'regular';
      message = scoops === 1 ? 'Regular waakye served. Add a side or a second scoop.' : 'Large waakye served.';
    } else if (selected === 'shito') {
      if (meal.heat === 'hot') { message = 'Two ladles served. Undo to change the heat.'; refresh(); return; }
      meal.heat = meal.heat === 'none' ? 'mild' : 'hot';
      id = 'shito-'+meal.heat;
      message = heatLevels[meal.heat]+' shito added.';
    } else {
      const existed = meal.sides.has(id);
      meal.sides.add(id);
      message = sides[id].name + (existed ? ' repositioned.' : ' served.');
    }
    if (point) placements.set(id,point);
    history.push(prev);
    feedback();
    refresh(id);
  }

  dialog.addEventListener('pointerdown', e => {
    const pan = e.target.closest('[data-food]');
    if (!pan || e.button !== 0) return;
    drag = { id:e.pointerId, pan, x:e.clientX, y:e.clientY, moving:false };
    pan.setPointerCapture(e.pointerId);
  });
  dialog.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moving && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8) {
      drag.moving = true;
      choose(drag.pan.dataset.food);
      drag.ghost = drag.pan.querySelector('img').cloneNode();
      drag.ghost.className = 'serving-ghost';
      dialog.append(drag.ghost);
    }
    if (drag.ghost) {
      drag.ghost.style.left = e.clientX+'px';
      drag.ghost.style.top = e.clientY+'px';
    }
  });
  let suppressClick = false;
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.moving) {
      suppressClick = true;
      setTimeout(()=>{suppressClick=false;},0);
      const point = plate.positionAt(e.clientX,e.clientY);
      if (e.type === 'pointerup' && point) serve(point);
      drag.ghost?.remove();
    }
    drag = null;
  }
  dialog.addEventListener('pointerup',endDrag);
  dialog.addEventListener('pointercancel',endDrag);
  dialog.addEventListener('click',e => {
    if (suppressClick) return;
    const pan = e.target.closest('[data-food]');
    if (pan) return choose(pan.dataset.food);
    if (e.target.closest('[data-plate-target]')) {
      const point = e.detail ? plate.positionAt(e.clientX,e.clientY) : null;
      if (point || !e.detail) serve(point);
    }
    if (e.target.closest('[data-challenge]')) { challenge = !challenge; refresh(); }
    if (e.target.closest('[data-hand-over]')) {
      const previous = tickets[ticketIndex].name;
      served++;
      reset();
      const meal = getMeal();
      Object.assign(meal, { portion:'regular', sides:new Set(), heat:'none' });
      challenge = true;
      message = previous+' picked up the plate. '+tickets[ticketIndex].name+' is next.';
      feedback();
      refresh();
    }
    if (e.target.closest('[data-undo]') && history.length) {
      const prev = history.pop();
      scoops = prev.scoops;
      Object.assign(getMeal(),{heat:prev.heat,sides:prev.sides,portion:scoops===2?'large':'regular'});
      placements.clear();
      for (const [key,point] of prev.points) placements.set(key,point);
      message = 'Last serving undone.';
      refresh();
    }
  });
  return { markup, mount, reset, ready:()=>scoops>0 };
}
