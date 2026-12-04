CREATE TABLE IF NOT EXISTS pack_listings (
  id TEXT PRIMARY KEY,
  seller TEXT NOT NULL,
  pack_id TEXT NOT NULL,
  price_cents INTEGER NOT NULL CHECK (price_cents BETWEEN 1 AND 100000),
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS pack_listings_latest ON pack_listings (created_at DESC);

CREATE TABLE IF NOT EXISTS economy_receipts (
  profile_id TEXT NOT NULL,
  action_id TEXT NOT NULL,
  result TEXT NOT NULL,
  PRIMARY KEY (profile_id, action_id)
);
