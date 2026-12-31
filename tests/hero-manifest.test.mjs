import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import {
  DEFAULT_HERO_CLIPS,
  FALLBACK_HERO_CLIPS,
  HERO_MANIFEST_CACHE_CONTROL,
  HERO_MANIFEST_KEY,
  HERO_MANIFEST_PATH,
  HERO_MAX_CLIPS,
  isAllowedHeroUrl,
  validateHeroClip,
  validateHeroManifest,
  validateHeroManifestForSave,
} from '../src/data/hero-clips.mjs';
import {
  heroManifestResponse,
  heroMediaKey,
  isMp4,
  isWebm,
  readHeroManifest,
} from '../worker/hero-manifest.mjs';
import { blogAdmin } from '../worker/blog-admin.mjs';
import siteWorker from '../worker/site.mjs';

const SCHEMA = fs.readFileSync('catalog/d1/blog-schema.sql', 'utf8');
const PASSWORD = 'hero-editor-password';
const TOKEN = 'hero-assistant-token';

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

function r2Bucket() {
  const objects = new Map();
  const meta = new Map();
  return {
    objects,
    meta,
    async put(key, body, opts) {
      const bytes = typeof body === 'string'
        ? new TextEncoder().encode(body).buffer
        : (body instanceof ArrayBuffer ? body.slice(0) : body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength));
      objects.set(key, bytes);
      meta.set(key, opts || {});
    },
    async get(key) {
      const buf = objects.get(key);
      if (!buf) return null;
      return {
        arrayBuffer: async () => buf.slice(0),
        text: async () => new TextDecoder().decode(buf),
      };
    },
    async head(key) { return objects.has(key) ? { key } : null; },
  };
}

function makeEnv(extra = {}) {
  return {
    CATALOG_DB: d1(),
    IMAGES: r2Bucket(),
    BLOG_ADMIN_PASSWORD: PASSWORD,
    BLOG_API_TOKEN: TOKEN,
    PRIMARY_HOST: 'tjm.art',
    ASSETS: { async fetch() { return new Response('static', { status: 200, headers: { 'content-type': 'text/html' } }); } },
    ...extra,
  };
}

function makeMp4Bytes() {
  const b = new Uint8Array(24);
  b[3] = 24;
  b[4] = 0x66; b[5] = 0x74; b[6] = 0x79; b[7] = 0x70; // ftyp
  return b.buffer;
}

function makeWebmBytes() {
  const b = new Uint8Array(16);
  b[0] = 0x1a; b[1] = 0x45; b[2] = 0xdf; b[3] = 0xa3; // EBML
  return b.buffer;
}

function makeWebpBytes() {
  const b = new Uint8Array(16);
  const s = 'RIFF0000WEBP';
  for (let i = 0; i < s.length; i += 1) b[i] = s.charCodeAt(i);
  return b.buffer;
}

test('built-in fallback includes all 9 clips including 09-close-to-the-edge', () => {
  assert.equal(DEFAULT_HERO_CLIPS.length, 9);
  assert.equal(FALLBACK_HERO_CLIPS.length, 9);
  assert.equal(DEFAULT_HERO_CLIPS[8].id, '09-close-to-the-edge');
  assert.equal(DEFAULT_HERO_CLIPS[8].mp4, 'https://img.tjm.art/hero/v1/09-close-to-the-edge.mp4');
  assert.equal(DEFAULT_HERO_CLIPS[8].webm, 'https://img.tjm.art/hero/v1/09-close-to-the-edge.webm');
  assert.equal(DEFAULT_HERO_CLIPS[8].poster, 'https://img.tjm.art/hero/v1/09-close-to-the-edge-poster.webp');
});

test('isAllowedHeroUrl enforces origin, extension, traversal, and /play/ exclusion', () => {
  assert.equal(isAllowedHeroUrl('https://img.tjm.art/hero/v1/01-sunrise-el-zonte.mp4', 'mp4'), true);
  assert.equal(isAllowedHeroUrl('https://img.tjm.art/hero/v3/08-strawberry-point-1.webm?v=3', 'webm'), true);
  assert.equal(isAllowedHeroUrl('/hero/custom-poster.webp', 'poster'), true);
  assert.equal(isAllowedHeroUrl('http://img.tjm.art/hero/v1/a.mp4', 'mp4'), false);
  assert.equal(isAllowedHeroUrl('https://evil.example/hero/a.mp4', 'mp4'), false);
  assert.equal(isAllowedHeroUrl('//img.tjm.art/hero/a.mp4', 'mp4'), false);
  assert.equal(isAllowedHeroUrl('javascript:alert(1)', 'mp4'), false);
  assert.equal(isAllowedHeroUrl('data:video/mp4;base64,AAAA', 'mp4'), false);
  assert.equal(isAllowedHeroUrl('https://img.tjm.art/hero/../secret.mp4', 'mp4'), false);
  assert.equal(isAllowedHeroUrl('https://img.tjm.art/play/art/foo.webp', 'poster'), false);
  assert.equal(isAllowedHeroUrl('/play/media/foo.mp4', 'mp4'), false);
  assert.equal(isAllowedHeroUrl('https://img.tjm.art/hero/v1/a.webm', 'mp4'), false);
  assert.equal(isAllowedHeroUrl('https://img.tjm.art/hero/v1/a.svg', 'poster'), false);
});

