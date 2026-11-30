// Money is whole pesewas (₵1 = 100 pesewas) everywhere; commission is in basis points (1% = 100).

export function commissionOf(subtotal: number, bps: number): number {
  return Math.round(subtotal * bps / 10000);
}

export function cedis(pesewas: number): string {
  const whole = Math.floor(Math.abs(pesewas) / 100), part = Math.abs(pesewas) % 100;
  return `${pesewas < 0 ? '-' : ''}₵${whole.toLocaleString('en-GH')}${part ? '.' + String(part).padStart(2, '0') : ''}`;
}

// What the vendor ends up with for a paid order.
//   managed: TradeCity received total − fees; it owes the vendor total − commission
//            (minus the Paystack fee too when the vendor bears it).
//   split:   Paystack settles the vendor directly: total − commission (− fees if they bear them).
//   own:     the vendor received total − fees in their own account; they owe the commission.
export function vendorShare({ total, commission, fees, feeBearer }: { total: number; commission: number; fees: number; feeBearer: string }): number {
  return total - commission - (feeBearer === 'vendor' ? fees : 0);
}
