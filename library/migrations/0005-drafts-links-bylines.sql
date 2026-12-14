-- 2026-12-14: drafts (saved but not in the app until published), link items (an article that opens another site:
-- a page, a podcast) and bylines. Existing rows stay published, text articles and unsigned.
ALTER TABLE videos ADD COLUMN draft INTEGER NOT NULL DEFAULT 0;   -- 1: only the admin sees it
ALTER TABLE articles ADD COLUMN draft INTEGER NOT NULL DEFAULT 0;
ALTER TABLE articles ADD COLUMN url TEXT;      -- an https link the app opens instead of the reader; body is '' then
ALTER TABLE articles ADD COLUMN author TEXT;   -- the byline, optional
