-- Pin the sole current operator. Fail closed for deployments with zero or multiple admins.
create table woo_operator (singleton boolean primary key default true check(singleton),user_id integer not null references users on delete cascade);
insert into woo_operator(user_id) select min(id) from users where is_admin having count(*)=1;
alter table woo_connections add column isolated boolean not null default false,
  add column release_version text not null default 'legacy',
  add column commission_bps integer not null default 0 check(commission_bps between 0 and 10000);
create table woo_retired(version text primary key,at timestamptz not null);
create table woo_audit(id bigint generated always as identity primary key,actor integer, action text not null,detail text not null,at timestamptz not null);
create table woo_sales(
 slot text not null references woo_connections(slot), attempt text not null, placed timestamptz not null, checked timestamptz,
 merchant_order bigint, currency text not null, method text not null, gross bigint not null,
 goods bigint not null default 0, refunded bigint not null default 0, net_goods bigint not null default 0,
 state text not null default 'submitted', bps integer not null, fee bigint not null default 0,
 primary key(slot,attempt),unique(slot,merchant_order));
create index woo_sales_reconcile on woo_sales(slot,checked nulls first);
create index woo_sales_report on woo_sales(placed desc,slot);
alter table city_enquiries add column brand text;
