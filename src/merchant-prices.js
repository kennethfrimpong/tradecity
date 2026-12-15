import {merchantPrice, nativeCurrency} from '../commerce/src/lib/merchant-money.ts';
import {playPrice} from '../commerce/src/lib/usd.ts';
import {accraBrands, nkutoHaven} from './accra-brand-catalog.js';

export const nkutoPrice = amount => merchantPrice(amount, nkutoHaven.currency);

// World signs and dialogue get prices in major units, including at real stalls.
// Only fictional stalls without a merchant use the play wallet's prices.
export function shelfPrice(shop, amount) {
  if (shop.real) return merchantPrice(amount,shop.real.currency ?? nativeCurrency);
  if (!amount && accraBrands[shop.id]) return 'Price coming soon';
  const currency = accraBrands[shop.id]?.currency;
  return currency ? merchantPrice(amount, currency) : playPrice(amount);
}
