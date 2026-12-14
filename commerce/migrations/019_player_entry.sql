alter table player_profiles add column avatar_look smallint check (avatar_look between 0 and 254);
alter table player_profiles add column accessories smallint check (accessories between 0 and 15);
-- Daily counts use keyed pseudonyms, without email, room code or raw device identifier.
create table player_activity (
  day date not null,
  actor text not null,
  kind text not null check (kind in ('guest','account','claim')),
  primary key(day,kind,actor)
);
