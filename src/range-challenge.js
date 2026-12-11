// Everyone gets the same pin for the UTC day. Scores stay on this device.
export function rangeDay(time=Date.now()){
  const day=Math.floor(time/86400000);
  return {day,distance:35+(day*23%61)};
}

export function rangeResult(target,distance,lateral,previous){
  const error=Math.hypot(distance-target.distance,lateral);
  const best=previous?.day===target.day&&Number.isFinite(previous.error)&&previous.error>=0
    ?Math.min(previous.error,error):error;
  return {error,hit:error<=1.5,best:{day:target.day,error:best}};
}
