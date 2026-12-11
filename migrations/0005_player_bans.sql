CREATE TABLE IF NOT EXISTS player_bans (
  profile_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  banned_at INTEGER NOT NULL
);
