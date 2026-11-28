import './order-lab.css';
import { createKitchenLine } from './kitchen-line.js';
import { createPlateView } from './plate-view.js';
import { createPlating } from './plating.js';
import { progress } from './progress.js';
import { freshMeal, heatLevels, kitchens, kitchenTickets, mealForTicket, mealLines, money, sides, subtotal } from './menu.js';

const kitchen = kitchens.ama;
const methods = [
  { id: 'menu', title: 'Menu Picks', description: 'Choose a house combo with the sides and shito already set.', icon: 'menu' },
  { id: 'plate', title: 'Build a Plate', description: 'Scoop your own portion and arrange each side by hand.', icon: 'plate' },
  { id: 'line', title: 'Kitchen Line', description: 'Move a tray through the stations and match a meal ticket.', icon: 'line' },
];

// You're standing at Aunty Ama's counter, so the order is served there: no rider, no delivery fee.
const counterSteps = [
  { title: 'Order taken', detail: 'Aunty Ama has your ticket.' },
  { title: 'Dishing up', detail: 'Rice, stew and your sides are going onto the plate.' },
  { title: 'Ready at the counter', detail: 'Here’s your waakye. Eat inside or take it away.' },
];

export function createVisitOrder(dialog, onClose, feedback) {
  let platedMeal = freshMeal('ama');
  let recipe = null;
  let reviewedMeal;
  let previousMode = 'methods';
  let view = 'methods';
  let delivery = -1;
  let order = 0;
  let tray;

  function getTray() {
    if (!tray) {
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      tray = createPlateView(canvas);
    }
    return tray;
  }

  const plating = createPlating(dialog, () => platedMeal, getTray, feedback);
  const line = createKitchenLine(dialog, getTray, feedback);

  function methodMenu() {
    return `<div class="order-methods">
      ${methods.map(({ id, title, description, icon }) => `
        <button type="button" class="order-method" data-ticket="mode" data-value="${id}">
          <i class="method-icon method-${icon}" aria-hidden="true"></i>
          <strong>${title}</strong><span>${description}</span><b aria-hidden="true">↗</b>
        </button>`).join('')}
    </div>`;
  }

  function quickMenu() {
    return `<div class="order-combos" role="group" aria-label="Waakye combinations">
      ${kitchenTickets.map((item, i) => `<button type="button" class="order-combo" data-ticket="pick-recipe" data-value="${i}" aria-pressed="${recipe === item}">
        <span><strong>${item.menuName}</strong><small>${item.scoops === 2 ? 'Large' : 'Regular'} waakye · ${item.sides.map(id => sides[id].name).join(', ')} · ${item.heat === 'none' ? 'No shito' : heatLevels[item.heat] + ' shito'}</small></span>
        <b>${money(subtotal(mealForTicket(item)))}</b>
      </button>`).join('')}
    </div><footer class="ticket-actions">
      <button type="button" class="ticket-link" data-ticket="methods">Order modes</button>
      <button type="button" class="ticket-primary" data-ticket="review" ${recipe ? '' : 'disabled'}>Review order →</button>
    </footer>`;
  }

  function orderLines() {
    return `<dl class="ticket-lines">
      ${mealLines(reviewedMeal).map(({ label, amount }) => `<div><dt>${label}</dt><dd>${money(amount)}</dd></div>`).join('')}
      <div><dt>${reviewedMeal.heat === 'none' ? 'No shito' : heatLevels[reviewedMeal.heat] + ' shito'}</dt><dd>Included</dd></div>
      <div class="ticket-total"><dt>Total</dt><dd>${money(subtotal(reviewedMeal))}</dd></div>
    </dl>`;
  }

  function reviewMenu() {
    return `${orderLines()}
      <div class="ticket-delivery-quote">
        <div><strong>Served at</strong><span>The counter · eat in or take away</span></div>
        <div><strong>Ready in</strong><span>About 5 min</span></div>
      </div>
      <p class="ticket-description">Wallet ${money(progress.wallet)} · play money, nothing is charged.</p>
      <footer class="ticket-actions">
        <button type="button" class="ticket-link" data-ticket="edit">Edit meal</button>
        ${progress.canAfford(subtotal(reviewedMeal))
          ? `<button type="button" class="ticket-primary" data-ticket="confirm">Pay ${money(subtotal(reviewedMeal))}</button>`
          : '<button type="button" class="ticket-primary" disabled>Not enough cedis</button>'}
      </footer>`;
  }

  function trackingMenu() {
    const complete = delivery === counterSteps.length - 1;
    return `<p class="ticket-description">${counterSteps[delivery].detail}</p>
      <ol class="ticket-progress" aria-label="Order progress">
        ${counterSteps.map(({ title }, i) => `<li ${i === delivery ? 'aria-current="step"' : ''} class="${i <= delivery ? 'reached' : ''}"><span aria-hidden="true">${i <= delivery ? '✓' : ''}</span>${title}</li>`).join('')}
      </ol>
      ${orderLines()}
      ${complete ? `<footer class="ticket-actions"><button type="button" class="ticket-link" data-ticket="reset">Start another order</button>
        <button type="button" class="ticket-primary" data-ticket="close">Back to restaurant</button></footer>` : ''}`;
  }

  const views = {
    methods: { title: 'How would you like to order?', markup: methodMenu },
    menu: { title: 'Menu Picks', markup: quickMenu },
    plate: { title: 'Build your waakye', markup: plating.markup, mount: plating.mount },
    line: { title: 'Kitchen Line', markup: line.markup, mount: line.mount },
    review: { title: 'Review your order', markup: reviewMenu },
    tracking: { markup: trackingMenu },
  };

  function render(focus = false) {
    const { title, markup, mount } = views[view];
    const detail = view === 'tracking' ? 'Ticket ' + String(order).padStart(3, '0') : kitchen.name;
    dialog.classList.toggle('plating', view === 'plate');
    dialog.classList.toggle('order-lab', view === 'line' || view === 'methods');
    tray?.hide();
    dialog.innerHTML = `<div class="ticket-bar">
      <span>${detail}</span>
      <button type="button" class="ticket-close" data-ticket="close" aria-label="Close order menu">×</button>
    </div>
    <h1 id="ticket-title" tabindex="-1" ${view === 'tracking' ? 'aria-live="polite"' : ''}>${title ?? counterSteps[delivery].title}</h1>
    ${markup()}`;
    if (dialog.open) {
      mount?.();
      if (focus) {
        dialog.scrollTop = 0;
        dialog.querySelector('#ticket-title').focus({ preventScroll: true });
      }
    }
  }

  function advanceDelivery() {
    delivery++;
    render();
    if (delivery < counterSteps.length - 1) window.setTimeout(advanceDelivery, 1600);
    else feedback();
  }

  function review(meal) {
    reviewedMeal = { ...meal, sides: new Set(meal.sides) };
    previousMode = view;
    view = 'review';
    render(true);
  }

  function reset() {
    platedMeal = freshMeal('ama');
    recipe = null;
    line.reset();
    plating.reset();
    view = 'methods';
    render(true);
  }

  const actions = {
    close: () => dialog.close(),
    methods: () => { view = 'methods'; render(true); },
    mode: id => { if (methods.some(method => method.id === id)) { view = id; render(true); } },
    'pick-recipe': id => {
      recipe = kitchenTickets[id];
      for (const button of dialog.querySelectorAll('.order-combo')) {
        button.setAttribute('aria-pressed', String(button.dataset.value === id));
      }
      dialog.querySelector('[data-ticket="review"]').disabled = !recipe;
    },
    review: () => {
      if (view === 'menu' && recipe) review(mealForTicket(recipe));
      if (view === 'plate' && plating.ready()) review(platedMeal);
    },
    edit: () => { view = previousMode; render(true); },
    reset,
    confirm: () => {
      if (view !== 'review') return;
      if (!progress.purchase('ama', subtotal(reviewedMeal), [{ name: kitchen.dish, qty: 1 }, ...[...reviewedMeal.sides].map(id => ({ name: sides[id].name, qty: 1 }))])) return;
      order++;
      delivery = -1;
      view = 'tracking';
      advanceDelivery();
      dialog.querySelector('#ticket-title').focus();
    },
  };

  dialog.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const action = actions[button.dataset.ticket];
    if (action) {
      action(button.dataset.value);
    } else if (view === 'line') {
      const result = line.handle(button);
      if (result === 'review') review(line.meal());
      if (result === 'restart') render(true);
    }
  });
  dialog.addEventListener('close', () => { tray?.hide(); onClose(); });

  return {
    canTakeTicket: () => view !== 'tracking' || delivery === counterSteps.length - 1,
    takeTicket(name) {
      if (view === 'tracking' && delivery < counterSteps.length - 1) return false;
      line.reset(name);
      view = 'line';
      return true;
    },
    open() {
      if (dialog.open) return;
      dialog.showModal();
      render(true);
    },
  };
}
