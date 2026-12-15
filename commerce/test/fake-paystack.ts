// An in-memory Paystack for tests. Transactions start 'ongoing'; a test settles them with
// pay(reference) or fail(reference), the way a shopper would in the popup.
import type { Paystack, PaystackFactory, Verified } from '../src/paystack/client.ts';

export interface FakeTransaction {
  currency: string; key: string; reference: string; email: string; amount: number; status: Verified['status'];
  subaccount?: string; transactionCharge?: number; bearer?: string; fees: number; refunded: number;
}

export function fakePaystack() {
  const transactions = new Map<string, FakeTransaction>();
  const subaccounts: { key: string; businessName: string; code: string }[] = [];
  let verifyCalls = 0;
  const factory: PaystackFactory = key => {
    const client: Paystack = {
      async initialize(p) {
        if (transactions.has(p.reference)) throw new Error('Duplicate Transaction Reference');
        transactions.set(p.reference, { currency:p.currency??'GHS', key, reference: p.reference, email: p.email, amount: p.amount, status: 'ongoing',
          subaccount: p.subaccount, transactionCharge: p.transactionCharge, bearer: p.bearer, fees: 0, refunded: 0 });
        return { accessCode: 'ac_' + p.reference, authorizationUrl: 'https://checkout.paystack.test/' + p.reference };
      },
      async verify(reference) {
        verifyCalls++;
        const t = transactions.get(reference);
        if (!t || t.key !== key) return null;
        return { status: t.status, reference, amount: t.amount, currency: t.currency, fees: t.fees, channel: 'mobile_money', paidAt: t.status === 'success' ? new Date().toISOString() : null, raw: { ...t } };
      },
      async refund(reference, amount) {
        const t = transactions.get(reference);
        if (!t || t.key !== key || t.status !== 'success') throw new Error('Transaction not found or not successful');
        t.refunded += amount ?? t.amount;
        return { id: 'rf_' + reference, status: 'pending' };
      },
      async banks(type) {
        return type === 'mobile_money'
          ? [{ name: 'MTN Mobile Money', code: 'MTN', type }, { name: 'Telecel Cash', code: 'VOD', type }]
          : [{ name: 'GCB Bank', code: '040', type }];
      },
      async resolveAccount(accountNumber) { return 'TEST ACCOUNT ' + accountNumber.slice(-4); },
      async createSubaccount(p) {
        const code = 'ACCT_' + (subaccounts.length + 1);
        subaccounts.push({ key, businessName: p.businessName, code });
        return code;
      },
    };
    return client;
  };
  return {
    factory, transactions, subaccounts,
    get verifyCalls() { return verifyCalls; },
    // Paystack Ghana's local fee is about 1.95%.
    pay(reference: string) { const t = transactions.get(reference)!; t.status = 'success'; t.fees = Math.round(t.amount * .0195); return t; },
    fail(reference: string) { transactions.get(reference)!.status = 'failed'; },
    only() { const all = [...transactions.values()]; return all[all.length - 1]; },
  };
}
