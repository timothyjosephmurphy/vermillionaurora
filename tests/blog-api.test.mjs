import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import sharp from 'sharp';
import { blogAdmin } from '../worker/blog-admin.mjs';
import { noteLoginFail } from '../worker/blog-auth.mjs';
import { jpegSize } from '../worker/blog-images.mjs';
import { blogResponse } from '../worker/blog-pages.mjs';
import { listPublished } from '../worker/blog-store.mjs';
import { parseStory, resizeOriginal, rewritePhotoRefs, runBlogPost } from '../scripts/blog-post.mjs';

const SCHEMA = fs.readFileSync('catalog/d1/blog-schema.sql', 'utf8');
const TOKEN = 'assistant-token-value';
const PASSWORD = 'editor-password-value';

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

function env(extra = {}) {
  return {
    CATALOG_DB: d1(),
    IMAGES: bucket(),
    BLOG_ADMIN_PASSWORD: PASSWORD,
    BLOG_API_TOKEN: TOKEN,
    ASSETS: { async fetch() { return new Response('missing', { status: 404, headers: { 'content-type': 'text/html' } }); } },
    ...extra,
  };
}

function call(live, path, { method = 'GET', json, body, headers = {} } = {}) {
  const head = { ...headers };
  if (json) head['Content-Type'] = 'application/json';
  return blogAdmin(new Request('https://tjm.art' + path, { method, headers: head, body: json ? JSON.stringify(json) : body }), live);
}

const bearer = { Authorization: `Bearer ${TOKEN}` };

test('front matter and photo refs stay a draft shape', () => {
  const story = parseStory(`---
title: Test post, please ignore
slug: test-post-please-ignore
date: 2026-12-01
description: A fake story.
notArt: false
photos:
  - file: red.png
    alt: A fake red square
    card: true
---

A paragraph.

![A fake red square](red.png)

You can pay with Bitcoin.
`);
  assert.equal(story.slug, 'test-post-please-ignore');
  assert.equal(story.notArt, false);
  assert.equal(story.photos[0].card, true);
  const body = rewritePhotoRefs(story.body, [{ file: 'red.png', alt: 'A fake red square', id: 'abcdef1234' }]);
  assert.match(body, /!\[A fake red square\]\(photo:abcdef1234\)/);
  assert.equal(parseStory('---\ntitle: X\nslug: x\ndate: 2026-12-01\ndescription: Y\nnotArt: true\n---\nNo line.\n').notArt, true);
});

test('Sharp makes the WebP sizes and a padded 1200x630 JPEG', async () => {
  const png = await sharp({ create: { width: 1000, height: 600, channels: 3, background: { r: 156, g: 62, b: 50 } } }).png().toBuffer();
  const sized = await resizeOriginal(png);
  assert.deepEqual(sized.variants.map(item => item.width), [480, 960, 1000]);
  assert.ok(sized.variants.every(item => item.bytes.length > 100));
  const size = jpegSize(sized.share);
  assert.deepEqual(size, { width: 1200, height: 630 });
});

