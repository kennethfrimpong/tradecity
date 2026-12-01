create table app_features (
  key text primary key,
  enabled boolean not null default true,
  message text not null default '',
  max_open_orders integer check (max_open_orders between 1 and 1000),
  updated_at timestamptz not null default now(),
  updated_by bigint references users(id) on delete set null
);

insert into app_features (key) values ('ordering'), ('nearbyVoice'), ('multiplayer');

create index orders_open_by_vendor on orders (vendor_id, status, expires_at)
  where status in ('pending_payment', 'paid', 'accepted', 'ready', 'out_for_delivery');
