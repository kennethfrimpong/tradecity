create table city_enquiries (
  id serial primary key, user_id integer not null references users on delete cascade,
  kind text not null check(kind in ('store','ad')), slot text not null, label text not null,
  created_at timestamptz not null, closed_at timestamptz, unique(user_id,kind,slot)
);
create index city_enquiries_open on city_enquiries(created_at) where closed_at is null;
create table city_sms (
  id integer primary key check(id=1), sender text not null, key_cipher text not null, enabled boolean not null
);
alter table orders add column sms_updates boolean not null default false;
