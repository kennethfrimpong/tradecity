import { merchantPrice } from '../commerce/src/lib/merchant-money.ts';
import { waakyeWura } from './accra-brand-catalog.js';
export const prototypes = {
  street: {
    name: 'Street Walk',
    description: 'Wander past painted storefronts and step inside a kitchen that catches your eye.',
    action: 'Walk the street',
  },
  plate: {
    name: 'Build a Plate',
    description: 'Pull up to the waakye counter. Pick your sides and watch your plate come together.',
    action: 'Build my plate',
  },
  passport: {
    name: 'Food Passport',
    description: 'Find kitchens on the neighborhood map and collect a stamp with each delivery.',
    action: 'Open the map',
  },
};

export const sides = {
  egg: { name: 'Boiled egg', price: 5, tile: 0 },
  spaghetti: { name: 'Spaghetti', price: 5, tile: 1 },
  gari: { name: 'Gari', price: 4, tile: 2 },
  wele: { name: 'Wele', price: 8, tile: 3 },
  plantain: { name: 'Fried plantain', price: 7, tile: 4 },
};

export const kitchens = {
  ama: {
    name: waakyeWura.name,
    initial: 'W',
    dish: 'Waakye',
    description: 'Rice and black-eyed peas, with the sides and shito you choose.',
    price: 32,
    largeExtra: 10,
    fee: 10,
    eta: '25–35 min',
    sides: ['egg', 'spaghetti', 'gari', 'wele', 'plantain'],
    streetX: 27,
    mapX: 25,
    mapY: 42,
  },
  kojo: {
    name: 'Kojo’s Grill',
    initial: 'K',
    dish: 'Grilled tilapia & banku',
    description: 'Charcoal-grilled tilapia with soft banku and shito on the side.',
    price: 52,
    largeExtra: 15,
    fee: 12,
    eta: '30–45 min',
    sides: ['plantain', 'egg'],
    streetX: 79,
    mapX: 73,
    mapY: 58,
  },
};

export const heatLevels = {
  none: 'No shito',
  mild: 'Mild',
  hot: 'Hot',
};

export const kitchenTickets = [
  { name: 'Adwoa', scoops: 1, sides: ['egg', 'plantain'], heat: 'mild', menuName: 'Egg & plantain' },
  { name: 'Kwame', scoops: 2, sides: ['spaghetti', 'wele'], heat: 'hot', menuName: 'Loaded waakye' },
  { name: 'Esi', scoops: 1, sides: ['gari', 'egg'], heat: 'none', menuName: 'Gari & egg' },
];

export function mealForTicket(ticket) {
  return { kitchenId: 'ama', portion: ticket.scoops === 2 ? 'large' : 'regular', heat: ticket.heat, sides: new Set(ticket.sides) };
}

export const deliverySteps = [
  { title: 'Kitchen accepted', detail: 'Your demo ticket is at the counter.' },
  { title: 'Preparing your meal', detail: 'The kitchen is putting your plate together.' },
  { title: 'Rider on the way', detail: 'Your meal has left the kitchen.' },
  { title: 'Delivered', detail: 'Your demo meal has arrived.' },
];

export const money = amount => merchantPrice(amount, waakyeWura.currency);

export function freshMeal(kitchenId) {
  return { kitchenId, portion: 'regular', heat: 'none', sides: new Set() };
}

export function mealLines(meal) {
  const kitchen = kitchens[meal.kitchenId];
  const large = meal.portion === 'large';
  return [
    { label: `${large ? 'Large' : 'Regular'} ${kitchen.dish}`, amount: kitchen.price + (large ? kitchen.largeExtra : 0) },
    ...kitchen.sides.filter(id => meal.sides.has(id)).map(id => ({
      label: sides[id].name, amount: sides[id].price,
    })),
  ];
}

export function subtotal(meal) {
  return mealLines(meal).reduce((total, line) => total + line.amount, 0);
}
