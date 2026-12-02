// Shared taxis travel in the two inner lanes. Ambient buses and cars keep the outer lanes.
const eastbound = 14.4;
const westbound = 11.8;
export const ambientWestbound = 8.8;
export const ambientEastbound = 17.42;
export const rideStops = {
  mall: { name: 'Mall crossing', x: -17.4, z: eastbound, walkZ: 19.7 },
  market: { name: 'Market Lane', x: 27.3, z: eastbound, walkZ: 19.7 },
  east: { name: 'East Junction', x: 77.4, z: eastbound, walkZ: 19.7 },
};
export const rideFare = (from, to) => 300 + Math.round(Math.abs(rideStops[from].x - rideStops[to].x) * 5);
export const ridePlate = id => `GT ${parseInt(id.slice(0, 8), 16) % 9000 + 1000} R`;

export function rideRoute(from, to) {
  const a = rideStops[from], b = rideStops[to];
  const start = [a.x, a.z], finish = [b.x, b.z];
  if(a.x < b.x)return [start, finish];
  const midpoint = (eastbound + westbound) / 2, radius = (eastbound - westbound) / 2;
  const turn = (x, side) => Array.from({length:9}, (_, i) => {
    const angle = i * Math.PI / 8;
    return [x + Math.sin(angle) * radius * side, midpoint + Math.cos(angle) * radius * side];
  });
  return [start, ...turn(a.x + 5, 1), ...turn(b.x - 5, -1), finish];
}
