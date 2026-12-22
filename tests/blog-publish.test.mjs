import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../worker/site.mjs';
import { blogAdmin, PAGE } from '../worker/blog-admin.mjs';
import { noteLoginFail } from '../worker/blog-auth.mjs';
import { blogPathKind, blogResponse, blogCacheUrl } from '../worker/blog-pages.mjs';
import { renderMarkdown, videoFigure } from '../worker/blog-markdown.mjs';
import { jpegSize, photoKey, variantWidths } from '../worker/blog-images.mjs';
import { mergeIndexHtml, publishProblems, renderStory } from '../worker/blog-render.mjs';
import { PUBLISHED_LIST_SQL, PUBLISHED_ONE_SQL, listPublished, publishedPost } from '../worker/blog-store.mjs';
import { posts } from '../src/content/blog/posts/index.mjs';
import { STATIC_BLOG_SLUGS } from '../src/content/blog/static-slugs.mjs';

const SCHEMA = fs.readFileSync('catalog/d1/blog-schema.sql', 'utf8');
const INDEX = `<!doctype html><html><body><section id="journal-entries" class="journal-entries">
<article class="journal-entry" data-static-story>
<header><h2><a href="/blog/the-black-bomber/">The Black Bomber</a></h2><time datetime="2026-12-01">December 1, 2026</time></header>
<div class="journal-card-image"><img src="https://img.tjm.art/social/the-black-bomber.jpg" alt="A motorcycle"></div>
<div class="journal-copy"><p>A static story that stays a file.</p><p class="journal-more">Read the story →</p></div>
</article>
</section></body></html>`;
const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://tjm.art/blog/</loc><lastmod>2026-12-01</lastmod></url>
  <url><loc>https://tjm.art/blog/the-black-bomber/</loc><lastmod>2026-12-01</lastmod></url>
