insert into app_features (key) values ('vendorVoice');

create table vendor_voice_desks (
  vendor_id bigint primary key references vendors(id) on delete cascade,
  enabled boolean not null default false,
  host_id bigint references users(id) on delete set null,
  host_session text,
  available_until timestamptz
);

create table vendor_voice_calls (
  id uuid primary key,
  vendor_id bigint not null references vendors(id) on delete cascade,
  shopper_id bigint not null references users(id) on delete cascade,
  host_id bigint references users(id) on delete set null,
  shopper_session text not null,
  host_session text,
  queue_order bigint generated always as identity,
  shopper_name text not null,
  topic text not null,
  state text not null check (state in ('waiting','offered','active','ended','cancelled','missed')),
  created_at timestamptz not null,
  expires_at timestamptz not null,
  shopper_seen_at timestamptz not null,
  host_seen_at timestamptz
);
create unique index vendor_voice_active on vendor_voice_calls(vendor_id) where state in ('offered','active');
create unique index vendor_voice_one_request on vendor_voice_calls(shopper_id) where state in ('waiting','offered','active');
create index vendor_voice_fifo on vendor_voice_calls(vendor_id,queue_order) where state='waiting';

create table vendor_voice_signals (
  id bigserial primary key,
  call_id uuid not null references vendor_voice_calls(id) on delete cascade,
  sender_id bigint not null references users(id) on delete cascade,
  payload jsonb not null
);
create index vendor_voice_signal_cursor on vendor_voice_signals(call_id,id);

create table vendor_voice_blocks (
  vendor_id bigint not null references vendors(id) on delete cascade,
  shopper_id bigint not null references users(id) on delete cascade,
  blocked_by bigint not null references users(id),
  created_at timestamptz not null,
  primary key (vendor_id,shopper_id)
);

create table vendor_voice_messages (
  id bigserial primary key,
  vendor_id bigint not null references vendors(id) on delete cascade,
  shopper_id bigint not null references users(id) on delete cascade,
  shopper_name text not null,
  body text not null,
  created_at timestamptz not null,
  reply text,
  replied_by bigint references users(id),
  replied_at timestamptz
);
create index vendor_voice_inbox on vendor_voice_messages(vendor_id,id desc);

create table voice_cases (
  id uuid primary key,
  source text not null check (source in ('street','vendor')),
  reference text not null,
  reporter_id bigint not null references users(id) on delete cascade,
  target_id bigint not null references users(id) on delete cascade,
  reporter_name text not null,
  target_name text not null,
  category text not null,
  details text not null default '',
  created_at timestamptz not null,
  decision text check (decision in ('dismiss','restrict')),
  decision_reason text,
  decided_by bigint references users(id),
  decided_at timestamptz,
  restricted_until timestamptz,
  appeal text,
  appealed_at timestamptz,
  appeal_decision text check (appeal_decision in ('upheld','lifted')),
  appeal_reason text,
  appeal_by bigint references users(id),
  appeal_at timestamptz,
  check (reporter_id <> target_id)
);
create index voice_cases_target on voice_cases(target_id,restricted_until);
