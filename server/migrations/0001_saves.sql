-- Une ligne par partie. `id` est l'empreinte du code du joueur : le code lui-même n'est jamais enregistré.
CREATE TABLE saves (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  rev INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) WITHOUT ROWID;
