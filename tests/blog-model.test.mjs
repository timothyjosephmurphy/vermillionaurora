import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { blogAdmin, PAGE } from '../worker/blog-admin.mjs';
import { isGlb, modelKey, validModelName } from '../worker/blog-images.mjs';
import {
  collapseModelFigures,
  MODEL_VIEWER_SRC,
  modelFigure,
  renderMarkdown,
  safeModelUrl,
  safePosterUrl,
  storyHasModel,
} from '../worker/blog-markdown.mjs';
import { blogResponse } from '../worker/blog-pages.mjs';
import { renderStory } from '../worker/blog-render.mjs';
import { rewritePhotoRefs } from '../scripts/blog-post.mjs';

const SCHEMA = fs.readFileSync('catalog/d1/blog-schema.sql', 'utf8');
const SRC = 'https://img.tjm.art/blog/helix-inside-a-helix/helix-gallery-match.glb';
const POSTER = 'https://img.tjm.art/blog/helix-inside-a-helix/closeup-on-spiral.jpg';
const PHOTO = { id: 'abcdef1234', slug: 'test-canvas', alt: 'A fake red square', base: 'red-square', width: 4, height: 3, variants: [
  { key: 'blog/test-canvas/red-square-abcdef1234-4.webp', width: 4, height: 3 },
] };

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

function env() {
  return {
    CATALOG_DB: d1(),
    IMAGES: bucket(),
    BLOG_ADMIN_PASSWORD: 'test-secret',
    PRIMARY_HOST: 'tjm.art',
    ASSETS: { async fetch() { return new Response('missing', { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } }); } },
  };
}

function call(path, live, { method = 'GET', json, body, headers = {}, cookie } = {}) {
  const head = { Origin: 'https://tjm.art', ...headers };
  if (json) head['Content-Type'] = 'application/json';
  if (cookie) head.Cookie = cookie;
  return blogAdmin(new Request('https://tjm.art' + path, { method, headers: head, body: json ? JSON.stringify(json) : body }), live);
}

async function signIn(live) {
  const res = await call('/blog-admin/api/login', live, { method: 'POST', json: { password: 'test-secret' }, headers: { 'CF-Connecting-IP': '203.0.113.30' } });
  assert.equal(res.status, 200, await res.clone().text());
  return res.headers.get('set-cookie').split(';')[0];
}

function glb(extra = 8) {
  const buf = new Uint8Array(12 + extra);
  buf.set([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0, (12 + extra) & 255, 0, 0, 0]);
  return buf.buffer;
}

test('model URLs stay on img.tjm.art or a site path, and posters match image types', () => {
  assert.equal(safeModelUrl(SRC), SRC);
  assert.equal(safeModelUrl('/models/piece.gltf'), '/models/piece.gltf');
  assert.equal(safeModelUrl(SRC + '?v=1'), SRC + '?v=1');
  for (const bad of [
    'https://evil.example/x.glb',
    'http://img.tjm.art/blog/x.glb',
    'https://img.tjm.art.evil.example/x.glb',
    'javascript:alert(1).glb',
    'https://img.tjm.art/blog/../x.glb',
    'https://img.tjm.art/blog/x.glb"onclick=alert(1)',
    '//img.tjm.art/blog/x.glb',
    'https://img.tjm.art/blog/x.mp4',
    '/blog/x.html',
  ]) assert.equal(safeModelUrl(bad), '', bad);
  assert.equal(safePosterUrl(POSTER), POSTER);
  assert.equal(safePosterUrl('/stills/poster.webp'), '/stills/poster.webp');
  assert.equal(safePosterUrl(''), '');
  for (const bad of ['https://evil.example/p.jpg', 'https://img.tjm.art/blog/p.svg', '/p.gif', 'javascript:alert(1)']) {
    assert.equal(safePosterUrl(bad), '', bad);
  }
});

