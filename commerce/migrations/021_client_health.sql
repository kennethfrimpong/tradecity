-- Aggregate at intake. No event log or connection to orders or player accounts.
create table client_health (
  day date not null,
  device text not null,
  scene text not null,
  kind text not null,
  samples bigint not null,
  elapsed_ms bigint not null,
  frames bigint not null,
  slow bigint not null,
  primary key(day,device,scene,kind)
);
