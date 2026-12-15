// Catalogue and connector prices are quoted by the seller. Never infer the
// currency from the visitor's country, shipping range or platform currency.
const formats = new Map<string, Intl.NumberFormat>();
export function merchantPrice(amount: number | null | undefined, currency: string) {
  if (amount == null) return '—';
  let format = formats.get(currency);
  if (!format) {
    format = new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'code' });
    formats.set(currency, format);
  }
  return format.format(amount).replace(/\u00a0/g, ' ');
}

// Native checkout currently uses Paystack Ghana. Its price, order and payout
// columns are all integer pesewas. External shops use their own money metadata.
export const nativeCurrency = 'GHS';
export function shopPrice(pesewas: number | null | undefined) {
  return merchantPrice(pesewas == null ? null : pesewas / 100, nativeCurrency);
}
export function toPesewas(text: string) {
  const clean = text.trim().replace(/^(?:GHS|GH₵|₵)\s*/i, '');
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(clean)) return null;
  const amount = Math.round(Number(clean.replaceAll(',','')) * 100);
  return Number.isSafeInteger(amount) ? amount : null;
}
export const forInput = (amount?: number | null) => amount == null ? '' : (amount / 100).toFixed(2);
