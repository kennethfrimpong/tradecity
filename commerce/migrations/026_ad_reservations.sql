-- Opt-in inventory. Rates and checkout are confined to the isolated preview.
alter table ad_placements add column preview_daily_rate integer
  check (preview_daily_rate between 1 and 1000000);
alter table ad_placements add check (preview_daily_rate is null or
  (enabled and headline='' and byline='' and artwork is null and starts_at is null
   and ends_at is null and cardinality(countries)=0));
alter table ad_placements add check (revision < 100000000);
create table ad_bookings (
  id integer generated always as identity primary key check (id < 900000000),
  vendor_id integer not null references vendors,
  placement text not null references ad_placements,
  country text check(country ~ '^[A-Z]{2}$'),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at>starts_at),
  headline text not null,
  byline text not null,
  palette text not null check(palette in ('indigo','forest','clay')),
  artwork bytea,
  amount integer not null check(amount>0),
  state text not null default 'submitted' check (state in ('submitted','approved','paid','declined','cancelled')),
  submitted_by integer not null references users,
  created_at timestamptz not null,
  reviewed_by integer references users,
  reviewed_at timestamptz,
  review_note text,
  hold_until timestamptz,
  paid_at timestamptz,
  reference text unique,
  check (state<>'paid' or (reference is not null and paid_at is not null))
);
create index ad_bookings_owner on ad_bookings(vendor_id,id desc);
create index ad_bookings_inventory on ad_bookings(placement,ends_at) where state in ('approved','paid');
create index ad_bookings_review on ad_bookings(state,id desc);
create index engagement_ad_revision on engagement_events(entity,creative_revision)
  where kind='ad_impression';

-- Booking revisions cannot collide with a numbered edit of a Studio placement.
create view paid_ad_creatives as
  select b.placement as id,b.headline,b.byline,b.palette,b.id+100000000 as revision,
    case when b.country is null then '{}'::text[] else array[b.country] end as countries,
    b.starts_at,b.ends_at,b.artwork
  from ad_bookings b join vendors v on v.id=b.vendor_id
  where b.state='paid' and v.status='live';
