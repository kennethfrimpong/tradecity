create table friend_profiles (
  user_id integer primary key references users on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,24}$'),
  allow_requests boolean not null default true
);

create table friendships (
  first_id integer not null references friend_profiles(user_id) on delete cascade,
  second_id integer not null references friend_profiles(user_id) on delete cascade,
  requested_by integer not null,
  accepted_at timestamptz,
  created_at timestamptz not null,
  primary key (first_id, second_id),
  check (first_id < second_id and requested_by in (first_id, second_id))
);
create index friendships_second on friendships(second_id, first_id);

create table friend_blocks (
  owner_id integer not null references friend_profiles(user_id) on delete cascade,
  target_id integer not null references friend_profiles(user_id) on delete cascade,
  primary key (owner_id, target_id),
  check (owner_id <> target_id)
);
create index friend_blocks_target on friend_blocks(target_id, owner_id);

create table friend_room_invites (
  sender_id integer not null references friend_profiles(user_id) on delete cascade,
  recipient_id integer not null references friend_profiles(user_id) on delete cascade,
  room_code text not null check (room_code ~ '^[A-Z2-9]{8}$'),
  expires_at timestamptz not null,
  primary key (sender_id, recipient_id),
  check (sender_id <> recipient_id)
);
create index friend_room_invites_recipient on friend_room_invites(recipient_id, expires_at);

create table voice_age_checks (
  user_id integer primary key references users on delete cascade,
  provider text not null,
  reference text not null unique,
  verified_at timestamptz not null
);

create table voice_age_attempts (
  reference uuid primary key,
  user_id integer not null references users on delete cascade,
  expires_at timestamptz not null
);
create index voice_age_attempts_user on voice_age_attempts(user_id);
