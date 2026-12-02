// Pickup points face Junction Road. Cars wait on the street, riders wait on the pavement.
export const rideStops = {
  mall: { name: 'Mall crossing', x: -17.4, z: 16.7, walkZ: 19.7 },
  market: { name: 'Market Lane', x: 27.3, z: 16.7, walkZ: 19.7 },
  east: { name: 'East Junction', x: 77.4, z: 16.7, walkZ: 19.7 },
};
export const rideFare = (from, to) => 300 + Math.round(Math.abs(rideStops[from].x - rideStops[to].x) * 5);
