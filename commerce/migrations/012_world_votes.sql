create table world_votes (
  voter_key text primary key,
  user_id integer not null references users on delete cascade,
  country text not null check (country ~ '^[A-Z]{2}$'),
  updated_at timestamptz not null
);
create index world_votes_country on world_votes(country);
