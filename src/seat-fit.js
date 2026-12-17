// The avatar looks down local -Z. A player's heading is the negative of
// Three's group yaw. Derive it from a physical focal point for every side.
export const seatFacing = (x,z,targetX,targetZ) => Math.atan2(targetX-x,z-targetZ);

// Diner's seated clip is retargeted to skeletons with different hip pivots.
// Corrections in metres measured at the back of the thigh on a .47 m chair.
const hipShift={visitor:-.086,neighbor:-.087,browser:-.085,customer:.018,reader:.014,ama:.015};
export const chairHipShift=(model,height=1)=> (hipShift[model]??0)+.10*(height-1);
