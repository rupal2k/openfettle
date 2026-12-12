-- 2026-12-11: sections managed in the admin. Run once on a database made before sections existed.
CREATE TABLE IF NOT EXISTS sections (id TEXT PRIMARY KEY, name TEXT NOT NULL, pos INTEGER NOT NULL);
INSERT OR IGNORE INTO sections (id, name, pos) VALUES ('form', 'Form and technique', 1), ('workouts', 'Follow-along workouts', 2),
  ('mobility', 'Warm-up, mobility and yoga', 3), ('calm', 'Breathing and calm', 4), ('food', 'Food basics', 5);
