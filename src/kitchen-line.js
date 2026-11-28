import { freshMeal, heatLevels, kitchens, kitchenTickets, sides } from './menu.js';

const stations = ['Scoop', 'Sides', 'Shito', 'Check'];
const emptyPlacements = new Map();
const sideChoices = kitchens.ama.sides.map(id => ({ id, label: sides[id].name, image: id }));
const scoopChoices = [
  { id: 'regular', label: 'One scoop', image: 'rice-1' },
  { id: 'large', label: 'Two scoops', image: 'rice-2' },
];
const shitoChoices = [
  { id: 'none', label: 'No shito' },
  { id: 'mild', label: 'Mild shito', image: 'shito-mild' },
  { id: 'hot', label: 'Hot shito', image: 'shito-hot' },
];
const optionsByStage = [scoopChoices, sideChoices, shitoChoices, []];

export function createKitchenLine(dialog, getTray, feedback) {
  let index = 0;
  let step, meal, portionSet, heatSet, checked, message;
  let stage, tray, status, controls, next, back, alternate;

  function reset(name = kitchenTickets[0].name) {
    index = Math.max(0, kitchenTickets.findIndex(ticket => ticket.name === name));
    step = 0;
    meal = freshMeal('ama');
    portionSet = heatSet = checked = false;
    message = '';
  }
  reset();

  function markup() {
    const ticket = kitchenTickets[index];
    return `<div class="line-layout">
      <aside class="line-recipe" aria-label="Meal ticket">
        <div class="line-recipe-header"><strong>${ticket.name}’s ticket</strong><span>${ticket.menuName}</span></div>
        <ul><li>${ticket.scoops === 2 ? 'Two scoops' : 'One scoop'} of waakye</li>
        ${ticket.sides.map(id => `<li>${sides[id].name}</li>`).join('')}
        <li>${ticket.heat === 'none' ? 'No shito' : heatLevels[ticket.heat] + ' shito'}</li></ul>
        <button type="button" class="ticket-link" data-line-next-ticket>Next ticket ↻</button>
      </aside>
      <section class="line-workbench" aria-label="Kitchen conveyor">
        <div class="line-stage" style="--line-step:${step}">
          <ol class="line-stations" aria-label="Stations">
            ${stations.map(name => `<li>${name}</li>`).join('')}
          </ol>
          <div class="line-belt"><div class="line-tray"></div></div>
        </div>
        <div class="line-controls" role="group"></div>
        <p class="line-status" role="status"></p>
      </section>
    </div>
    <footer class="ticket-actions line-actions">
      <button type="button" class="ticket-link" data-ticket="methods">Order modes</button>
      <button type="button" class="ticket-link" data-line-back>← Previous station</button>
      <button type="button" class="ticket-primary" data-line-next></button>
    </footer>`;
  }

  function mount() {
    stage = dialog.querySelector('.line-stage');
    controls = dialog.querySelector('.line-controls');
    status = dialog.querySelector('.line-status');
    next = dialog.querySelector('[data-line-next]');
    back = dialog.querySelector('[data-line-back]');
    alternate = dialog.querySelector('[data-line-next-ticket]');
    tray = getTray();
    tray.show(dialog.querySelector('.line-tray'));
    refreshStation();
    refreshPlate();
  }

  function refreshPlate(animate) {
    const ids = [...meal.sides];
    if (portionSet) {
      ids.unshift('rice-1');
      if (meal.portion === 'large') ids.splice(1, 0, 'rice-2');
    }
    if (meal.heat !== 'none') ids.push('shito-' + meal.heat);
    tray.set(ids, emptyPlacements, animate);
  }

  function refreshStation() {
    stage.style.setProperty('--line-step', step);
    for (const [i, label] of Array.from(stage.querySelectorAll('li')).entries()) {
      if (i === step) label.setAttribute('aria-current', 'step');
      else label.removeAttribute('aria-current');
      label.classList.toggle('visited', i < step);
    }
    controls.setAttribute('aria-label', stations[step]);
    controls.innerHTML = optionsByStage[step].map(({ id, label, image }) =>
      `<button type="button" class="line-option ticket-choice" data-line-option="${id}" aria-pressed="false">
        ${image ? `<img src="${tray.thumbnail(image)}" alt="" draggable="false">` : '<i aria-hidden="true">–</i>'}
        <span>${label}</span></button>`).join('');
    refreshButtons();
  }

  function refreshButtons() {
    for (const button of controls.querySelectorAll('[data-line-option]')) {
      const { lineOption: id } = button.dataset;
      const selected = step === 0 ? portionSet && meal.portion === id
        : step === 1 ? meal.sides.has(id) : heatSet && meal.heat === id;
      button.setAttribute('aria-pressed', String(selected));
    }
    status.textContent = message || [
      'Choose how much waakye to scoop.',
      'Pick the sides on your ticket. Tap again to remove a side.',
      'Choose the heat. Use No shito for a plain plate.',
      'Check the finished plate against the ticket.',
    ][step];
    status.dataset.result = checked ? 'match' : message ? 'mismatch' : '';
    back.disabled = step === 0;
    next.disabled = (step === 0 && !portionSet) || (step === 2 && !heatSet);
    next.textContent = checked ? 'Review order →' : step === 3 ? 'Check ticket' : 'Advance belt →';
  }

  function choose(id) {
    let animated;
    if (step === 0) {
      meal.portion = id;
      animated = id === 'large' ? 'rice-2' : 'rice-1';
      portionSet = true;
    } else if (step === 1) {
      if (meal.sides.has(id)) meal.sides.delete(id);
      else { meal.sides.add(id); animated = id; }
    } else {
      meal.heat = id;
      if (id !== 'none') animated = 'shito-' + id;
      heatSet = true;
    }
    refreshButtons();
    refreshPlate(animated);
    feedback();
  }

  function check() {
    const ticket = kitchenTickets[index];
    const fixes = [];
    if ((meal.portion === 'large' ? 2 : 1) !== ticket.scoops) fixes.push('Scoop');
    if (meal.sides.size !== ticket.sides.length || ticket.sides.some(id => !meal.sides.has(id))) fixes.push('Sides');
    if (meal.heat !== ticket.heat) fixes.push('Shito');
    checked = fixes.length === 0;
    message = checked ? 'Ticket matched. Your order is ready for review.' : 'Return to ' + fixes.join(' and ') + ' to match the ticket.';
    refreshButtons();
    if (checked) feedback();
  }

  function move(amount) {
    step += amount;
    checked = false;
    message = '';
    refreshStation();
    controls.querySelector('button')?.focus({ preventScroll: true });
    if (step === 3) next.focus({ preventScroll: true });
  }

  function handle(button) {
    if (button.hasAttribute('data-line-option')) choose(button.dataset.lineOption);
    else if (button === alternate) {
      reset(kitchenTickets[(index + 1) % kitchenTickets.length].name);
      return 'restart';
    } else if (button === back) move(-1);
    else if (button === next) {
      if (checked) return 'review';
      if (step === 3) check();
      else move(1);
    }
  }

  return { markup, mount, handle, reset, meal: () => meal };
}
