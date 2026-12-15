-- Snapshot bundle contents on the receipt. A future change to the catalog
-- cannot add or revoke an item from an existing purchase.
alter table boutique_receipts add column included text[] not null default '{}';
create view boutique_ownership as
  select r.user_id, r.paid_at, item_id as item
  from boutique_receipts r
  cross join lateral unnest(array_prepend(r.item, r.included)) as grants(item_id)
  where r.paid_at is not null;

-- Preserve permanent nameplate selections and their premium constraint.
alter table player_profiles add column preview_nameplate text
  check (preview_nameplate in ('regular','gold','lagoon','plum'));
