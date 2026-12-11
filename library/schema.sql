-- The video library. Rows are listed in the order they were added (rowid).
CREATE TABLE IF NOT EXISTS videos (
  id TEXT PRIMARY KEY CHECK (length(id) = 11),
  title TEXT NOT NULL, creator TEXT NOT NULL, channel TEXT NOT NULL,
  seconds INTEGER NOT NULL, section TEXT NOT NULL, lang TEXT NOT NULL, approved TEXT NOT NULL,
  thumb BLOB NOT NULL, thumb_type TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
