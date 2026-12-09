create table vehicle_parking (
  user_id integer not null references users on delete cascade,
  item text not null,
  x double precision not null,
  y double precision not null,
  z double precision not null,
  facing double precision not null,
  parked_at timestamptz not null,
  primary key (user_id, item)
);
