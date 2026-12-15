// Paystack's REST API, only the parts TradeCity uses. Amounts are in pesewas (Paystack's
// "subunit"), currency GHS. One client per secret key: TradeCity's own, or an own-mode vendor's.
// Docs: https://paystack.com/docs/api/
export interface InitializeParams {
  currency?: 'GHS' | 'USD'; // USD is supported only by the isolated payment stand-in.
  email: string;
  amount: number;
  reference: string;
  callbackUrl?: string;
  subaccount?: string;
  transactionCharge?: number;     // split: TradeCity's flat share, in pesewas
  bearer?: 'account' | 'subaccount';
  metadata?: Record<string, unknown>;
}
export interface Verified {
  status: 'success' | 'failed' | 'abandoned' | 'ongoing' | 'pending' | 'reversed' | 'processing' | 'queued';
  reference: string;
  amount: number;
  currency: string;
  fees: number;
  channel: string | null;
  paidAt: string | null;
  raw: unknown;
}
export interface Bank { name: string; code: string; type: string }

export interface Paystack {
  initialize(params: InitializeParams): Promise<{ accessCode: string; authorizationUrl: string }>;
  verify(reference: string): Promise<Verified | null>;          // null: Paystack doesn't know it
  refund(reference: string, amount?: number): Promise<{ id: string; status: string }>;
  banks(type: 'ghipss' | 'mobile_money'): Promise<Bank[]>;
  resolveAccount(accountNumber: string, bankCode: string): Promise<string>;   // account name
  createSubaccount(params: { businessName: string; bankCode: string; accountNumber: string; percentageCharge: number }): Promise<string>;
}
export type PaystackFactory = (secretKey: string) => Paystack;

export class PaystackError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export function paystackClient(baseUrl: string): PaystackFactory {
  return secretKey => {
    async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
      const res = await fetch(baseUrl + path, {
        method,
        headers: { authorization: `Bearer ${secretKey}`, 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(20_000),
      });
      const json = await res.json().catch(() => ({})) as { status?: boolean; message?: string; data?: T };
      if (!res.ok || json.status === false) throw new PaystackError(res.status, json.message || `Paystack ${res.status}`);
      return json.data as T;
    }
    return {
      async initialize(p) {
        if (p.currency === 'USD' && baseUrl !== 'http://standin:8788')
          throw new Error('USD simulation requires the preview stand-in');
        const data = await call<{ access_code: string; authorization_url: string }>('POST', '/transaction/initialize', {
          email: p.email, amount: p.amount, currency: p.currency ?? 'GHS', reference: p.reference, callback_url: p.callbackUrl,
          channels: ['mobile_money', 'card'], subaccount: p.subaccount, transaction_charge: p.transactionCharge,
          bearer: p.bearer, metadata: p.metadata,
        });
        return { accessCode: data.access_code, authorizationUrl: data.authorization_url };
      },
      async verify(reference) {
        try {
          const d = await call<{ status: Verified['status']; reference: string; amount: number; currency: string; fees: number | null; channel: string | null; paid_at: string | null }>(
            'GET', `/transaction/verify/${encodeURIComponent(reference)}`);
          return { status: d.status, reference: d.reference, amount: d.amount, currency: d.currency, fees: d.fees ?? 0, channel: d.channel, paidAt: d.paid_at, raw: d };
        } catch (error) {
          // Paystack answers 400 "Transaction reference not found" for references it never saw.
          if (error instanceof PaystackError && (error.status === 400 || error.status === 404)) return null;
          throw error;
        }
      },
      async refund(reference, amount) {
        const d = await call<{ id: number; status: string }>('POST', '/refund', { transaction: reference, amount });
        return { id: String(d.id), status: d.status };
      },
      async banks(type) {
        const d = await call<{ name: string; code: string; type: string }[]>('GET', `/bank?currency=GHS&type=${type}&perPage=100`);
        return d.map(b => ({ name: b.name, code: b.code, type: b.type }));
      },
      async resolveAccount(accountNumber, bankCode) {
        const d = await call<{ account_name: string }>('GET', `/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`);
        return d.account_name;
      },
      async createSubaccount(p) {
        const d = await call<{ subaccount_code: string }>('POST', '/subaccount', {
          business_name: p.businessName, settlement_bank: p.bankCode, account_number: p.accountNumber, percentage_charge: p.percentageCharge,
        });
        return d.subaccount_code;
      },
    };
  };
}
