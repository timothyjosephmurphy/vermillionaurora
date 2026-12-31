import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import {
  animationBlock, animationKeys, animationPageSlug, clearAnimationCache, insertAnimation, orderVersions, withPaintingAnimation,
} from '../worker/painting-animations.mjs';
import siteWorker from '../worker/site.mjs';

const SCHEMA = fs.readFileSync('catalog/d1/painting-animations-schema.sql', 'utf8');
const PAGE = fs.readFileSync(new URL('./fixtures/painting-354.html', import.meta.url), 'utf8');

function d1(seed = '') {
  const db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);
  if (seed) db.exec(seed);
  return {
    prepare(sql) {
      const state = { params: [] };
      const api = {
        bind(...args) { state.params = args; return api; },
        async first() { return db.prepare(sql).get(...state.params) ?? null; },
        async all() { return { results: db.prepare(sql).all(...state.params) }; },
      };
      return api;
    },
  };
}
const failing = { prepare() { return { bind() { return this; }, async all() { throw new Error('no such table: painting_animations'); } }; } };

const V = (slug, n, primary, order, archive = null) =>
  `INSERT INTO painting_animations (product_slug, archive_slug, title, video_url, poster_url, width, height, is_primary, sort_order) VALUES ('${slug}', ${archive ? `'${archive}'` : 'NULL'}, 'Painting', 'https://img.tjm.art/animations/${slug}-${n}.mp4', 'https://img.tjm.art/animations/${slug}-${n}-poster.webp', 534, 729, ${primary}, ${order});`;

const htmlResponse = (body = PAGE) => new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'ETag': '"abc"' } });

test('schema: one row per animation, product_slug indexed and not unique, primary and sort order', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);
  const cols = db.prepare('PRAGMA table_info(painting_animations)').all().map(c => c.name);
  for (const c of ['product_slug', 'archive_slug', 'title', 'video_url', 'poster_url', 'service', 'model', 'created', 'prompt', 'duration_s', 'width', 'height', 'notes', 'is_primary', 'sort_order']) assert.ok(cols.includes(c), c);
  db.exec(V('painting-354', 1, 1, 0) + V('painting-354', 2, 0, 1));
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM painting_animations').get().n, 2);
  const idx = db.prepare("SELECT name, \"unique\" AS u FROM pragma_index_list('painting_animations')").all();
  assert.ok(idx.some(i => i.name === 'painting_animations_product' && !i.u));
});

test('page slug detection and keys include the archive slug', () => {
  assert.equal(animationPageSlug('/paintings/painting-354/'), 'painting-354');
  assert.equal(animationPageSlug('/paintings/painting-354'), 'painting-354');
  assert.equal(animationPageSlug('/gallery/'), null);
  assert.equal(animationPageSlug('/paintings/'), null);
  const keys = animationKeys('painting-354');
  assert.ok(keys.includes('painting-354') && keys.includes('archived-painting-354'));
});

test('versions order: primary first, then sort_order; non-R2 URLs dropped', () => {
  const rows = orderVersions([
    { id: 3, video_url: 'https://img.tjm.art/animations/c.mp4', is_primary: 0, sort_order: 2 },
    { id: 2, video_url: 'https://img.tjm.art/animations/b.mp4', is_primary: 0, sort_order: 1 },
    { id: 1, video_url: 'https://img.tjm.art/animations/a.mp4', is_primary: 1, sort_order: 0 },
    { id: 4, video_url: 'https://evil.example/x.mp4', is_primary: 0, sort_order: 3 },
  ]);
  assert.deepEqual(rows.map(r => r.id), [1, 2, 3]);
});

