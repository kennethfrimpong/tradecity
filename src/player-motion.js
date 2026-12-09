const STOP_SPEED = .095;
const damp = (dt,rate) => 1-Math.exp(-dt*rate);
export const angleBetween = (to,from) => Math.atan2(Math.sin(to-from),Math.cos(to-from));

export function turnPlayer(facing,target,dt,walking) {
  const remaining=angleBetween(target,facing);
  const rate=walking?7.8:6.1, limit=(walking?7.1:4.6)*dt;
  if(Math.abs(remaining)<.008)return target;
  return facing+Math.max(-limit,Math.min(limit,remaining*damp(dt,rate)));
}

export function easePlayerVelocity(player,x,z,maxSpeed,dt) {
  const wantsMotion=Math.hypot(x,z)>.075;
  const desiredFacing=wantsMotion?Math.atan2(x,-z):player.facing;
  const alignment=Math.max(0,Math.cos(angleBetween(desiredFacing,player.facing)));
  const stride=player.grounded===false?1:.12+.88*alignment*alignment;
  const targetX=wantsMotion?x*maxSpeed*stride:0, targetZ=wantsMotion?z*maxSpeed*stride:0;
  const reversing=player.vx*targetX+player.vz*targetZ<0;
  const rate=player.grounded===false?1.45:reversing?16:wantsMotion?7.4:13;
  const blend=damp(dt,rate);
  player.vx+=(targetX-player.vx)*blend;
  player.vz+=(targetZ-player.vz)*blend;
  if(!wantsMotion&&player.grounded!==false&&Math.hypot(player.vx,player.vz)<STOP_SPEED)player.vx=player.vz=0;
}

export function settleBlockedVelocity(player,dx,dz,dt) {
  if(!player.grounded)return;
  const wantedSq=player.vx*player.vx+player.vz*player.vz;
  if(wantedSq<STOP_SPEED*STOP_SPEED)return;
  const movedX=dx/dt,movedZ=dz/dt;
  if(movedX*player.vx+movedZ*player.vz<wantedSq*.55){
    player.vx=movedX;player.vz=movedZ;
  }
}
