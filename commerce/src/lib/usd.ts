// Platform sales are denominated in USD cents. The legacy play wallet uses
// 11.97 game units per displayed dollar. This never sets a merchant price.
const dollars = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD'});
export const usd = (cents: number) => dollars.format(cents / 100);
export const playPrice = (units: number) => usd(Math.round(units * 10000 / 1197));

export function parseUsd(text: string) {
  const clean = text.trim().replace(/^(?:USD\s*|\$)/i,'');
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(clean)) return null;
  const cents = Math.round(Number(clean.replaceAll(',','')) * 100);
  return Number.isSafeInteger(cents) ? cents : null;
}
