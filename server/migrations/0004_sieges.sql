-- Siège en coop (GDD §9.12) : le siège en cours de chaque groupe, les étapes passées, et les dégâts de chacun à chaque étape.
-- `siege` est l'heure du lancement. Les tables raids et raid_fighters ne servent plus.
CREATE TABLE sieges (
  crew TEXT PRIMARY KEY,
  siege INTEGER NOT NULL,
  number INTEGER NOT NULL,
  crowd INTEGER NOT NULL,
  starter TEXT NOT NULL
) WITHOUT ROWID;
CREATE TABLE siege_stages (
  crew TEXT NOT NULL,
  siege INTEGER NOT NULL,
  stage INTEGER NOT NULL,
  done_at INTEGER NOT NULL,
  PRIMARY KEY (crew, siege, stage)
) WITHOUT ROWID;
CREATE TABLE siege_fighters (
  crew TEXT NOT NULL,
  player TEXT NOT NULL,
  siege INTEGER NOT NULL,
  stage INTEGER NOT NULL,
  damage INTEGER NOT NULL,
  seen_at INTEGER NOT NULL,
  PRIMARY KEY (crew, siege, player, stage)
) WITHOUT ROWID;
