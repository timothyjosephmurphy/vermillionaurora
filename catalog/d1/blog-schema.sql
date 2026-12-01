-- Stories written in /blog-admin/. Apply once to the existing tjm-catalog database.
-- Existing module-built posts stay static files and are not copied here.
-- Does not alter paintings, editions, images, status, meta, or audit.
--
--   npx wrangler d1 execute tjm-catalog --remote --file=catalog/d1/blog-schema.sql
CREATE TABLE IF NOT EXISTS blog_posts (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  body_md TEXT NOT NULL DEFAULT '',
  published_on TEXT,                 -- YYYY-MM-DD. Null until the first Publish.
  updated_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft', -- draft | published. Nothing is published until Publish.
  card_key TEXT,                     -- R2 key of the index-card WebP, under blog/<slug>/
  card_alt TEXT NOT NULL DEFAULT '',
  social_key TEXT,                   -- R2 key of the 1200x630 share JPEG, under blog/<slug>/
  bitcoin_override INTEGER NOT NULL DEFAULT 0, -- 1 = TJ marked this post as not about his art, prints, or books
  hero_id TEXT
);
CREATE TABLE IF NOT EXISTS blog_photos (
  id TEXT NOT NULL,                  -- 10 hex chars, also the file hash prefix
  slug TEXT NOT NULL,
  alt TEXT NOT NULL DEFAULT '',
  base TEXT NOT NULL,                -- filename stem used in the R2 key
  width INTEGER NOT NULL,            -- source width
  height INTEGER NOT NULL,
  variants_json TEXT NOT NULL,       -- [{key, width, height}]
  created_at TEXT NOT NULL,
  PRIMARY KEY (slug, id)
);
CREATE TABLE IF NOT EXISTS blog_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT OR IGNORE INTO blog_meta (key, value) VALUES ('revision', '0');
CREATE TABLE IF NOT EXISTS blog_login (
  ip_hash TEXT PRIMARY KEY,
  fails INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);
