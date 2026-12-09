create table studio_rooms (
  id uuid primary key,
  code text not null unique check (code ~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{14}$'),
  name text not null,
  region text not null,
  capacity integer not null check (capacity between 1 and 512),
  voice boolean not null default true,
  created_at timestamptz not null,
  ended_at timestamptz,
  created_by integer not null references users
);
