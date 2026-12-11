-- The video library. Rows are listed in the order they were added (rowid).
CREATE TABLE IF NOT EXISTS videos (
  id TEXT PRIMARY KEY CHECK (length(id) = 11),
  title TEXT NOT NULL, creator TEXT NOT NULL, channel TEXT NOT NULL,
  seconds INTEGER NOT NULL, section TEXT NOT NULL, lang TEXT NOT NULL, approved TEXT NOT NULL,
  thumb BLOB NOT NULL, thumb_type TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
-- Sections (the app's filter chips), in pos order. Managed from the admin page.
CREATE TABLE IF NOT EXISTS sections (id TEXT PRIMARY KEY, name TEXT NOT NULL, pos INTEGER NOT NULL);
INSERT OR IGNORE INTO sections (id, name, pos) VALUES ('form', 'Form and technique', 1), ('workouts', 'Follow-along workouts', 2),
  ('mobility', 'Warm-up, mobility and yoga', 3), ('calm', 'Breathing and calm', 4), ('food', 'Food basics', 5);
