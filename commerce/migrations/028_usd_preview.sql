-- Do not relabel existing receipts. Each payment must verify in its original currency.
alter table boutique_receipts add column currency text not null default 'GHS'
  check(currency in ('GHS','USD'));
-- Keep existing quotes in the currency originally agreed. Only the rate card
-- for new requests switches to USD cents.
alter table ad_bookings add column currency text not null default 'GHS'
  check(currency in ('GHS','USD'));
update ad_placements set preview_daily_rate=greatest(1,round(preview_daily_rate::numeric*100/1197)::int)
  where preview_daily_rate is not null;
