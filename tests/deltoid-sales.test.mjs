import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../worker/site.mjs';
import { deltoidBasicOk, isDeltoidPath } from '../worker/deltoid-gate.mjs';

const PASSWORD = 'test-preview-password';
const env = (extra = {}) => ({
  PRIMARY_HOST: 'tjm.art',
  LEGACY_REDIRECT: 'false',
  PREVIEW_PASSWORD: PASSWORD,
  ASSETS: {
    fetch: async (request) => new Response(`asset:${new URL(request.url).pathname}`, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }),
  },
  ...extra,
});

const basic = (user, password) => `Basic ${btoa(`${user}:${password}`)}`;

test('deltoid paths are recognized and the public site is not', () => {
  assert.equal(isDeltoidPath('/deltoid'), true);
  assert.equal(isDeltoidPath('/deltoid/sales/'), true);
  assert.equal(isDeltoidPath('/about/'), false);
});

test('the Deltoid gate fails closed and matches the shared preview password', async () => {
  assert.equal(deltoidBasicOk(new Request('https://tjm.art/deltoid/sales/'), env()), false);
  assert.equal(deltoidBasicOk(new Request('https://tjm.art/deltoid/sales/', { headers: { Authorization: basic('preview', PASSWORD) } }), env()), true);
  assert.equal(deltoidBasicOk(new Request('https://tjm.art/deltoid/sales/', { headers: { Authorization: basic('preview', 'wrong') } }), env()), false);
  assert.equal(deltoidBasicOk(new Request('https://tjm.art/deltoid/sales/', { headers: { Authorization: basic('preview', PASSWORD) } }), env({ PREVIEW_PASSWORD: '' })), false);

  const closed = await worker.fetch(new Request('https://tjm.art/deltoid/sales/'), env({ PREVIEW_PASSWORD: '' }));
  assert.equal(closed.status, 401);
  assert.match(closed.headers.get('www-authenticate') || '', /Planet Deltoid private preview/);
  assert.match(closed.headers.get('x-robots-tag') || '', /noindex, nofollow/);

  const denied = await worker.fetch(new Request('https://tjm.art/deltoid/sales/hero-split-planet.webp'), env());
  assert.equal(denied.status, 401);

  const allowed = await worker.fetch(new Request('https://tjm.art/deltoid/sales/', { headers: { Authorization: basic('preview', PASSWORD) } }), env());
  assert.equal(allowed.status, 200);
  assert.equal(await allowed.text(), 'asset:/deltoid/sales/');
  assert.equal(allowed.headers.get('cache-control'), 'private, no-store');
  assert.match(allowed.headers.get('x-robots-tag') || '', /noindex/);
});

test('the interest form validates and never opens checkout', async () => {
  const headers = { Authorization: basic('preview', PASSWORD) };
  const missing = await worker.fetch(new Request('https://tjm.art/deltoid/sales/interest', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'reader@example.com', interests: [] }),
  }), env());
  assert.equal(missing.status, 400);

  const ok = await worker.fetch(new Request('https://tjm.art/deltoid/sales/interest', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'reader@example.com', interests: ['book', 'prints'] }),
  }), env());
  assert.equal(ok.status, 200);
  const payload = await ok.json();
  assert.equal(payload.ok, true);
  assert.equal(payload.prototype, true);
  assert.equal(payload.stored, false);
  assert.match(payload.message, /no payment was taken/);
});

test('the sales page keeps Kara first, labels mock-ups, and stays out of the public site', () => {
  const page = fs.readFileSync('src/pages/deltoid/sales/index.astro', 'utf8');
  assert.match(page, /<meta name="robots" content="noindex, nofollow"/);
  assert.match(page, /Kara Sam, Creator/);
  assert.match(page, /TJ Murphy, Illustrator &amp; Producer/);
  assert.ok(page.indexOf('Kara Sam, Creator') < page.indexOf('TJ Murphy, Illustrator'));
  assert.match(page, /₿ preferred/);
  assert.match(page, /Mock-up/);
  assert.doesNotMatch(page, /Mock-up, not Kara/);
  assert.doesNotMatch(page, /Add to cart|checkout now|Buy now/i);
  const home = fs.readFileSync('src/pages/index.astro', 'utf8');
  assert.doesNotMatch(home, /\/deltoid/);
  assert.match(fs.readFileSync('robots.txt', 'utf8'), /^Disallow: \/deltoid\/$/m);
});

test('a built sales page stays noindex and out of the sitemap', () => {
  if (!fs.existsSync('dist/deltoid/sales/index.html')) return;
  const html = fs.readFileSync('dist/deltoid/sales/index.html', 'utf8');
  assert.match(html, /<meta name="robots" content="noindex, nofollow"/);
  assert.match(html, /Kara Sam, Creator/);
  assert.match(html, /House guardian/);
  assert.match(html, /Connecting Crab/);
  assert.match(html, /print-seam-falls\.webp/);
  assert.match(html, /print-aurelith\.webp/);
  assert.match(html, /Seam Falls · Mock-up/);
  assert.match(html, /Aurelith · Mock-up/);
  assert.doesNotMatch(html, /print-house-guardian|print-connecting-crab|print-split-planet|The two halves · Mock-up|clam|Calm Clam/i);
  assert.match(html, /href="\/deltoid\/sales\/sales\.css"/);
  assert.doesNotMatch(html, /\/_astro\/site-/);
  if (fs.existsSync('dist/sitemap.xml')) {
    assert.doesNotMatch(fs.readFileSync('dist/sitemap.xml', 'utf8'), /\/deltoid/);
  }
});
