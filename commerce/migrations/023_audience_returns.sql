-- Look up the first recorded visit for each identity seen in the filtered
-- period without reading their visit history or expanding the detail log.
create index city_audience_first_day on city_audience(actor,day)
  where day <> 'infinity'::date;

-- The drill-down can be sparse, especially for checkout starts. Empty
-- activity lists never need a GIN entry.
create index city_visit_actions on city_visits using gin(activities)
  where cardinality(activities)>0;
