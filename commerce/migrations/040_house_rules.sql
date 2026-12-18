-- Immutable snapshots. An import copies the settings to the new owner's library.
create table house_rules (
  code text primary key,
  owner integer not null references users(id) on delete cascade,
  name text not null,
  settings jsonb not null,
  created_at timestamptz not null default now(),
  unique(owner,name)
);
