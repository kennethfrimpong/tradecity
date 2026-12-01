create table boutique_receipts (
  reference text primary key,
  user_id bigint not null references users(id) on delete cascade,
  item text not null,
  amount integer not null check (amount > 0),
  checkout_url text not null,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create unique index boutique_one_checkout on boutique_receipts (user_id, item);
create table boutique_equipped (
  user_id bigint not null references users(id) on delete cascade,
  kind text not null check (kind in ('outfit', 'pet', 'escort')),
  item text not null,
  primary key (user_id, kind)
);
