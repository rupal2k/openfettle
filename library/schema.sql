-- The library, for a new database (hosts start here). An existing one is upgraded with migrations/.
-- The video library. Rows are listed in the order they were added (rowid).
CREATE TABLE IF NOT EXISTS videos (
  id TEXT PRIMARY KEY,   -- YouTube id, vimeo-<n> or file-<hex> (src/sources.js)
  title TEXT NOT NULL, creator TEXT NOT NULL, channel TEXT NOT NULL,
  seconds INTEGER NOT NULL, section TEXT NOT NULL, lang TEXT NOT NULL, approved TEXT NOT NULL,
  thumb BLOB NOT NULL, thumb_type TEXT NOT NULL,
  featured INTEGER,  -- 1-10: position in the Featured row; NULL when not featured
  url TEXT,          -- the link the app opens; NULL for YouTube
  licence TEXT,      -- what lets us share a magnet item (required for those)
  draft INTEGER NOT NULL DEFAULT 0   -- 1: saved, but only the admin sees it (migrations/0005)
);
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
-- Sections (the app's filter chips), in pos order. Managed from the admin page.
CREATE TABLE IF NOT EXISTS sections (id TEXT PRIMARY KEY, name TEXT NOT NULL, pos INTEGER NOT NULL);
INSERT OR IGNORE INTO sections (id, name, pos) VALUES ('form', 'Form and technique', 1), ('workouts', 'Follow-along workouts', 2),
  ('mobility', 'Warm-up, mobility and yoga', 3), ('calm', 'Breathing and calm', 4), ('food', 'Food basics', 5);
CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, summary TEXT NOT NULL, body TEXT NOT NULL,
  section TEXT NOT NULL, lang TEXT NOT NULL, minutes INTEGER NOT NULL, featured INTEGER,
  approved TEXT NOT NULL, updated TEXT NOT NULL,
  thumb BLOB, thumb_type TEXT, thumb_v INTEGER,  -- optional picture (migrations/0003)
  draft INTEGER NOT NULL DEFAULT 0, url TEXT, author TEXT   -- draft, link item (body ''), byline (migrations/0005)
);
CREATE TABLE IF NOT EXISTS quizzes (
  kind TEXT NOT NULL CHECK (kind IN ('video', 'article')), item_id TEXT NOT NULL,
  questions TEXT NOT NULL, updated TEXT NOT NULL, PRIMARY KEY (kind, item_id)
);
