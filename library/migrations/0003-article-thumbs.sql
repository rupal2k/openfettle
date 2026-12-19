-- 2026-12-12: an optional picture per article, served at /athumbs/<id>-<thumb_v>.webp
-- (thumb_v changes with every new picture, so a phone never keeps an old one from its cache)
ALTER TABLE articles ADD COLUMN thumb BLOB;
ALTER TABLE articles ADD COLUMN thumb_type TEXT;
ALTER TABLE articles ADD COLUMN thumb_v INTEGER;
