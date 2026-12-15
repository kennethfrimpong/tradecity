CREATE TABLE IF NOT EXISTS offer_counts (
  day date NOT NULL, placement text NOT NULL, action text NOT NULL,
  total bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (day,placement,action)
);
