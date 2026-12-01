// Where music plays in Mango Junction and what each place plays (src/music.js makes the tunes).
// Each source is { key, style, variant, x, z, reach, level, tone, room } for src/visit-sound.js.
import { businessAt, businesses, isOpenAt } from './high-street.js';
import { exchange, exchangeBounds, inExchange, inGarden } from './garden-layout.js';
import { floorNumber, insideMall } from './mall-layout.js';

// What the radio is on in each kind of shop. The pharmacy keeps it quiet.
const STATIONS = {
  burger: ['afrobeats', 0, 'shop'], chicken: ['afrobeats', 1, 'shop'], phone: ['afrobeats', 2, 'shop'],
  bakery: ['highlife', 1, 'radio'], grocery: ['lounge', 1, 'pa'], bank: ['lounge', 0, 'pa'],
  fashion: ['afrobeats', 0, 'shop'], chopbar: ['highlife', 0, 'radio'], salon: ['afrobeats', 1, 'shop'],
};
const between = (hour, from, to) => hour >= from && hour < to;

// listener: { x, z, y, kitchen } (kitchen: inside Aunty Ama's), hour: the game clock.
export function musicAround({ x, z, y = 0, kitchen = false }, hour) {
  const list = [];
  const shop = businessAt(x, z);
  if (inGarden(x, z)) list.push({ key: 'garden-radio', style: 'quiet', tone: 'pa', x, z: z + 1, reach: 18, level: .24, room: true });
  for (const b of businesses) {
    const station = STATIONS[b.kind];
    if (!station || !isOpenAt(b, hour)) continue;
    const [sx, sz] = b.at(b.width * .3, b.depth * .7);
    if (Math.hypot(sx - x, sz - z) > 20) continue;
    const [style, variant, tone] = station;
    list.push({ key: 'shop-' + b.id, style: hour >= 18 && style === 'lounge' ? 'quiet' : style, variant, tone, x: sx, z: sz, reach: 16, level: b.kind === 'bank' ? .3 : .42, room: shop === b });
  }
  // Aunty Ama's kitchen has the radio on from breakfast to closing.
  if (between(hour, 6, 21)) list.push({ key: 'ama', style: 'highlife', variant: 2, tone: 'radio', x: .5, z: -6, reach: 14, level: .45, room: kitchen });
  // The mall: easy listening on the shop floors, something livelier up in the food court.
  if (between(hour, 8, 22)) {
    const inMall = insideMall(x, z), court = inMall && floorNumber(y) === 2;
    list.push(inMall ? { key: 'mall', style: court ? 'afrobeats' : 'lounge', variant: court ? 1 : 0, tone: 'pa', x, z: z + .1, reach: 30, level: .32, room: true }
      : { key: 'mall', style: 'lounge', variant: 0, tone: 'pa', x: 0, z: 24.4, reach: 12, level: .3, room: false });
    const covered = inExchange(x, z);
    list.push({ key: 'exchange', style: 'lounge', variant: 1, tone: 'pa', reach: 14, level: .28, room: covered,
      ...(covered ? { x, z: z + .1 } : { x: (exchangeBounds.left + exchangeBounds.right) / 2, z: exchange.point[1] }) });
  }
  // Palm Court: the barber's speaker is always going, Naa's Kitchen has a little radio.
  if (between(hour, 8, 21)) list.push({ key: 'barber', style: 'afrobeats', variant: 0, tone: 'speaker', x: 33.6, z: 58.8, reach: 17, level: .45 });
  if (between(hour, 7, 20)) list.push({ key: 'naa', style: 'highlife', variant: 1, tone: 'radio', x: 33.6, z: 49.3, reach: 9, level: .32 });
  // Afia keeps a small radio by her mat on Market Lane.
  if (between(hour, 7, 18)) list.push({ key: 'afia', style: 'highlife', variant: 0, tone: 'radio', x: 20.1, z: 37.1, reach: 8, level: .26 });
  return list;
}
