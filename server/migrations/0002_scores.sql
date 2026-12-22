-- Classement entre amis. Les codes du groupe et du joueur n'y sont qu'en empreintes.
CREATE TABLE scores (
  crew TEXT NOT NULL,
  player TEXT NOT NULL,
  score TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (crew, player)
) WITHOUT ROWID;
