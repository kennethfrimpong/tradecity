import { ambientEastbound } from '../server/ride-stops.mjs';

export const dispatchLane = ambientEastbound;
export const dispatchStops = [
  { name:'Mall crossing', x:-17.4, boards:[1,1,2,2,2] },
  { name:'Market Lane', x:27.3, boards:[2,2,2] },
  { name:'East Junction', x:77.4, boards:[] },
];
export const dispatchPavement = 19.85;
export const dispatchArrival = { id:'trotro-dispatch', name:'Trotro Dispatch', description:'Crew the Mall crossing to East Junction route',
  x:-17.4, z:20.8, yaw:0, pitch:.17 };
export const dispatchPlace = { id:dispatchArrival.id, name:'Trotro Dispatch', category:'Transport', location:'Mall crossing',
  point:[dispatchArrival.x, dispatchArrival.z], look:[-17.4,dispatchLane], keywords:'bus trotro minibus driver mate transport shift station' };
export function atDispatch(x,z,y) {
  return Math.abs(y) < .65 && Math.abs(x-dispatchArrival.x) < 3.6 && Math.abs(z-dispatchArrival.z) < 2.35;
}
