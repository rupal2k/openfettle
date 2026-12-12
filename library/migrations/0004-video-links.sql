-- 2026-12-12: videos from Vimeo, any https link and magnet links, not only YouTube. SQLite can't drop the old
-- CHECK (length(id) = 11), so the table is rebuilt in the same order; YouTube rows keep url NULL.
CREATE TABLE videos_new (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL, creator TEXT NOT NULL, channel TEXT NOT NULL,
  seconds INTEGER NOT NULL, section TEXT NOT NULL, lang TEXT NOT NULL, approved TEXT NOT NULL,
  thumb BLOB NOT NULL, thumb_type TEXT NOT NULL,
  featured INTEGER,
  url TEXT,       -- the link the app opens; NULL for YouTube (the app builds the watch link from the id)
  licence TEXT    -- what lets us share a magnet item (required for those); NULL otherwise
);
INSERT INTO videos_new (id, title, creator, channel, seconds, section, lang, approved, thumb, thumb_type, featured)
  SELECT id, title, creator, channel, seconds, section, lang, approved, thumb, thumb_type, featured FROM videos ORDER BY rowid;
DROP TABLE videos;
ALTER TABLE videos_new RENAME TO videos;
