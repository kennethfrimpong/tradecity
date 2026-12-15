// Reuse the game session, never send a basket, address or payment reference.
let record;
export function onMerchantActivity(handler){record=handler;}
export function merchantActivity(store,kind,productId){
  if(store?.vendorId&&store.slot)record?.(kind,store.slot,store.vendorId,productId);
}
