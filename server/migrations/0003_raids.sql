-- Combat en coop (GDD §9.12) : la dernière alerte de chaque groupe, et ceux qui y ont participé.
CREATE TABLE raids (
  crew TEXT PRIMARY KEY,
  started_at INTEGER NOT NULL,
  starter TEXT NOT NULL,
  won_at INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
CREATE TABLE raid_fighters (
  crew TEXT NOT NULL,
  player TEXT NOT NULL,
  raid INTEGER NOT NULL,
  damage INTEGER NOT NULL,
  share REAL NOT NULL,
  seen_at INTEGER NOT NULL,
  PRIMARY KEY (crew, player)
) WITHOUT ROWID;