test('a model shortcode renders a safe model-viewer figure with the studio defaults', () => {
  const md = `Before.\n\n![A rotatable helix](model:${SRC}|${POSTER})\nDrag to rotate.\n\nAfter.`;
  const html = renderMarkdown(md, [PHOTO], { slug: 'test-canvas' });
  assert.match(html, /<figure class="model"><model-viewer src="https:\/\/img\.tjm\.art\/blog\/helix-inside-a-helix\/helix-gallery-match\.glb" poster="https:\/\/img\.tjm\.art\/blog\/helix-inside-a-helix\/closeup-on-spiral\.jpg" alt="A rotatable helix" camera-controls auto-rotate camera-orbit="20deg 80deg auto" min-camera-orbit="auto auto 50%" max-camera-orbit="auto auto 200%" touch-action="pan-y" shadow-intensity="1" loading="lazy" style="width:100%;height:560px;background:#1b1d22"><\/model-viewer><figcaption>Drag to rotate\.<\/figcaption><\/figure>/);
  assert.equal(storyHasModel(html), true);
  assert.match(html, /<p>Before\.<\/p>/);
  assert.match(html, /<p>After\.<\/p>/);
});

test('a pasted figure.model block becomes the same safe viewer, and unsafe markup stays text', () => {
  const pasted = `<figure class="model">
      <model-viewer
        src="${SRC}"
        poster="${POSTER}"
        alt="Helix sculpture"
        camera-controls
        onclick="alert(1)"
        style="width:100%;height:480px;background:#111">
      </model-viewer>
      <figcaption>Drag to rotate. <a href="https://3dwarehouse.sketchup.com/model/x">Open the model</a>.</figcaption>
    </figure>`;
  const collapsed = collapseModelFigures(pasted);
  assert.match(collapsed, /!\[Helix sculpture\]\(model:https:\/\/img\.tjm\.art\/blog\/helix-inside-a-helix\/helix-gallery-match\.glb\|https:\/\/img\.tjm\.art\/blog\/helix-inside-a-helix\/closeup-on-spiral\.jpg\)/);
  const html = renderMarkdown(pasted, []);
  assert.match(html, /<model-viewer src="https:\/\/img\.tjm\.art\/blog\/helix-inside-a-helix\/helix-gallery-match\.glb"/);
  assert.doesNotMatch(html, /onclick|alert\(1\)|<script/i);
  assert.match(html, /<figcaption>Drag to rotate\. <a href="https:\/\/3dwarehouse\.sketchup\.com\/model\/x">Open the model<\/a>\.<\/figcaption>/);
  const escaped = renderMarkdown('<script>alert(1)</script>\n\n![x](model:https://evil.example/x.glb)\n\n<figure class="model"><model-viewer src="javascript:alert(1)" alt="Nope"></model-viewer></figure>', []);
  assert.doesNotMatch(escaped, /<model-viewer|<script|javascript:/i);
  assert.match(escaped, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(escaped, /<p>x<\/p>/);
  assert.equal(storyHasModel(escaped), false);
});

test('a bad model or poster does not emit a viewer', () => {
  for (const spec of ['https://evil.example/x.glb', 'clip.mp4', `${SRC}|https://evil.example/p.jpg`, `${SRC}|p.svg`, 'https://img.tjm.art/blog/x.glb"onerror=x']) {
    assert.doesNotMatch(modelFigure('alt', spec, '', new Map(), ''), /<model-viewer/, spec);
  }
  assert.doesNotMatch(modelFigure('', SRC, '', new Map(), ''), /<model-viewer/);
});

test('a rendered story loads model-viewer only when the body has a model', () => {
  const base = { slug: 'test-canvas', title: 'Test canvas', summary: 'Not a real painting.', published_on: '2026-12-01', updated_at: '2026-12-01T00:00:00.000Z', card_key: PHOTO.variants[0].key, social_key: 'blog/test-canvas/social.jpg', card_alt: 'A fake red square', status: 'published' };
  const plain = renderStory({ ...base, body_md: 'A paragraph.\n\n![A fake red square](photo:abcdef1234)' }, [PHOTO]);
  assert.doesNotMatch(plain, /model-viewer-4\.4\.0\.min\.js/);
  assert.doesNotMatch(plain, /<model-viewer/);
  const withModel = renderStory({ ...base, body_md: `A paragraph.\n\n![A fake red square](photo:abcdef1234)\n\n![Helix](model:${SRC}|${POSTER})\nDrag to rotate.` }, [PHOTO]);
  assert.match(withModel, new RegExp(`<script type="module" src="${MODEL_VIEWER_SRC}"></script>`));
  assert.match(withModel, /<model-viewer /);
  assert.match(withModel, /figure\.model model-viewer\{display:block;width:100%;height:560px;background:#1b1d22\}/);
  assert.match(withModel, /height:560px;background:#1b1d22/);
});

test('the editor page offers Insert 3D Model and still parses as script', () => {
  assert.match(PAGE, /Insert 3D Model/);
  assert.match(PAGE, /id="modelsrc"/);
  assert.match(PAGE, /id="modelpreview"/);
  assert.match(PAGE, /model-viewer-4\.4\.0\.min\.js/);
  new Function(PAGE.match(/<script>([\s\S]*)<\/script>/)[1]);
});

test('blog-admin can store a .glb and refuses a fake file or a missing story', async () => {
  const live = env();
  const cookie = await signIn(live);
  assert.equal(validModelName('helix-gallery-match.glb'), true);
  assert.equal(validModelName('../x.glb'), false);
  assert.equal(isGlb(glb()), true);
  const missing = await call('/blog-admin/api/model?slug=test-canvas&name=piece.glb', live, { method: 'PUT', cookie, body: glb(), headers: { 'Content-Type': 'model/gltf-binary' } });
  assert.equal(missing.status, 400);
  await call('/blog-admin/api/save', live, { method: 'POST', cookie, json: { slug: 'test-canvas', title: 'Test canvas', summary: 'Not a real painting.', body: 'Words.', date: '2026-12-02' } });
  const fake = await call('/blog-admin/api/model?slug=test-canvas&name=piece.glb', live, { method: 'PUT', cookie, body: new Uint8Array(32).buffer, headers: { 'Content-Type': 'model/gltf-binary' } });
  assert.equal(fake.status, 400);
  const stored = await call('/blog-admin/api/model?slug=test-canvas&name=piece.glb', live, { method: 'PUT', cookie, body: glb(), headers: { 'Content-Type': 'model/gltf-binary' } });
  assert.equal(stored.status, 200, await stored.clone().text());
  const body = await stored.json();
  assert.equal(body.url, 'https://img.tjm.art/blog/test-canvas/piece.glb');
  assert.equal(modelKey('test-canvas', 'piece.glb'), 'blog/test-canvas/piece.glb');
  assert.ok(live.IMAGES.objects.has('blog/test-canvas/piece.glb'));
  const clash = await call('/blog-admin/api/model?slug=test-canvas&name=piece.glb', live, { method: 'PUT', cookie, body: glb(16), headers: { 'Content-Type': 'model/gltf-binary' } });
  assert.equal(clash.status, 409);
});

test('preview of a draft with a model includes the viewer script', async () => {
  const live = env();
  const cookie = await signIn(live);
  await call('/blog-admin/api/save', live, { method: 'POST', cookie, json: { slug: 'test-canvas', title: 'Test canvas', summary: 'Not a real painting.', body: `Words.\n\n![Helix](model:${SRC})`, date: '2026-12-02' } });
  const preview = await blogResponse(new Request('https://tjm.art/blog/test-canvas/?preview=1', { headers: { Cookie: cookie } }), live);
  assert.equal(preview.status, 200);
  const html = await preview.text();
  assert.match(html, /model-viewer-4\.4\.0\.min\.js/);
  assert.match(html, /<model-viewer src="https:\/\/img\.tjm\.art\/blog\/helix-inside-a-helix\/helix-gallery-match\.glb"/);
});

test('the upload script leaves a model line alone', () => {
  const body = rewritePhotoRefs(`![Helix](model:${SRC}|${POSTER})\n\n![Red](red.png)`, [{ file: 'red.png', alt: 'Red', id: 'abcdef1234' }]);
  assert.match(body, /!\[Helix\]\(model:https:\/\/img\.tjm\.art\/blog\/helix-inside-a-helix\/helix-gallery-match\.glb\|https:\/\/img\.tjm\.art\/blog\/helix-inside-a-helix\/closeup-on-spiral\.jpg\)/);
  assert.match(body, /!\[Red\]\(photo:abcdef1234\)/);
});
