import {merchantPrice} from '../commerce/src/lib/merchant-money.ts';
const scales=new Map();
export function unitScale(currency){
  if(!scales.has(currency)){
    const format=new Intl.NumberFormat('en',{style:'currency',currency});
    scales.set(currency,10**format.resolvedOptions().maximumFractionDigits);
  }
  return scales.get(currency);
}
export const wooMoney=(minor,currency)=>merchantPrice(minor/unitScale(currency),currency);
