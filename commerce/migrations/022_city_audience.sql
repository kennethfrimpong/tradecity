-- Detailed records expire after 90 UTC days. Visit keys are HMACs of random UUIDs.
create table city_visits (
  seq bigint generated always as identity primary key,
  visit text unique not null, actor text not null, kind text not null,
  profile_id integer references users(id) on delete set null,
  country text not null, started timestamptz not null, last_seen timestamptz not null,
  activities text[] not null default '{}'
);
create index city_visits_recent on city_visits(started desc,seq desc);
create index city_visits_country on city_visits(country,started desc,seq desc);
create index city_visits_actor on city_visits(actor,started desc,seq desc);

-- One row per day, country and pseudonym. The infinity bucket folds repeat days
-- into one row for lifetime queries. No name, IP, room code or session token.
create table city_audience (
  day date not null, country text not null, actor text not null, kind text not null,
  entries integer not null, primary key(day,country,actor)
);
create index city_audience_geo on city_audience(country,day) include (actor,kind,entries);
-- Preserve the original daily unique counts. Country and visit counts were never
-- recorded for these historical rows, so leave them out of the map and log.
insert into city_audience(day,country,actor,kind,entries)
select day,'--',actor,kind,0 from player_activity where kind in ('guest','account');
insert into city_audience(day,country,actor,kind,entries)
select distinct 'infinity'::date,'--',actor,kind,0 from player_activity where kind in ('guest','account');

-- Participation is counted once per activity per visit, independently of the
-- number of plays or reports. Reports read small counters instead of event arrays.
create table city_interest (
  day date not null, country text not null, kind text not null, activity text not null,
  visits bigint not null, primary key(day,country,kind,activity)
);
create index city_visitor_history on city_visits((left(actor,16)),seq desc);

-- A page flow is transient. No stable browser or account identifier is
-- attached to homepage bounces. The random visit key is never returned.
create table city_journeys (
  visit text primary key, started timestamptz not null, country text not null,
  homepage boolean not null, setup boolean not null default false, loading boolean not null, rendered boolean not null,
  suspected boolean not null
);
create index city_journeys_window on city_journeys(started,country);
alter table city_visits add column confirmed boolean not null default false;
alter table city_audience add column confirmed integer not null default 0;
