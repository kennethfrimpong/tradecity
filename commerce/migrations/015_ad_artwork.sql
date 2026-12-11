-- One bounded, transcoded creative per slot. A replacement, removal and
-- its metadata share the placement's optimistic revision check.
alter table ad_placements add column artwork bytea
  check (octet_length(artwork) <= 524288);
