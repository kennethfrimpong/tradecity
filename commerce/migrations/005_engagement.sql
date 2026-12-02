create table engagement_events (
  session_id uuid not null,
  kind text not null check (kind in ('store_visit', 'counter_open', 'ad_impression')),
  entity text not null,
  occurred_at timestamptz not null,
  primary key (session_id, kind, entity)
);

create index engagement_events_occurred_at on engagement_events (occurred_at);