test('validateHeroClip accepts valid clips and rejects malformed ones', () => {
  const mp4Only = validateHeroClip({
    id: '10-test-clip',
    poster: 'https://img.tjm.art/hero/uploads/10-test-clip-abc-poster.webp',
    mp4: 'https://img.tjm.art/hero/uploads/10-test-clip-abc.mp4',
  });
  assert.deepEqual(mp4Only, {
    id: '10-test-clip',
    title: 'Test Clip',
    enabled: true,
    webm: '',
    mp4: 'https://img.tjm.art/hero/uploads/10-test-clip-abc.mp4',
    poster: 'https://img.tjm.art/hero/uploads/10-test-clip-abc-poster.webp',
  });
  assert.equal(validateHeroClip({ id: 'Bad ID', poster: 'https://img.tjm.art/hero/a.webp', mp4: 'https://img.tjm.art/hero/a.mp4' }), null);
  assert.equal(validateHeroClip({ id: '10-no-video', poster: 'https://img.tjm.art/hero/a.webp' }), null);
  assert.equal(validateHeroClip({ id: '10-no-poster', mp4: 'https://img.tjm.art/hero/a.mp4' }), null);
  assert.equal(validateHeroClip({ id: '10-bad-flag', enabled: 'yes', poster: 'https://img.tjm.art/hero/a.webp', mp4: 'https://img.tjm.art/hero/a.mp4' }), null);
});

test('validateHeroManifest drops invalid/disabled entries and falls back when none remain', () => {
  const badJson = validateHeroManifest('{not-json');
  assert.equal(badJson.usedFallback, true);
  assert.equal(badJson.clips.length, 9);

  const mixed = validateHeroManifest({
    version: 1,
    updatedAt: '2026-12-28T23:00:00.000Z',
    clips: [
      { id: '09-close-to-the-edge', enabled: true, mp4: 'https://img.tjm.art/hero/v1/09-close-to-the-edge.mp4', webm: 'https://img.tjm.art/hero/v1/09-close-to-the-edge.webm', poster: 'https://img.tjm.art/hero/v1/09-close-to-the-edge-poster.webp' },
      { id: '09-close-to-the-edge', enabled: true, mp4: 'https://img.tjm.art/hero/v1/09-close-to-the-edge.mp4', poster: 'https://img.tjm.art/hero/v1/09-close-to-the-edge-poster.webp' },
      { id: '02-off', enabled: false, mp4: 'https://img.tjm.art/hero/v1/02-el-zonte-at-dawn.mp4', poster: 'https://img.tjm.art/hero/v1/02-el-zonte-at-dawn-poster.webp' },
      { id: 'bad-host', enabled: true, mp4: 'https://evil.example/x.mp4', poster: 'https://img.tjm.art/hero/v1/01-sunrise-el-zonte-poster.webp' },
    ],
  });
  assert.equal(mixed.usedFallback, false);
  assert.equal(mixed.clips.length, 1);
  assert.equal(mixed.clips[0].id, '09-close-to-the-edge');
  assert.equal(mixed.dropped, 2);

  const withDisabled = validateHeroManifest({
    clips: [
      { id: '01-a', enabled: false, mp4: 'https://img.tjm.art/hero/v1/01-sunrise-el-zonte.mp4', poster: 'https://img.tjm.art/hero/v1/01-sunrise-el-zonte-poster.webp' },
    ],
  }, { includeDisabled: true });
  assert.equal(withDisabled.usedFallback, false);
  assert.equal(withDisabled.clips.length, 1);
  assert.equal(withDisabled.clips[0].enabled, false);

  const allDisabled = validateHeroManifest({
    clips: [
      { id: '01-a', enabled: false, mp4: 'https://img.tjm.art/hero/v1/01-sunrise-el-zonte.mp4', poster: 'https://img.tjm.art/hero/v1/01-sunrise-el-zonte-poster.webp' },
    ],
  });
  assert.equal(allDisabled.usedFallback, true);
  assert.equal(allDisabled.clips.length, 9);

  const tooMany = Array.from({ length: HERO_MAX_CLIPS + 5 }, (_, i) => ({
    id: `clip-${i + 1}`,
    mp4: `https://img.tjm.art/hero/v1/clip-${i + 1}.mp4`,
    poster: `https://img.tjm.art/hero/v1/clip-${i + 1}-poster.webp`,
  }));
  const capped = validateHeroManifest({ clips: tooMany });
  assert.equal(capped.clips.length, HERO_MAX_CLIPS);
  assert.equal(capped.dropped, 5);
});