test('the API token is not the editor password, and a save stays a draft', async () => {
  const live = env();
  const missing = await call(env({ BLOG_API_TOKEN: '' }), '/blog-admin/api/save', { method: 'POST', headers: { Authorization: 'Bearer anything' }, json: { slug: 'x', title: 'X' } });
  assert.equal(missing.status, 503);
  assert.match((await missing.json()).error, /BLOG_API_TOKEN/);
  const passwordAsToken = await call(live, '/blog-admin/api/posts', { headers: { Authorization: `Bearer ${PASSWORD}` } });
  assert.equal(passwordAsToken.status, 401);
  const tokenAsPassword = await call(live, '/blog-admin/api/login', { method: 'POST', headers: { Origin: 'https://tjm.art' }, json: { password: TOKEN } });
  assert.equal(tokenAsPassword.status, 403);
  const same = await call(env({ BLOG_ADMIN_PASSWORD: 'same-value', BLOG_API_TOKEN: 'same-value' }), '/blog-admin/api/posts', { headers: { Authorization: 'Bearer same-value' } });
  assert.equal(same.status, 503);
  const noOrigin = await call(live, '/blog-admin/api/save', { method: 'POST', headers: bearer, json: { slug: 'test-post-please-ignore', title: 'Test post, please ignore', summary: 'A fake story.', body: 'Words.', date: '2026-12-01', publish: false } });
  assert.equal(noOrigin.status, 200, await noOrigin.clone().text());
  assert.equal((await noOrigin.json()).status, 'draft');
  assert.equal((await listPublished(live.CATALOG_DB)).length, 0);
  const sneaky = await call(live, '/blog-admin/api/publish', { method: 'POST', headers: bearer, json: { slug: 'test-post-please-ignore' } });
  assert.equal(sneaky.status, 400);
  assert.match((await sneaky.json()).error, /publish=true/);
  assert.equal((await listPublished(live.CATALOG_DB)).length, 0);
  for (let i = 0; i < 8; i++) await noteLoginFail(live.CATALOG_DB, '203.0.113.40', Date.now(), 'blog-api');
  const locked = await call(live, '/blog-admin/api/posts', { headers: { ...bearer, 'CF-Connecting-IP': '203.0.113.40' } });
  assert.equal(locked.status, 429);
});

test('the script uploads a draft, and publish=true still enforces the Bitcoin line', async () => {
  const live = env();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'blog-post-'));
  const png = await sharp({ create: { width: 1000, height: 600, channels: 3, background: { r: 180, g: 40, b: 36 } } }).png().toBuffer();
  fs.writeFileSync(path.join(dir, 'red.png'), png);
  const markdown = `---
title: Test post, please ignore
slug: test-post-please-ignore
date: 2026-12-01
description: A fake story used to try the editor.
photos:
  - file: red.png
    alt: A fake red square
    card: true
---

This canvas does not exist.

![A fake red square](red.png)
`;
  const fetchImpl = (url, init = {}) => blogAdmin(new Request(url, init), live);
  const draft = await runBlogPost({ markdown, photoDir: dir, token: TOKEN, origin: 'https://tjm.art', fetchImpl });
  assert.equal(draft.status, 'draft');
  assert.equal(draft.preview, 'https://tjm.art/blog/test-post-please-ignore/?preview=1');
  assert.equal((await listPublished(live.CATALOG_DB)).length, 0);
  assert.ok([...live.IMAGES.objects.keys()].some(key => key.startsWith('blog/test-post-please-ignore/') && key.endsWith('.webp')));
  assert.ok(live.IMAGES.objects.has('blog/test-post-please-ignore/social.jpg'));
  const hidden = await blogResponse(new Request('https://tjm.art/blog/test-post-please-ignore/'), live);
  assert.equal(hidden.status, 404);
  const preview = await blogResponse(new Request('https://tjm.art/blog/test-post-please-ignore/?preview=1', { headers: bearer }), live);
  assert.equal(preview.status, 200);
  assert.match(preview.headers.get('x-robots-tag') || '', /noindex/);
  await assert.rejects(() => runBlogPost({ markdown, photoDir: dir, publish: true, replace: true, token: TOKEN, origin: 'https://tjm.art', fetchImpl }), /Bitcoin/);
  assert.equal((await listPublished(live.CATALOG_DB)).length, 0);
  const withLine = markdown + '\nYou can pay with Bitcoin.\n';
  const published = await runBlogPost({ markdown: withLine, photoDir: dir, publish: true, replace: true, token: TOKEN, origin: 'https://tjm.art', fetchImpl });
  assert.equal(published.status, 'published');
  const page = await blogResponse(new Request('https://tjm.art/blog/test-post-please-ignore/'), live);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /You can pay with Bitcoin/);
});

test('the upload script leaves a video line alone', () => {
  const body = rewritePhotoRefs('![Clip](video:clip.mp4|clip-poster.jpg)\n\n![Red](red.png)', [{ file: 'red.png', alt: 'Red', id: 'abcdef1234' }]);
  assert.match(body, /!\[Clip\]\(video:clip\.mp4\|clip-poster\.jpg\)/);
  assert.match(body, /!\[Red\]\(photo:abcdef1234\)/);
});
