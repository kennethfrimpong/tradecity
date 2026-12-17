-- An optional public affiliation, never a copy of the connection location.
alter table player_profiles
  add column team_country text check (team_country ~ '^[A-Z]{2}$'),
  add column flag_public boolean not null default false,
  add column flag_chosen_at timestamptz;

create table ranked_rounds (
  id uuid primary key,
  recorded_at timestamptz not null
);
create index ranked_round_time on ranked_rounds(recorded_at);

-- One row per account per division. A division includes game, mode, rules and period.
create table game_standings (
  division text not null,
  account integer not null references users(id) on delete cascade,
  country text check (country ~ '^[A-Z]{2}$'),
  points bigint not null check (points >= 0),
  elapsed_ms bigint not null check (elapsed_ms >= 0),
  achieved_at timestamptz not null,
  attempts integer not null default 1,
  avatar integer,
  primary key(division,account)
);
create index standings_world on game_standings(division,(-points),elapsed_ms,achieved_at,account);
create index standings_country on game_standings(division,country,(-points),elapsed_ms,achieved_at,account);
create index standings_profile on game_standings(account);
