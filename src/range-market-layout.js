// Both counters reuse the merchant's original slot, basket and service area.
export const marketStalls=[
  {slot:'skin-gourmet',z:82,color:'#704028'},
  {slot:'ama',z:87.4,color:'#bf152a'},
];
export const rangeMarket={
  id:'range-market',name:'Range Market',location:'Lakeside Golf',category:'Shopping',
  point:[-23.95,84.7],look:[-20,84.7],keywords:'driving range golf skincare shea food waakye nkuto haven',
  summary:'Visit the two counters beside the driving range. Walk up to see the menu or shop the collection.',
};
export const atRangeMarket=(x,z)=>x>-24.45&&x<-17&&z>79&&z<90.3;
export function rangeCounter(x,z,y){
  if(x< -22.85||x> -20.9||Math.abs(y)>.55)return;
  return marketStalls.find(stall=>Math.abs(z-stall.z)<1.88)?.slot;
}
