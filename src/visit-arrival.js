import { nearestParkTable } from './accra-park-layout.js';

const radius = .35;
const height = 1.68;

export function spreadArrival(spot, physics, random = Math.random, closeToStart = false) {
  const table = spot.boardTable;
  if(spot.shop?.flagship||spot.shop?.id==='ama'||spot.id?.startsWith('park-bowling')||spot.id==='park-kart'||spot.id==='market-hide-seek'||spot.id?.startsWith('arena-'))closeToStart=true;
  const origin = { x: spot.x, y: spot.y ?? 0, z: spot.z };
  const start = physics.followerSpawn(origin, radius, height) ?? origin;
  const rotation = random() * Math.PI * 2;
  const faceTable = point => {
    if (!table) return point;
    const yaw = Math.atan2(table.x - point.x, point.z - table.z);
    return { ...point, yaw, facing: yaw };
  };
  for (let attempt = 0; attempt < 24; attempt++) {
    const angle = rotation + attempt * Math.PI * (3 - Math.sqrt(5));
    const distance = table || closeToStart ? .28 + random() * .38 : attempt < 16 ? 1.4 + random() * 2.8 : .55 + random() * .85;
    const candidate = { x: start.x + Math.cos(angle) * distance, y: start.y, z: start.z + Math.sin(angle) * distance };
    // Neighboring tables' interaction ranges overlap.
    if (table && nearestParkTable(candidate.x, candidate.z, candidate.y)?.tableId !== table.tableId) continue;
    const point = physics.followerSpawn(candidate, radius, height);
    if (point && Math.abs(point.y - start.y) <= .18 && physics.clearFollowerPath(start, point, radius, height)) return faceTable(point);
  }
  return faceTable(start);
}

// The first two shoppers enter on opposite sides of the aisle. Keep the
// centre clear for the guide. Never move someone who has already walked away.
export function shopEntry(spot,slot,physics,random=Math.random){
  if(!spot.shop?.flagship||!Number.isInteger(slot)||slot<0||slot>=6)return null;
  const origin={x:spot.x,y:spot.y??0,z:spot.z};
  const row=Math.floor(slot/2);
  const candidate={
    x:spot.x+row*1.02+(random()-.5)*.16,
    y:origin.y,
    z:spot.z+(slot%2?1:-1)*(.52+random()*.045)
  };
  const point=physics.followerSpawn(candidate,radius,height);
  if(!point||Math.abs(point.y-origin.y)>.18||
     Math.hypot(candidate.x-point.x,candidate.z-point.z)>.18||
     !physics.clearFollowerPath(origin,point,radius,height))return null;
  // Face slightly inwards so the neighbouring shopper is in the field of view.
  const yaw=Math.PI/2+(slot%2?-1:1)*.32;
  return {...point,yaw,facing:yaw};
}
