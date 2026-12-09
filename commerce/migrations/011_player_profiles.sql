create table player_profiles (
  user_id integer primary key references users on delete cascade,
  display_name text,
  name_changed_at timestamptz,
  nameplate text not null default 'regular' check (nameplate in ('regular', 'gold', 'lagoon', 'plum')),
  premium_nameplate boolean not null default false,
  check (nameplate = 'regular' or premium_nameplate)
);
