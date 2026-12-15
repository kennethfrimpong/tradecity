-- Independent payment intents. Only verified purchases enter the existing
-- room entitlement ledger, with a provider-prefixed transaction ID.
create table city_quotes (
  id uuid primary key,
  user_id integer not null references users on delete cascade,
  product text not null check (product in ('private-city','clubhouse')),
  usd_cents integer not null check (usd_cents>0),
  ghs_pesewas integer not null check (ghs_pesewas>0),
  rate_micros integer not null check (rate_micros>0),
  rate_time timestamptz not null,
  expires_at timestamptz not null,
  initialized_at timestamptz,
  refunded_at timestamptz,
  sandbox boolean not null
);
create index city_quotes_owner on city_quotes(user_id,expires_at);

-- Null identifies existing Xsolla purchases. Keep test grants out of live rooms.
alter table xsolla_payments add column paystack_test boolean;
