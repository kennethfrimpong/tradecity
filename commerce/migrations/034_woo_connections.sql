create table woo_connections (
  slot text primary key,
  host text not null unique,
  name text not null,
  pickup text not null default '',
  vendor_id integer references vendors(id),
  bridge boolean not null default false,
  encrypted_key text,
  code_hash text unique,
  expires timestamptz,
  published boolean not null default false,
  catalog jsonb,
  synced timestamptz,
  due timestamptz not null default now(),
  lease text,
  lease_until timestamptz,
  revision integer not null default 0,
  problem text,
  check (not bridge or (slot='skin-gourmet' and host='nkutohaven.com' and encrypted_key is null)),
  check (not published or (catalog is not null and (bridge or encrypted_key is not null)))
);
create table woo_events (
  slot text references woo_connections(slot) on delete cascade,
  nonce text not null,
  received timestamptz not null,
  primary key(slot,nonce)
);
create index woo_due on woo_connections(due);
create index woo_cleanup on woo_events(received);
