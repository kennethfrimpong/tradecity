create table xsolla_checkouts (
  id uuid primary key,
  user_id integer not null references users on delete cascade,
  product text not null check (product in ('private-city', 'clubhouse')),
  order_id text unique,
  created_at timestamptz not null
);

create table xsolla_payments (
  transaction_id text primary key,
  order_id text unique,
  user_id integer not null references users on delete cascade,
  checkout_id uuid references xsolla_checkouts,
  product text not null check (product in ('private-city', 'clubhouse')),
  subscription_id text,
  paid_at timestamptz,
  paid_through timestamptz,
  refunded_at timestamptz,
  check (product <> 'clubhouse' or subscription_id is not null)
);
create unique index xsolla_one_payment_per_pass on xsolla_payments(checkout_id) where product='private-city';
create index xsolla_payments_user on xsolla_payments(user_id, product);
create index xsolla_payments_subscription on xsolla_payments(subscription_id, user_id);

create table xsolla_subscription_cancellations (
  subscription_id text primary key,
  canceled_at timestamptz not null
);

create table paid_cities (
  id uuid primary key,
  code text unique not null check (code ~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{10}$'),
  owner_id integer not null references users on delete cascade,
  kind text not null check (kind in ('private-city', 'clubhouse')),
  pass_id text unique references xsolla_payments,
  opens_at timestamptz not null,
  expires_at timestamptz,
  ended_at timestamptz,
  settings jsonb not null,
  check ((kind='private-city' and pass_id is not null and expires_at is not null)
    or (kind='clubhouse' and pass_id is null and expires_at is null))
);
create unique index paid_cities_clubhouse_owner on paid_cities(owner_id) where kind='clubhouse';
create index paid_cities_owner on paid_cities(owner_id);
