-- Additive, replayable HP705 migration. 42 = the realm's storage protocol.
CREATE TABLE IF NOT EXISTS katko43_clock (
  singleton INTEGER PRIMARY KEY CHECK(singleton=1), epoch INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS katko42_actions (
  owner TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  action TEXT NOT NULL, payload TEXT NOT NULL, result TEXT NOT NULL,
  PRIMARY KEY(owner,action)
);
CREATE TABLE IF NOT EXISTS katko42_cards (
  owner TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  card INTEGER NOT NULL, kind TEXT NOT NULL, name TEXT NOT NULL,
  copies INTEGER NOT NULL CHECK(copies>0), PRIMARY KEY(owner,card)
);
CREATE TABLE IF NOT EXISTS katko42_transfer (
  owner TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  migrated INTEGER NOT NULL, original TEXT NOT NULL, settled TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS katko42_seasons (
  owner TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  season INTEGER NOT NULL, version INTEGER NOT NULL, game TEXT NOT NULL,
  PRIMARY KEY(owner,season)
);
CREATE TABLE IF NOT EXISTS katko43_locks (
  owner TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  hero TEXT NOT NULL, ends INTEGER NOT NULL, PRIMARY KEY(owner,hero)
);
CREATE TABLE IF NOT EXISTS katko42_packs (
  owner TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK(source IN ('shop','quest','raid')),
  event TEXT NOT NULL, kind TEXT CHECK(kind IN ('Beast','Soldier')),
  created INTEGER NOT NULL, PRIMARY KEY(owner,source,event)
);
CREATE TABLE IF NOT EXISTS katko43_wallet (
  owner TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  Beast INTEGER NOT NULL CHECK(Beast>=0), Soldier INTEGER NOT NULL CHECK(Soldier>=0)
);
-- Never advance an existing season during migration.
CREATE TABLE IF NOT EXISTS katko43_season (
  singleton INTEGER PRIMARY KEY CHECK(singleton=1), number INTEGER NOT NULL CHECK(number>=1)
);
INSERT OR IGNORE INTO katko43_season(singleton,number)
  SELECT 1, COALESCE(MAX(season),1) FROM katko42_seasons;
