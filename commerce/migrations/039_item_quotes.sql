-- No access is granted by a quote. Only a confirmed, matched transaction can
-- create a paid receipt. Preserve the original USD/GHS amount for reconciliation.
create table item_quotes (
  id uuid primary key,
  user_id integer not null references users on delete cascade,
  item text not null,
  usd_cents integer not null check (usd_cents>0),
  ghs_pesewas integer not null check (ghs_pesewas>0),
  rate_micros integer not null check (rate_micros>0),
  rate_time timestamptz not null,
  expires_at timestamptz not null,
  initialized_at timestamptz,
  access_code text,
  closed_at timestamptz,
  refunded_at timestamptz
);
create unique index item_pending on item_quotes(user_id,item)
  where initialized_at is not null and closed_at is null;
create index item_unstarted on item_quotes(expires_at) where initialized_at is null;
create index item_payments_recent on item_quotes(initialized_at) where initialized_at is not null;
create index city_payments_recent on city_quotes(initialized_at) where initialized_at is not null and not sandbox;

-- A webhook can be retried. Only count an identified partial refund once.
create table digital_refunds (
  reference text not null,
  refund_key text not null,
  pesewas integer not null check (pesewas>=0),
  primary key(reference,refund_key)
);
