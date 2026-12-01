// D1 access for studio stories. Public reads use the published-only statements
// below. Draft rows are reachable only from the signed-in editor.
export const PUBLISHED_LIST_SQL = `SELECT slug, title, summary, body_md, published_on, updated_at, created_at, status, card_key, card_alt, social_key, bitcoin_override, hero_id
  FROM blog_posts WHERE status = 'published' ORDER BY published_on DESC, slug ASC`;
export const PUBLISHED_ONE_SQL = `SELECT slug, title, summary, body_md, published_on, updated_at, created_at, status, card_key, card_alt, social_key, bitcoin_override, hero_id
  FROM blog_posts WHERE slug = ? AND status = 'published'`;

const POST_COLUMNS = `slug, title, summary, body_md, published_on, updated_at, created_at, status, card_key, card_alt, social_key, bitcoin_override, hero_id`;

export async function blogRevision(db) {
  const row = await db.prepare(`SELECT value FROM blog_meta WHERE key = 'revision'`).first();
  return String(row?.value ?? '0');
}

export async function bumpRevision(db) {
  const next = String((Number(await blogRevision(db)) || 0) + 1);
  await db.prepare(`INSERT INTO blog_meta (key, value) VALUES ('revision', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(next).run();
  return next;
}

export async function listPublished(db) {
  const { results } = await db.prepare(PUBLISHED_LIST_SQL).all();
  return results || [];
}

export async function publishedPost(db, slug) {
  return db.prepare(PUBLISHED_ONE_SQL).bind(slug).first();
}

export async function anyPost(db, slug) {
  return db.prepare(`SELECT ${POST_COLUMNS} FROM blog_posts WHERE slug = ?`).bind(slug).first();
}

export async function listAll(db) {
  const { results } = await db.prepare(`SELECT ${POST_COLUMNS} FROM blog_posts ORDER BY updated_at DESC`).all();
  return results || [];
}

export async function photosFor(db, slug) {
  const { results } = await db.prepare(`SELECT id, slug, alt, base, width, height, variants_json, created_at FROM blog_photos WHERE slug = ? ORDER BY created_at`).bind(slug).all();
  return (results || []).map(row => ({ ...row, variants: JSON.parse(row.variants_json || '[]') }));
}

export async function tablesReady(db) {
  const row = await db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'blog_posts'`).first();
  return !!row;
}
