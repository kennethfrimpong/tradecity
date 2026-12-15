alter table app_features add column voice_audience text not null default 'friends'
  check (voice_audience in ('friends','adults'));
