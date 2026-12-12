// From a fresh local Vite city before entering a hunt, run in DevTools:
// copy(JSON.stringify((await import('/tools/hunt-cover.js')).huntMap(__TC_DEBUG__.world)))
// Paste into server/city-cover.json and rerun server/hide-seek.test.mjs.
export function huntMap({obstacles,slabs,slopes}){
  const round=row=>row.map(v=>+v.toFixed(3));
  const cover=obstacles.map(({min:a,max:b})=>round([(b.x+a.x)/2,(b.z+a.z)/2,b.x-a.x,b.z-a.z,a.y,b.y]));
  const upper=slabs.filter(s=>s.y>.24).map(({x,z,w,d,y,thickness})=>round([x,z,w,d,y-thickness,y]));
  return {cover,upper,slopes};
}