test('validateHeroManifestForSave rejects empty, all-disabled, duplicate, and invalid clips', () => {
  assert.equal(validateHeroManifestForSave({ clips: [] }).ok, false);
  assert.equal(validateHeroManifestForSave({
    clips: [{ id: '01-a', enabled: false, mp4: 'https://img.tjm.art/hero/v1/01-a.mp4', poster: 'https://img.tjm.art/hero/v1/01-a.webp' }],
  }).ok, false);
  assert.equal(validateHeroManifestForSave({
    clips: [
      { id: '01-a', enabled: true, mp4: 'https://img.tjm.art/hero/v1/01-a.mp4', poster: 'https://img.tjm.art/hero/v1/01-a.webp' },
      { id: '01-a', enabled: true, mp4: 'https://img.tjm.art/hero/v1/01-a.mp4', poster: 'https://img.tjm.art/hero/v1/01-a.webp' },
    ],
  }).ok, false);
  assert.equal(validateHeroManifestForSave({
    clips: [{ id: '01-a', enabled: true, mp4: 'https://evil.example/a.mp4', poster: 'https://img.tjm.art/hero/v1/01-a.webp' }],
  }).ok, false);
});

test('GET /api/hero-manifest serves fallback when R2 is unseeded and R2 data when saved', async () => {
  const env = makeEnv();
  const res1 = await siteWorker.fetch(new Request('https://tjm.art' + HERO_MANIFEST_PATH), env, {});
  assert.equal(res1.status, 200);
  assert.equal(res1.headers.get('Cache-Control'), HERO_MANIFEST_CACHE_CONTROL);
  assert.equal(res1.headers.get('X-Hero-Source'), 'fallback');
  const body1 = await res1.json();
  assert.equal(body1.clips.length, 9);
  assert.equal(body1.source, 'fallback');

  const headRes = await heroManifestResponse(new Request('https://tjm.art' + HERO_MANIFEST_PATH, { method: 'HEAD' }), env);
  assert.equal(headRes.status, 200);
  assert.equal(headRes.headers.get('Cache-Control'), HERO_MANIFEST_CACHE_CONTROL);

  const postRes = await heroManifestResponse(new Request('https://tjm.art' + HERO_MANIFEST_PATH, { method: 'POST' }), env);
  assert.equal(postRes.status, 405);

  // Corrupt R2 manifest falls back cleanly
  await env.IMAGES.put(HERO_MANIFEST_KEY, '{corrupt');
  const corruptRes = await readHeroManifest(env);
  assert.equal(corruptRes.source, 'fallback');
  assert.equal(corruptRes.clips.length, 9);
});

