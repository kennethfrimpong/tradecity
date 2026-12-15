import { nativeCurrency } from './lib/merchant-money.ts';
// Stores as the game and checkout see them: a live vendor, its settings, delivery zones and the
// products on sale. Shared by the public store list and by checkout, so both agree on prices.
import type { Sql, Tx } from './db.ts';
import { z } from 'zod';

export const serviceAreaInput = z.discriminatedUnion('scope', [
  z.object({ scope: z.literal('global') }),
  z.object({ scope: z.literal('country'), name: z.string().trim().min(1).max(64) }),
  z.object({ scope: z.literal('city'), name: z.string().trim().min(1).max(64) }),
]).nullable();

export type Hours = Partial<Record<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun', [string, string][]>>;
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

// Ghana is on GMT all year, so store hours are compared in UTC. No hours set = always open.
export function openNow(hours: Hours, now: Date): boolean {
  if (!Object.keys(hours).length) return true;
  const today = hours[DAYS[now.getUTCDay()]] ?? [];
  const minute = now.getUTCHours() * 60 + now.getUTCMinutes();
  const at = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  return today.some(([from, to]) => minute >= at(from) && minute < at(to));
}

export interface StoreView {
  currency: typeof nativeCurrency;
  vendorId: number;
  slot: string | null;
  status: string;
  name: string;
  tagline: string | null;
  category: string | null;
  payoutMode: 'own' | 'split' | 'managed';
  open: boolean;
  acceptingOrders: boolean;
  hours: Hours;
  serviceArea: z.infer<typeof serviceAreaInput>;
  pickup: { enabled: boolean; address: string | null; notes: string | null };
  delivery: { enabled: boolean; zones: { id: number; name: string; fee: number; eta: string | null }[] };
  minOrder: number;
  products: { id: number; name: string; unit: string; description: string | null; price: number; stock: number | null; photo: string | null; kind: string }[];
}

type Row = Record<string, any>;
export const mediaUrl = (id: string | null) => id ? `/api/media/${id}` : null;

export async function storeViews(sql: Sql | Tx, now: Date, where: { live?: boolean; vendorId?: number; country?: string } = {}): Promise<StoreView[]> {
  const vendors = await sql<Row[]>`
    select v.*, s.* from vendors v join store_settings s on s.vendor_id = v.id
    where ${where.vendorId ? sql`v.id = ${where.vendorId}` : sql`true`}
      and ${where.live ? sql`v.status = 'live'` : sql`true`}
    ${where.country?sql`and (v.market_country=${where.country} or
      (v.market_country is null and not exists (
        select 1 from vendors local where local.market_country=${where.country}
          and local.status='live' and local.market_slot=v.slot_id)))`:sql``}
    order by v.id`;
  if (!vendors.length) return [];
  const ids = vendors.map(v => v.id);
  const zones = await sql<Row[]>`select * from delivery_zones where vendor_id = any(${ids}) and active order by sort, id`;
  const products = await sql<Row[]>`select * from products where vendor_id = any(${ids}) and active order by sort, id`;
  return vendors.map(v => ({
    currency: nativeCurrency, vendorId: v.id, slot: v.market_slot ?? v.slot_id, status: v.status, name: v.display_name, tagline: v.tagline, category: v.category,
    payoutMode: v.payout_mode,
    open: openNow(v.hours ?? {}, now), acceptingOrders: v.accepting_orders, hours: v.hours ?? {},
    serviceArea: v.service_area ?? null,
    pickup: { enabled: v.pickup_enabled, address: v.pickup_address, notes: v.pickup_notes },
    delivery: { enabled: v.delivery_enabled, zones: zones.filter(z => z.vendor_id === v.id).map(z => ({ id: z.id, name: z.name, fee: z.fee_pesewas, eta: z.eta })) },
    minOrder: v.min_order_pesewas,
    products: products.filter(p => p.vendor_id === v.id).map(p => ({
      id: p.id, name: p.name, unit: p.unit, description: p.description, price: p.price_pesewas, stock: p.stock, photo: mediaUrl(p.photo), kind: p.kind,
    })),
  }));
}
