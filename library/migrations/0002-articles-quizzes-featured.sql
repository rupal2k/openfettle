-- 2026-12-11: articles, quizzes, featured order. Run once on a database made from the first schema.sql
-- (npx wrangler d1 execute openfettle-library --remote --file migrations/0002-articles-quizzes-featured.sql)
ALTER TABLE videos ADD COLUMN featured INTEGER;
CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, summary TEXT NOT NULL, body TEXT NOT NULL,
  section TEXT NOT NULL, lang TEXT NOT NULL, minutes INTEGER NOT NULL, featured INTEGER,
  approved TEXT NOT NULL, updated TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS quizzes (
  kind TEXT NOT NULL CHECK (kind IN ('video', 'article')), item_id TEXT NOT NULL,
  questions TEXT NOT NULL, updated TEXT NOT NULL, PRIMARY KEY (kind, item_id)
);
