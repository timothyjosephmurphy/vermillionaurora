-- Animated versions of original paintings, shown on the painting's product page (/paintings/<slug>/).
-- One row per animation: a painting can have several versions, one of them primary.
-- Apply once to the existing tjm-catalog database (same pattern as blog-schema.sql):
--
--   npx wrangler d1 execute tjm-catalog --remote --file=catalog/d1/painting-animations-schema.sql
--
-- Seed / refresh rows with scripts/seed-painting-animations.mjs (keepers JSON -> upsert SQL).
-- Does not alter paintings, editions, images, status, meta, audit, or the blog tables.
-- The Worker treats a missing table as "no animations", so pages stay unchanged until this is applied.
CREATE TABLE IF NOT EXISTS painting_animations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_slug TEXT NOT NULL,        -- public painting slug, the /paintings/<product_slug>/ path (e.g. painting-354)
  archive_slug TEXT,                 -- catalog id / archive slug (e.g. archived-painting-354)
  title TEXT,
  video_url TEXT NOT NULL,           -- https://img.tjm.art/animations/... (R2 tjm-images)
  poster_url TEXT,                   -- https://img.tjm.art/animations/... poster image
  service TEXT,                      -- generation service
  model TEXT,                        -- generation model
  created TEXT,                      -- when the animation was made
  prompt TEXT,
  duration_s REAL,
  width INTEGER,
  height INTEGER,
  notes TEXT,
  is_primary INTEGER NOT NULL DEFAULT 0, -- 1 = the version shown first on the product page
  sort_order INTEGER NOT NULL DEFAULT 0  -- order of the versions strip (primary is 0)
);
CREATE INDEX IF NOT EXISTS painting_animations_product ON painting_animations(product_slug);
CREATE INDEX IF NOT EXISTS painting_animations_archive ON painting_animations(archive_slug);
CREATE UNIQUE INDEX IF NOT EXISTS painting_animations_video ON painting_animations(product_slug, video_url);