test('single version: video under the still, no versions strip, lazy and muted', () => {
  const block = animationBlock([{ id: 1, video_url: 'https://img.tjm.art/animations/a.mp4', poster_url: 'https://img.tjm.art/animations/a.webp', width: 534, height: 729, is_primary: 1 }], 'Painting #354');
  assert.match(block, /<video[^>]*muted loop playsinline preload="none"/);
  assert.match(block, /data-src="https:\/\/img\.tjm\.art\/animations\/a\.mp4"/);
  assert.doesNotMatch(block, /<video[^>]*\ssrc=/);
  assert.doesNotMatch(block, /autoplay/);
  assert.doesNotMatch(block, /<ul class="painting-animation-strip"/);
  assert.match(block, /prefers-reduced-motion/);
  assert.match(block, /IntersectionObserver/);
  const out = insertAnimation(PAGE, block);
  const still = out.indexOf('class="product-figure"');
  const anim = out.indexOf('data-painting-animation');
  const media = out.indexOf('<div class="product-media"');
  assert.ok(media < still && still < anim, 'animation comes after the still painting');
  assert.ok(anim < out.indexOf('<dialog'), 'animation stays inside the media column');
  assert.match(out, /fetchpriority="high"/, 'still painting keeps its LCP priority');
  assert.equal(insertAnimation(out, block), out, 'not injected twice');
});

test('several versions: primary shown, poster strip of buttons, keyboard reachable', () => {
  const block = animationBlock([
    { id: 2, video_url: 'https://img.tjm.art/animations/b.mp4', poster_url: 'https://img.tjm.art/animations/b.webp', is_primary: 0, sort_order: 1 },
    { id: 1, video_url: 'https://img.tjm.art/animations/a.mp4', poster_url: 'https://img.tjm.art/animations/a.webp', is_primary: 1, sort_order: 0 },
    { id: 3, video_url: 'https://img.tjm.art/animations/c.mp4', poster_url: 'https://img.tjm.art/animations/c.webp', is_primary: 0, sort_order: 2 },
  ], 'Painting #354');
  assert.match(block, /data-src="https:\/\/img\.tjm\.art\/animations\/a\.mp4"/);
  assert.match(block, /<p class="painting-animation-versions-label"[^>]*>Animations rendered from the original painting<\/p>/);
  assert.match(block, /<\/video><p class="painting-animation-caption">Animation rendered from the original painting<\/p>/);
  assert.match(block, /aria-label="Show animation 2 of 3"/);
  assert.match(block, /aria-label="Animation rendered from the original painting: Painting #354"/);
  const buttons = block.match(/<button type="button" class="painting-animation-thumb"[^>]*>/g);
  assert.equal(buttons.length, 3);
  assert.match(buttons[0], /aria-pressed="true"/);
  assert.match(buttons[0], /a\.mp4/);
  assert.match(buttons[1], /aria-pressed="false"/);
});

test('worker adds the animation on a painting page with rows, matched by archive slug too', async () => {
  clearAnimationCache();
  const env = { CATALOG_DB: d1(V('other-slug', 1, 1, 0, 'archived-painting-354') + V('other-slug', 2, 0, 1, 'archived-painting-354')) };
  const res = await withPaintingAnimation(htmlResponse(), new Request('https://tjm.art/paintings/painting-354/'), env);
  const html = await res.text();
  assert.match(html, /data-painting-animation/);
  assert.equal((html.match(/class="painting-animation-thumb"/g) || []).length, 2);
  assert.equal(res.headers.get('ETag'), null);
});

test('pages without rows, D1 errors, a missing table, and other pages are unchanged', async () => {
  clearAnimationCache();
  const req = new Request('https://tjm.art/paintings/painting-354/');
  for (const env of [{ CATALOG_DB: d1() }, { CATALOG_DB: failing }, {}]) {
    const res = await withPaintingAnimation(htmlResponse(), req, env);
    assert.equal(await res.text(), PAGE);
  }
  const env = { CATALOG_DB: d1(V('painting-354', 1, 1, 0)) };
  const gallery = await withPaintingAnimation(htmlResponse('<html>gallery</html>'), new Request('https://tjm.art/gallery/'), env);
  assert.equal(await gallery.text(), '<html>gallery</html>');
});

test('site worker injects on the preview host as well as tjm.art', async () => {
  clearAnimationCache();
  const env = {
    PRIMARY_HOST: 'tjm.art', LEGACY_REDIRECT: 'false',
    ASSETS: { fetch: async () => htmlResponse() },
    CATALOG_DB: Object.assign(d1(V('painting-354', 1, 1, 0)), { batch: async () => { throw new Error('catalog down'); } }),
  };
  for (const host of ['https://tjm.art', 'https://branch-vermillionaurora.timothyjosephmurphy.workers.dev']) {
    const res = await siteWorker.fetch(new Request(`${host}/paintings/painting-354/`), env, { waitUntil() {} });
    assert.match(await res.text(), /data-painting-animation/, host);
  }
});

