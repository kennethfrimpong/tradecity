-- Readers stay on the last complete generation until every new batch validates.
alter table woo_connections add column shipping_fields jsonb;
create table woo_listing (
  slot text not null references woo_connections(slot) on delete cascade,
  generation text not null,
  sku text not null,
  position integer not null,
  item jsonb not null,
  staged timestamptz not null default now(),
  primary key (slot, generation, sku)
);
create index woo_listing_page on woo_listing(slot, generation, position);
create index woo_listing_gc on woo_listing(staged);

-- A WooCommerce-only merchant can pair without a separate native payout account.
alter table woo_connections add column owner_user_id integer references users(id);
alter table woo_connections add constraint woo_single_owner check
  (owner_user_id is null or (vendor_id is null and not bridge));
create index woo_owner on woo_connections(owner_user_id) where owner_user_id is not null;
