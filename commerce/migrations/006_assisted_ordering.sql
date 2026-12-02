create table vendor_voice_staff (
  vendor_id bigint not null references vendors(id) on delete cascade,
  user_id bigint not null references users(id) on delete cascade,
  session_hash text not null,
  available_until timestamptz not null,
  primary key (vendor_id, user_id)
);
insert into vendor_voice_staff (vendor_id,user_id,session_hash,available_until)
select vendor_id,host_id,host_session,available_until from vendor_voice_desks
where host_id is not null and host_session is not null and available_until is not null and enabled;

drop index vendor_voice_active;
create unique index vendor_voice_active_staff on vendor_voice_calls(vendor_id,host_id) where state in ('offered','active');

alter table vendor_voice_calls
  add column room_name text,
  add column basket jsonb not null default '[]',
  add column basket_version integer not null default 0,
  add column basket_ready boolean not null default false;

create table vendor_customer_visits (
  vendor_id bigint not null references vendors(id) on delete cascade,
  shopper_id bigint not null references users(id) on delete cascade,
  name text not null,
  last_seen timestamptz not null,
  primary key (vendor_id, shopper_id)
);
create index vendor_visit_recent on vendor_customer_visits(vendor_id,last_seen desc);

insert into vendor_customer_visits (vendor_id,shopper_id,name,last_seen)
select distinct on (vendor_id,shopper_id) vendor_id,shopper_id,shopper_name,created_at
from vendor_voice_calls order by vendor_id,shopper_id,created_at desc;
