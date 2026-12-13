create table homepage_editions (
  audience text primary key check (audience = 'world' or audience ~ '^[A-Z]{2}$'),
  revision integer not null default 0,
  draft jsonb,
  published jsonb,
  updated_by integer not null references users,
  updated_at timestamptz not null,
  published_at timestamptz
);
