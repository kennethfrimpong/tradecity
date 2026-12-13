export const mealNotice='Images and 3D previews are for illustration only. Actual portions and presentation may vary.';

// Use only explicitly listed ingredients. For instance, "mixed proteins"
// doesn't guarantee any particular meat or a custom choice of sides.
export function matchingDishes(items,tab,requested=new Set()){
  return items.filter(p=>{
    if(tab==='Rice')return /\b(Rice|Jollof)\b/i.test(p.name);
    if(tab==='Drinks')return p.name==='Water';
    if(!p.name.startsWith('Waakye '))return false;
    const included=p.unit.toLowerCase().split(/[^a-z]+/);
    return [...requested].every(side=>included.includes(side));
  });
}
