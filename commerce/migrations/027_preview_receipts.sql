-- Retain terminal test receipts for audit. A stale checkout callback must
-- never give access after a cancellation, return or replacement.
alter table boutique_receipts add column cancelled_at timestamptz,
  add column returned_at timestamptz,
  add check(cancelled_at is null or paid_at is null),
  add check(returned_at is null or paid_at is not null);
drop index boutique_one_checkout;
create unique index boutique_one_checkout on boutique_receipts(user_id,item)
  where cancelled_at is null and returned_at is null;
create or replace view boutique_ownership as
  select r.user_id,r.paid_at,item_id as item
  from boutique_receipts r
  cross join lateral unnest(array_prepend(r.item,r.included)) as grants(item_id)
  where r.paid_at is not null and r.returned_at is null;
