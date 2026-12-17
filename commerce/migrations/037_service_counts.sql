-- Daily service counters only. Preference totals have no geography.
create table city_service_counts (
  day date not null,
  country text not null check(country ~ '^[A-Z]{2}$' or country='--'),
  requests bigint not null default 0,
  allowed bigint not null default 0,
  essential bigint not null default 0,
  primary key(day,country),
  check(case when country='--' then requests=0 else allowed=0 and essential=0 end)
);