</urlset>
`;

function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);
  return {
    prepare(sql) {
      const state = { params: [] };
      const api = {
        bind(...args) { state.params = args; return api; },
        async first() { return db.prepare(sql).get(...state.params) ?? null; },
        async all() { return { results: db.prepare(sql).all(...state.params) }; },
        async run() { db.prepare(sql).run(...state.params); return { success: true }; },
      };
      return api;
    },
  };
}

function bucket() {
  const objects = new Map();
  return {
    objects,
    async put(key, body) { objects.set(key, body); },
    async get(key) {
      const body = objects.get(key);
      if (!body) return null;
      return { arrayBuffer: async () => body.slice(0) };
    },
    async head(key) { return objects.has(key) ? { key } : null; },
  };
}

function assets(files) {
  return { async fetch(request) {
    const path = new URL(request.url).pathname;
    const body = files[path];
    if (body == null) return new Response('missing', { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
    const type = path.endsWith('.xml') ? 'application/xml; charset=utf-8' : 'text/html; charset=utf-8';
    return new Response(body, { status: 200, headers: { 'content-type': type } });
  } };
}

function env(extra = {}) {
  return {
    CATALOG_DB: d1(),
    IMAGES: bucket(),
    BLOG_ADMIN_PASSWORD: 'test-secret',
    PRIMARY_HOST: 'tjm.art',
    ASSETS: assets({ '/blog/': INDEX, '/blog/feed.xml': '<rss>static</rss>', '/blog/atom.xml': '<feed>static</feed>', '/sitemap.xml': SITEMAP, '/blog/the-black-bomber/': 'STATIC-POST', '/blog/article.css': 'body{}' }),
    ...extra,
  };
}

const origin = { Origin: 'https://tjm.art' };
function call(path, env, { method = 'GET', json, body, headers = {}, cookie } = {}) {
  const head = { ...origin, ...headers };
  if (json) head['Content-Type'] = 'application/json';
  if (cookie) head.Cookie = cookie;
  return blogAdmin(new Request('https://tjm.art' + path, { method, headers: head, body: json ? JSON.stringify(json) : body }), env);
}

async function signIn(env, ip = '203.0.113.10') {
  const res = await call('/blog-admin/api/login', env, { method: 'POST', json: { password: 'test-secret' }, headers: { 'CF-Connecting-IP': ip } });
  assert.equal(res.status, 200, await res.clone().text());
  const cookie = res.headers.get('set-cookie');
  assert.match(cookie, /__Host-blog-admin=/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Strict/);
  return cookie.split(';')[0];
}

function webp(text = 'webp-bytes') {
  const data = new TextEncoder().encode(text.padEnd(120, '.'));
  const buf = new Uint8Array(12 + data.length);
  buf.set([0x52, 0x49, 0x46, 0x46, data.length & 255, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  buf.set(data, 12);
  return buf.buffer;
}

function jpeg(width, height) {
  const bytes = [0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, (height >> 8) & 255, height & 255, (width >> 8) & 255, width & 255, 0x03, 0x01, 0x11, 0x00, 0x02, 0x11, 0x00, 0x03, 0x11, 0x00, 0xff, 0xd9];
  return new Uint8Array(bytes).buffer;
}

const PHOTO = { id: 'abcdef1234', alt: 'A fake red square', base: 'red-square', width: 4, height: 3, variants: [
  { key: 'blog/test-canvas/red-square-abcdef1234-4.webp', width: 4, height: 3 },
] };

test('static story slugs match the module registry and stay out of the editor', () => {
  assert.deepEqual([...STATIC_BLOG_SLUGS].sort(), posts.map(post => post.slug).sort());
  assert.equal(blogPathKind('/blog/the-black-bomber/'), 'static');
  assert.equal(blogPathKind('/blog/not-a-file-yet/'), 'post');
  assert.equal(blogPathKind('/blog/article.css'), 'static');
  assert.equal(blogPathKind('/blog/feed.xml'), 'rss');
  assert.equal(blogPathKind('/sitemap.xml'), 'sitemap');
  assert.match(PUBLISHED_LIST_SQL, /status = 'published'/);
  assert.match(PUBLISHED_ONE_SQL, /status = 'published'/);
  assert.doesNotMatch(PUBLISHED_LIST_SQL, /draft/);
});

test('markdown keeps script and javascript links out of the HTML', () => {
  const html = renderMarkdown('<script>alert(1)</script>\n\n[click](javascript:alert(1))\n\n![x](photo:abcdef1234)\n\nYou can pay with Bitcoin.', [ { ...PHOTO, slug: 'test-canvas' } ]);
  assert.doesNotMatch(html, /<script|javascript:/i);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /<p class="pay-bitcoin"><strong>You can pay with Bitcoin\.<\/strong><\/p>/);
  assert.match(html, /src="https:\/\/img\.tjm\.art\/blog\/test-canvas\/red-square-abcdef1234-4\.webp"/);
});

test('a rendered story uses the article shell, signup, and BlogPosting tags', () => {
  const post = { slug: 'test-canvas', title: 'Test canvas', summary: 'Not a real painting.', body_md: 'A paragraph.\n\n![A fake red square](photo:abcdef1234)\n\nYou can pay with Bitcoin.', published_on: '2026-12-01', updated_at: '2026-12-01T00:00:00.000Z', card_key: 'blog/test-canvas/red-square-abcdef1234-4.webp', social_key: 'blog/test-canvas/social.jpg', card_alt: 'A fake red square', status: 'published' };
  const html = renderStory(post, [{ ...PHOTO, slug: 'test-canvas' }]);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html, /action="\/newsletter\/subscribe"/);
  assert.match(html, /name="theme-color" content="#fff"/);
  assert.match(html, /--paper:#fff/);
  assert.match(html, /background:#fff/);
  assert.match(html, /property="og:image" content="https:\/\/img\.tjm\.art\/blog\/test-canvas\/social\.jpg/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.match(html, /property="article:published_time" content="2026-12-01"/);
  assert.match(html, /"@type":"BlogPosting"/);
  assert.match(html, /Skip to content/);
  assert.match(html, /rel="icon"/);
  const photos = [{ ...PHOTO, slug: 'test-canvas' }];
  const noPay = 'A paragraph.\n\n![A fake red square](photo:abcdef1234)';
  assert.equal(publishProblems(post, photos).length, 0);
  assert.equal(publishProblems({ ...post, body_md: noPay, bitcoin_override: 0 }, photos).length, 0);
});

test('published queries hide drafts, and the index, feeds, and sitemap do too', async () => {
  const live = env();
  const db = live.CATALOG_DB;
  const now = '2026-12-02T00:00:00.000Z';
  await db.prepare(`INSERT INTO blog_posts (slug, title, summary, body_md, published_on, updated_at, created_at, status, card_key, card_alt, social_key, bitcoin_override, hero_id)
    VALUES ('secret-draft', 'DRAFT SECRET TITLE', 'hidden', 'no', '2026-12-02', ?, ?, 'draft', 'blog/secret-draft/a.webp', 'x', 'blog/secret-draft/social.jpg', 0, NULL)`).bind(now, now).run();
  await db.prepare(`INSERT INTO blog_posts (slug, title, summary, body_md, published_on, updated_at, created_at, status, card_key, card_alt, social_key, bitcoin_override, hero_id)
    VALUES ('test-canvas', 'Test canvas', 'Not a real painting.', 'A paragraph.', '2026-12-02', ?, ?, 'published', 'blog/test-canvas/red.webp', 'A fake red square', 'blog/test-canvas/social.jpg', 1, NULL)`).bind(now, now).run();
  const rows = await listPublished(db);
  assert.deepEqual(rows.map(row => row.slug), ['test-canvas']);
  assert.equal(await publishedPost(db, 'secret-draft'), null);
  assert.equal((await publishedPost(db, 'test-canvas')).title, 'Test canvas');
  const index = await blogResponse(new Request('https://tjm.art/blog/'), live);
  const indexHtml = await index.text();
  assert.match(indexHtml, /Test canvas/);
  assert.doesNotMatch(indexHtml, /DRAFT SECRET TITLE/);
  assert.match(indexHtml, /The Black Bomber/);
  const feed = await (await blogResponse(new Request('https://tjm.art/blog/feed.xml'), live)).text();
  const atom = await (await blogResponse(new Request('https://tjm.art/blog/atom.xml'), live)).text();
  const sitemap = await (await blogResponse(new Request('https://tjm.art/sitemap.xml'), live)).text();
  for (const body of [feed, atom, sitemap]) {
    assert.match(body, /test-canvas/);
    assert.doesNotMatch(body, /secret-draft|DRAFT SECRET TITLE/);
  }
  const hidden = await blogResponse(new Request('https://tjm.art/blog/secret-draft/'), live);
  assert.equal(hidden.status, 404);
  assert.doesNotMatch(await hidden.text(), /DRAFT SECRET TITLE/);
  const preview = await blogResponse(new Request('https://tjm.art/blog/secret-draft/?preview=1'), live);
  assert.equal(preview.status, 404);
});

test('preview is noindex for a signed-in request and a publish failure stays a draft', async () => {
  const live = env();
  const cookie = await signIn(live);
  const saved = await call('/blog-admin/api/save', live, { method: 'POST', cookie, json: { slug: 'test-canvas', title: 'Test canvas', summary: 'Not a real painting.', body: 'Just words.', date: '2026-12-02', bitcoinOverride: false } });
  assert.equal(saved.status, 200, await saved.clone().text());
  const denied = await call('/blog-admin/api/publish', live, { method: 'POST', cookie, json: { slug: 'test-canvas' } });
  assert.equal(denied.status, 400);
  assert.match((await denied.json()).error, /Bitcoin|photo|share|card/i);
  const still = await listPublished(live.CATALOG_DB);
  assert.equal(still.length, 0);
  await live.CATALOG_DB.prepare(`UPDATE blog_posts SET body_md=?, card_key=?, card_alt=?, social_key=?, bitcoin_override=0 WHERE slug='test-canvas'`).bind('A paragraph.\n\n![A fake red square](photo:abcdef1234)\n\nYou can pay with Bitcoin.', PHOTO.variants[0].key, 'A fake red square', 'blog/test-canvas/social.jpg').run();
  await live.CATALOG_DB.prepare(`INSERT INTO blog_photos (id, slug, alt, base, width, height, variants_json, created_at) VALUES ('abcdef1234', 'test-canvas', 'A fake red square', 'red-square', 4, 3, ?, '2026-12-02')`).bind(JSON.stringify(PHOTO.variants)).run();
  const preview = await blogResponse(new Request('https://tjm.art/blog/test-canvas/?preview=1', { headers: { Cookie: cookie } }), live);
  assert.equal(preview.status, 200);
  assert.match(preview.headers.get('x-robots-tag'), /noindex/);
  assert.match(await preview.text(), /noindex/);
  const index = await (await blogResponse(new Request('https://tjm.art/blog/'), live)).text();
  assert.doesNotMatch(index, /Test canvas/);
  const published = await call('/blog-admin/api/publish', live, { method: 'POST', cookie, json: { slug: 'test-canvas' } });
  assert.equal(published.status, 200, await published.clone().text());
  const page = await blogResponse(new Request('https://tjm.art/blog/test-canvas/'), live);
  const html = await page.text();
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('x-robots-tag'), null);
  assert.match(html, /You can pay with Bitcoin/);
  assert.match(html, /"@type":"BlogPosting"/);
  const after = await (await blogResponse(new Request('https://tjm.art/blog/'), live)).text();
  assert.match(after, /Test canvas/);
  const off = await call('/blog-admin/api/unpublish', live, { method: 'POST', cookie, json: { slug: 'test-canvas' } });
  assert.equal(off.status, 200);
  const gone = await blogResponse(new Request('https://tjm.art/blog/test-canvas/'), live);
  assert.equal(gone.status, 404);
  assert.doesNotMatch(await (await blogResponse(new Request('https://tjm.art/blog/'), live)).text(), /Test canvas/);
});

test('slashless /blog redirects to /blog/ and leaves the editor alone', async () => {
  const live = env();
  const moved = await blogResponse(new Request('https://tjm.art/blog?utm=weekly'), live);
  assert.equal(moved.status, 307);
  assert.equal(moved.headers.get('Location'), 'https://tjm.art/blog/?utm=weekly');
  const head = await blogResponse(new Request('https://tjm.art/blog', { method: 'HEAD' }), live);
  assert.equal(head.status, 307);
  assert.equal(head.headers.get('Location'), 'https://tjm.art/blog/');
  const index = await blogResponse(new Request('https://tjm.art/blog/'), live);
  assert.equal(index.status, 200);
  assert.match(await index.text(), /The Black Bomber/);
  const admin = await blogResponse(new Request('https://tjm.art/blog-admin'), live);
  assert.equal(admin.status, 200);
  assert.match(await admin.text(), /noindex/);
  const adminSlash = await blogResponse(new Request('https://tjm.art/blog-admin/'), live);
  assert.equal(adminSlash.status, 200);
  const viaWorker = await worker.fetch(new Request('https://tjm.art/blog?ref=nav'), live);
  assert.equal(viaWorker.status, 307);
  assert.equal(viaWorker.headers.get('Location'), 'https://tjm.art/blog/?ref=nav');
});

test('a static story and a D1 failure do not read or depend on the database', async () => {
  let reads = 0;
  const live = env({ CATALOG_DB: { prepare() { reads += 1; throw Error('down'); } } });
  const post = await worker.fetch(new Request('https://tjm.art/blog/the-black-bomber/'), live);
  assert.equal(await post.text(), 'STATIC-POST');
  assert.equal(reads, 0);
  const css = await blogResponse(new Request('https://tjm.art/blog/article.css'), live);
  assert.equal(await css.text(), 'body{}');
  assert.equal(reads, 0);
  const index = await blogResponse(new Request('https://tjm.art/blog/'), live);
  assert.equal(index.status, 200);
  assert.match(await index.text(), /The Black Bomber/);
  assert.ok(reads > 0);
});

test('the editor refuses to run without its secret, rate-limits bad passwords, and will not overwrite a photo', async () => {
  const page = await blogAdmin(new Request('https://tjm.art/blog-admin'), env());
  assert.match(await page.text(), /noindex/);
  assert.match(page.headers.get('x-robots-tag'), /noindex/);
  const bare = env({ BLOG_ADMIN_PASSWORD: '' });
  const refused = await call('/blog-admin/api/login', bare, { method: 'POST', json: { password: 'anything' } });
  assert.equal(refused.status, 503);
  assert.match((await refused.json()).error, /BLOG_ADMIN_PASSWORD/);
  const live = env();
  const bad = await call('/blog-admin/api/login', live, { method: 'POST', json: { password: 'nope' }, headers: { 'CF-Connecting-IP': '203.0.113.20' } });
  assert.equal(bad.status, 403);
  for (let i = 0; i < 8; i++) await noteLoginFail(live.CATALOG_DB, '203.0.113.21');
  const locked = await call('/blog-admin/api/login', live, { method: 'POST', json: { password: 'test-secret' }, headers: { 'CF-Connecting-IP': '203.0.113.21' } });
  assert.equal(locked.status, 429);
  const foreign = await call('/blog-admin/api/save', live, { method: 'POST', json: { slug: 'x', title: 'X' }, headers: { Origin: 'https://evil.test' } });
  assert.equal(foreign.status, 403);
  const cookie = await signIn(live, '203.0.113.22');
  const taken = await call('/blog-admin/api/save', live, { method: 'POST', cookie, json: { slug: 'the-black-bomber', title: 'Nope', summary: 'x', body: '', date: '2026-12-02' } });
  assert.equal(taken.status, 400);
  await call('/blog-admin/api/save', live, { method: 'POST', cookie, json: { slug: 'test-canvas', title: 'Test canvas', summary: 'Not a real painting.', body: 'Words.', date: '2026-12-02' } });
  const key = photoKey('test-canvas', 'red-square', 'abcdef1234', 4);
  const put = (bytes, replace) => call('/blog-admin/api/photo?slug=test-canvas&id=abcdef1234&base=red-square&width=4&sw=4&sh=3' + (replace ? '&replace=1' : ''), live, { method: 'PUT', cookie, body: bytes, headers: { 'Content-Type': 'image/webp' } });
  assert.equal((await put(webp('one'))).status, 200);
  const clash = await put(webp('two'));
  assert.equal(clash.status, 409);
  assert.equal((await put(webp('two'), true)).status, 200);
  const badKey = await call('/blog-admin/api/photo?slug=../display&id=abcdef1234&base=red-square&width=4&sw=4&sh=3', live, { method: 'PUT', cookie, body: webp('x'), headers: { 'Content-Type': 'image/webp' } });
  assert.equal(badKey.status, 400);
  assert.equal(jpegSize(jpeg(1200, 630)).width, 1200);
  assert.deepEqual(variantWidths(1200), [480, 960, 1200]);
  assert.deepEqual(variantWidths(2000), [480, 960, 1600]);
  const social = await call('/blog-admin/api/social?slug=test-canvas', live, { method: 'PUT', cookie, body: jpeg(1200, 630), headers: { 'Content-Type': 'image/jpeg' } });
  assert.equal(social.status, 200, await social.clone().text());
  assert.ok(live.IMAGES.objects.has('blog/test-canvas/social.jpg'));
  assert.equal(live.IMAGES.objects.has(key), true);
  assert.match(fs.readFileSync('robots.txt', 'utf8'), /^Disallow: \/blog-admin\/$/m);
  assert.equal(fs.readFileSync('src/pages/blog/index.astro', 'utf8').includes('/blog-admin'), false);
  new Function(PAGE.match(/<script>([\s\S]*)<\/script>/)[1]);
});

test('the edge cache key includes the blog revision', async () => {
  const live = env();
  const keys = [];
  const store = new Map();
  const previous = globalThis.caches;
  globalThis.caches = { default: {
    async match(request) { const hit = store.get(request.url); return hit ? hit.clone() : undefined; },
    async put(request, response) { keys.push(request.url); store.set(request.url, response); },
  } };
  try {
    const ctx = { waitUntil(p) { return p; } };
    await live.CATALOG_DB.prepare(`INSERT INTO blog_posts (slug, title, summary, body_md, published_on, updated_at, created_at, status, card_key, card_alt, social_key, bitcoin_override, hero_id)
      VALUES ('test-canvas', 'Test canvas', 'Not a real painting.', 'Hello.\n\nYou can pay with Bitcoin.', '2026-12-02', '2026-12-02T00:00:00.000Z', '2026-12-02T00:00:00.000Z', 'published', 'blog/test-canvas/a.webp', 'alt', 'blog/test-canvas/social.jpg', 1, NULL)`).run();
    const first = await blogResponse(new Request('https://tjm.art/blog/test-canvas/'), live, ctx);
    assert.match(await first.text(), /Test canvas/);
    assert.match(keys[0], /\/__blog\/v1\/0\/blog\/test-canvas\//);
    await live.CATALOG_DB.prepare(`UPDATE blog_meta SET value='3' WHERE key='revision'`).run();
    await blogResponse(new Request('https://tjm.art/blog/test-canvas/'), live, ctx);
    assert.match(keys[1], /\/__blog\/v1\/3\/blog\/test-canvas\//);
    assert.equal(blogCacheUrl('3', '/blog/'), 'https://tjm.art/__blog/v1/3/blog/');
  } finally {
    if (previous) globalThis.caches = previous;
    else delete globalThis.caches;
  }
});

test('a data card sorts ahead of an older static card and does not reorder it', () => {
  const html = mergeIndexHtml(INDEX, [{ slug: 'test-canvas', title: 'Test canvas', summary: 'Not a real painting.', published_on: '2026-12-02', updated_at: '2026-12-02', card_key: 'blog/test-canvas/a.webp', card_alt: 'alt', status: 'published' }]);
  assert.ok(html.indexOf('/blog/test-canvas/') < html.indexOf('/blog/the-black-bomber/'));
  assert.match(html, /class="journal-card-image"/);
  assert.doesNotMatch(html.slice(html.indexOf('test-canvas'), html.indexOf('the-black-bomber')), /<a[^>]*>\s*<img/);
});

test('a story can embed a stored video with its poster', () => {
  const md = 'Before.\n\n![A clip of the painting](video:clip.mp4|clip-poster.jpg)\n\nYou can pay with Bitcoin.';
  const html = renderMarkdown(md, [], { slug: 'test-canvas', cacheBust: 'x' });
  assert.match(html, /<figure class="photo video"><video controls playsinline preload="metadata" poster="https:\/\/img\.tjm\.art\/blog\/test-canvas\/clip-poster\.jpg" src="https:\/\/img\.tjm\.art\/blog\/test-canvas\/clip\.mp4" aria-label="A clip of the painting"><\/video><\/figure>/);
  const post = { slug: 'test-canvas', title: 'T', summary: 'S', body_md: md, published_on: '2026-12-01', updated_at: '2026-12-01T00:00:00.000Z', status: 'draft' };
  assert.match(renderStory(post, []), /<video controls playsinline[^>]+src="https:\/\/img\.tjm\.art\/blog\/test-canvas\/clip\.mp4"/);
});

test('a live story whose only media is a video can be saved without a photo', () => {
  const base = { slug: 'test-canvas', title: 'T', summary: 'S', published_on: '2026-12-01', updated_at: '2026-12-01T00:00:00.000Z', status: 'published', card_key: 'blog/test-canvas/a.webp', card_alt: 'alt', social_key: 'blog/test-canvas/social.jpg' };
  const videoOnly = { ...base, body_md: 'Before.\n\n![A clip of the painting](video:clip.mp4|clip-poster.jpg)' };
  assert.ok(!publishProblems(videoOnly, []).includes('Add at least one photo in the story.'));
  const noMedia = { ...base, body_md: 'Before.' };
  assert.ok(publishProblems(noMedia, []).includes('Add at least one photo in the story.'));
  const badVideo = { ...base, body_md: 'Before.\n\n![A clip](video:clip.mp4)' };
  assert.ok(publishProblems(badVideo, []).includes('Add at least one photo in the story.'));
});

test('a video reference cannot name another folder, a script, or a missing poster', () => {
  for (const spec of ['../x/clip.mp4|p.jpg', 'clip.mp4', 'clip.html|p.jpg', 'clip.mp4|p.svg', 'a/b.mp4|p.jpg', 'clip.mp4"onerror=x|p.jpg']) {
    assert.doesNotMatch(videoFigure('test-canvas', 'alt', spec, ''), /<video/, spec);
  }
  assert.doesNotMatch(videoFigure('Bad Slug', 'alt', 'clip.mp4|p.jpg', ''), /<video/);
  assert.doesNotMatch(videoFigure('test-canvas', '', 'clip.mp4|p.jpg', ''), /<video/);
});