test('/blog-admin/api/hero enforces auth & origin, saves manifest, and uploads validated media under hero/uploads/', async () => {
  const env = makeEnv();

  // Unauthenticated requests are rejected
  const unauthGet = await blogAdmin(new Request('https://tjm.art/blog-admin/api/hero'), env);
  assert.equal(unauthGet.status, 401);
  const unauthPost = await blogAdmin(new Request('https://tjm.art/blog-admin/api/hero', {
    method: 'POST',
    headers: { Origin: 'https://tjm.art', 'Content-Type': 'application/json' },
    body: JSON.stringify({ clips: DEFAULT_HERO_CLIPS }),
  }), env);
  assert.equal(unauthPost.status, 401);

  // Login via password cookie
  const login = await blogAdmin(new Request('https://tjm.art/blog-admin/api/login', {
    method: 'POST',
    headers: { Origin: 'https://tjm.art', 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: PASSWORD }),
  }), env);
  assert.equal(login.status, 200);
  const cookie = (login.headers.get('Set-Cookie') || '').split(';')[0];
  assert.ok(cookie.includes('='));

  // Wrong Origin on POST is rejected even with valid cookie
  const badOrigin = await blogAdmin(new Request('https://tjm.art/blog-admin/api/hero', {
    method: 'POST',
    headers: { Cookie: cookie, Origin: 'https://evil.example', 'Content-Type': 'application/json' },
    body: JSON.stringify({ clips: DEFAULT_HERO_CLIPS }),
  }), env);
  assert.equal(badOrigin.status, 403);

  // Upload MP4, WebM, and WebP poster
  assert.equal(isMp4(makeMp4Bytes()), true);
  assert.equal(isWebm(makeWebmBytes()), true);
  assert.equal(heroMediaKey('10-new-loop', 'mp4', 'v1a2'), 'hero/uploads/10-new-loop-v1a2.mp4');

  const badMagic = await blogAdmin(new Request('https://tjm.art/blog-admin/api/hero/media?id=10-new-loop&kind=mp4&v=v1a2', {
    method: 'PUT',
    headers: { Cookie: cookie, Origin: 'https://tjm.art', 'Content-Type': 'video/mp4' },
    body: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
  }), env);
  assert.equal(badMagic.status, 400);

  const upPoster = await blogAdmin(new Request('https://tjm.art/blog-admin/api/hero/media?id=10-new-loop&kind=poster&v=v1a2', {
    method: 'PUT',
    headers: { Cookie: cookie, Origin: 'https://tjm.art', 'Content-Type': 'image/webp' },
    body: makeWebpBytes(),
  }), env);
  assert.equal(upPoster.status, 200);
  const posterJson = await upPoster.json();
  assert.equal(posterJson.key, 'hero/uploads/10-new-loop-v1a2-poster.webp');
  assert.equal(posterJson.url, 'https://img.tjm.art/hero/uploads/10-new-loop-v1a2-poster.webp');

  const upMp4 = await blogAdmin(new Request('https://tjm.art/blog-admin/api/hero/media?id=10-new-loop&kind=mp4&v=v1a2', {
    method: 'PUT',
    headers: { Cookie: cookie, Origin: 'https://tjm.art', 'Content-Type': 'video/mp4' },
    body: makeMp4Bytes(),
  }), env);
  assert.equal(upMp4.status, 200);
  const mp4Json = await upMp4.json();

  const upWebm = await blogAdmin(new Request('https://tjm.art/blog-admin/api/hero/media?id=10-new-loop&kind=webm&v=v1a2', {
    method: 'PUT',
    headers: { Cookie: cookie, Origin: 'https://tjm.art', 'Content-Type': 'video/webm' },
    body: makeWebmBytes(),
  }), env);
  assert.equal(upWebm.status, 200);
  const webmJson = await upWebm.json();

  // Save manifest with 10-new-loop first and 01-sunrise-el-zonte disabled
  const nextClips = [
    { id: '10-new-loop', title: 'New Loop', enabled: true, poster: posterJson.url, mp4: mp4Json.url, webm: webmJson.url },
    { ...DEFAULT_HERO_CLIPS[0], enabled: false },
    DEFAULT_HERO_CLIPS[8],
  ];
  const saveRes = await blogAdmin(new Request('https://tjm.art/blog-admin/api/hero', {
    method: 'POST',
    headers: { Cookie: cookie, Origin: 'https://tjm.art', 'Content-Type': 'application/json' },
    body: JSON.stringify({ clips: nextClips }),
  }), env);
  assert.equal(saveRes.status, 200);
  assert.equal(env.IMAGES.meta.get(HERO_MANIFEST_KEY)?.httpMetadata?.cacheControl, HERO_MANIFEST_CACHE_CONTROL);

  // Admin GET returns all 3 clips (including disabled) + defaults
  const adminGet = await blogAdmin(new Request('https://tjm.art/blog-admin/api/hero', {
    headers: { Authorization: `Bearer ${TOKEN}` },
  }), env);
  assert.equal(adminGet.status, 200);
  const adminJson = await adminGet.json();
  assert.equal(adminJson.source, 'r2');
  assert.equal(adminJson.clips.length, 3);
  assert.equal(adminJson.clips[1].enabled, false);
  assert.equal(adminJson.defaults.length, 9);

  // Public /api/hero-manifest returns only the 2 enabled clips in order
  const pubRes = await siteWorker.fetch(new Request('https://preview.workers.dev' + HERO_MANIFEST_PATH), env, {});
  assert.equal(pubRes.status, 200);
  assert.equal(pubRes.headers.get('X-Hero-Source'), 'r2');
  const pubJson = await pubRes.json();
  assert.deepEqual(pubJson.clips.map((c) => c.id), ['10-new-loop', '09-close-to-the-edge']);

  // /blog-admin HTML contains Homepage Carousel editor tab
  const pageRes = await blogAdmin(new Request('https://tjm.art/blog-admin'), env);
  const html = await pageRes.text();
  assert.match(html, /id="tab-hero"/);
  assert.match(html, /id="heroapp"/);
  assert.match(html, /Transcode &amp; upload/);
});
