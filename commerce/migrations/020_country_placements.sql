alter table ad_placements add column countries text[] not null default '{}';
alter table engagement_events add column country text not null default 'ZZ';
alter table engagement_events add column creative_revision integer not null default -1;
alter table engagement_events drop constraint engagement_events_pkey;
alter table engagement_events add primary key(session_id,kind,entity,creative_revision);