test('seed script maps archive slugs, orders primary then versions, and rejects foreign media', () => {
  const dir = fs.mkdtempSync('/tmp/anim-seed-');
  const input = `${dir}/keepers.json`;
  fs.writeFileSync(input, JSON.stringify({ paintings: [
    { archive_slug: 'archived-painting-354', title: 'Painting #354', primary: { video_url: 'https://img.tjm.art/animations/p.mp4', poster_url: 'https://img.tjm.art/animations/p.webp' },
      versions: [{ video_url: 'https://img.tjm.art/animations/v1.mp4' }, { video_url: 'https://example.com/x.mp4' }, { video_url: 'https://img.tjm.art/animations/v2.mp4' }] },
    { slug: 'archived-painting-1', video_url: 'https://img.tjm.art/animations/a1.mp4' },
    { slug: 'no-such-painting' },
  ] }));
  const r = spawnSync(process.execPath, ['scripts/seed-painting-animations.mjs', input], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const sql = r.stdout;
  assert.match(sql, /DELETE FROM painting_animations WHERE product_slug = 'painting-354';/);
  const inserts = sql.split('\n').filter(l => l.startsWith('INSERT') && l.includes("'painting-354'"));
  assert.equal(inserts.length, 3);
  assert.match(inserts[0], /p\.mp4.* 1, 0\);$/);
  assert.match(inserts[1], /v1\.mp4.* 0, 1\);$/);
  assert.match(inserts[2], /v2\.mp4.* 0, 2\);$/);
  assert.doesNotMatch(sql, /example\.com/);
  assert.match(sql, /'rainier-from-denny-blaine-at-sunrise-i', 'archived-painting-1'/);
  const summary = JSON.parse(r.stderr.trim().split('\n').pop());
  assert.deepEqual(summary.unmapped, ['no-such-painting']);
  assert.equal(summary.rows, 4);
  const db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);
  db.exec(sql);
  db.exec(sql); // re-running refreshes rather than duplicating
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM painting_animations').get().n, 4);
});

test('seed script reads the keepers list, maps dates and stores provenance in notes, ignoring excluded lists', () => {
  const dir = fs.mkdtempSync('/tmp/anim-keepers-');
  const input = `${dir}/keepers.json`;
  const anim = (n, extra = {}) => ({ video_url: `https://img.tjm.art/painting-animations/v1/${n}.mp4`, poster_url: `https://img.tjm.art/painting-animations/v1/${n}-poster.jpg`, service: 'Grok Imagine', model: 'm', date: '2026-12-30', prompt: null, duration_s: 6, width: 720, height: 960, source_ledger: '/workspace/painting-animations/batch9/clips.json', md5: 'abc', ...extra });
  fs.writeFileSync(input, JSON.stringify({
    pending_excluded: [{ archive_slug: 'archived-painting-1', public_slug: 'rainier-from-denny-blaine-at-sunrise-i', primary: anim('excluded') }],
    keepers: [{ public_slug: 'painting-354', archive_slug: 'archived-painting-354', title: 'Painting #354', primary: anim('p', { note: "TJ's pick" }), versions: [anim('v1', { version_note: 'earlier cut' })] }],
    not_listed_composites: [{ archive_slug: 'archived-painting-15', primary: anim('composite') }],
  }));
  const r = spawnSync(process.execPath, ['scripts/seed-painting-animations.mjs', input], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);
  db.exec(r.stdout);
  db.exec(r.stdout);
  const rows = db.prepare('SELECT product_slug, video_url, created, prompt, notes, is_primary, sort_order FROM painting_animations ORDER BY sort_order').all();
  assert.equal(rows.length, 2);
  assert.deepEqual({ ...rows[0] }, { product_slug: 'painting-354', video_url: 'https://img.tjm.art/painting-animations/v1/p.mp4', created: '2026-12-30', prompt: null, notes: "TJ's pick | source_ledger: batch9/clips.json | md5: abc", is_primary: 1, sort_order: 0 });
  assert.equal(rows[1].notes, 'earlier cut | source_ledger: batch9/clips.json | md5: abc');
  assert.equal(rows[1].is_primary, 0);
  assert.doesNotMatch(r.stdout, /excluded\.mp4|composite\.mp4/);
});
