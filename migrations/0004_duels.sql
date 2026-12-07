CREATE TABLE duel_players (
  profile TEXT PRIMARY KEY, handle TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  wins INTEGER NOT NULL DEFAULT 0, collection INTEGER NOT NULL, power REAL NOT NULL
);
CREATE INDEX duel_players_name ON duel_players(name COLLATE NOCASE);
CREATE INDEX duel_players_wins ON duel_players(wins DESC,handle);
CREATE INDEX duel_players_collection ON duel_players(collection DESC,handle);
CREATE INDEX duel_players_power ON duel_players(power DESC,handle);
CREATE TABLE duel_matches (
  id TEXT PRIMARY KEY, sender TEXT NOT NULL, recipient TEXT NOT NULL, status TEXT NOT NULL,
  created INTEGER NOT NULL, expires INTEGER NOT NULL, summary TEXT NOT NULL, details TEXT NOT NULL
);
CREATE INDEX duels_outbox ON duel_matches(sender,created DESC);
CREATE INDEX duels_inbox ON duel_matches(recipient,created DESC);
CREATE INDEX duels_pending ON duel_matches(sender,recipient,status,expires);
CREATE TRIGGER duel_won AFTER UPDATE OF status ON duel_matches
WHEN OLD.status='pending' AND NEW.status='accepted' AND json_extract(NEW.summary,'$.winner') IN (0,1)
BEGIN
  UPDATE duel_players SET wins=wins+1 WHERE profile=CASE json_extract(NEW.summary,'$.winner')
    WHEN 0 THEN NEW.sender ELSE NEW.recipient END;
END;
