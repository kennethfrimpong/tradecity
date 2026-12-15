-- Keep the original global slot uniqueness. A merchant can instead take
-- one country edition of that slot. Only a live edition overrides the default.
alter table vendors add column market_country text,
  add column market_slot text,
  add constraint market_assignment check (
    (market_country is null and market_slot is null) or
    (market_country is not null and market_country ~ '^[A-Z]{2}$' and market_slot is not null and slot_id is null)
  ), add unique(market_country,market_slot);
alter table vendor_applications add column vendor_id integer unique references vendors(id);
create index vendor_application_history on vendor_applications(user_id,created_at desc);

alter table ad_placements add column starts_at timestamptz, add column ends_at timestamptz,
  add check (ends_at is null or starts_at is null or ends_at>starts_at);

-- Attribute events when they happen. A change of tenancy must not transfer history.
alter table engagement_events add column vendor_id integer references vendors(id) on delete set null,
  add column product_id integer references products(id) on delete set null;
create index engagement_by_vendor on engagement_events(vendor_id,occurred_at) where vendor_id is not null;
alter table engagement_events drop constraint engagement_events_kind_check;
alter table engagement_events add constraint engagement_events_kind_check check (
  kind in ('store_visit','counter_open','ad_impression','basket_add','product_view','checkout_start'));

create index merchant_latest_payment on orders(vendor_id,paid_at desc,id desc) where paid_at is not null;
