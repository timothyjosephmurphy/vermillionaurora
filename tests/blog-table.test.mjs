import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { blogAdmin } from '../worker/blog-admin.mjs';
import { renderMarkdown, TABLE_STYLE, storyHasTable } from '../worker/blog-markdown.mjs';
import { blogResponse } from '../worker/blog-pages.mjs';
import { cardHtml, feedXml, renderStory } from '../worker/blog-render.mjs';

const SCHEMA = fs.readFileSync('catalog/d1/blog-schema.sql', 'utf8');
const PHOTO = { id: 'abcdef1234', slug: 'test-canvas', alt: 'A fake red square', base: 'red-square', width: 4, height: 3, variants: [
  { key: 'blog/test-canvas/red-square-abcdef1234-4.webp', width: 4, height: 3 },
] };

const SAMPLE = `| Painting | Status | Service and model | What moves | Clip |
| --- | --- | --- | --- | --- |
| Aunt Fran and Cousin Hillary | animated | Grok Imagine image-to-video | New version in progress for the model comparison. | [Watch the clip](https://tjm.art/blog/painting-animation-models/) |
| Burning Man Temple 2022: Blue | animated | Animated in code | Sky and light move around the temple; the temple structure stays still. | [Watch the clip](/play) |`;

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

function env() {
  return {
    CATALOG_DB: d1(),
    IMAGES: { async put() {}, async get() { return null; }, async head() { return null; } },
    BLOG_ADMIN_PASSWORD: 'test-secret',
    PRIMARY_HOST: 'tjm.art',
    ASSETS: { async fetch() { return new Response('missing', { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } }); } },
  };
}

function call(path, live, { method = 'GET', json, headers = {}, cookie } = {}) {
  const head = { Origin: 'https://tjm.art', ...headers };
  if (json) head['Content-Type'] = 'application/json';
  if (cookie) head.Cookie = cookie;
  return blogAdmin(new Request('https://tjm.art' + path, { method, headers: head, body: json ? JSON.stringify(json) : undefined }), live);
}

async function signIn(live) {
  const res = await call('/blog-admin/api/login', live, { method: 'POST', json: { password: 'test-secret' }, headers: { 'CF-Connecting-IP': '203.0.113.40' } });
  assert.equal(res.status, 200, await res.clone().text());
  return res.headers.get('set-cookie').split(';')[0];
}

test('a pipe table renders a semantic HTML table with a labeled scroll region', () => {
  const html = renderMarkdown(SAMPLE, []);
  assert.equal(storyHasTable(html), true);
  assert.match(html, /<div class="table-scroll" tabindex="0" role="region" aria-label="Table"><table>/);
  assert.match(html, /<thead><tr><th scope="col">Painting<\/th><th scope="col">Status<\/th><th scope="col">Service and model<\/th><th scope="col">What moves<\/th><th scope="col">Clip<\/th><\/tr><\/thead>/);
  assert.match(html, /<tbody><tr><td>Aunt Fran and Cousin Hillary<\/td><td>animated<\/td>/);
  assert.match(html, /<a href="https:\/\/tjm.art\/blog\/painting-animation-models\/">Watch the clip<\/a>/);
  assert.match(html, /<a href="\/play">Watch the clip<\/a>/);
  assert.doesNotMatch(html, /<p>\| Painting/);
});

test('alignment markers set left, center, and right classes', () => {
  const html = renderMarkdown('| Left | Center | Right | Default |\n| :--- | :---: | ---: | --- |\n| a | b | c | d |', []);
  assert.match(html, /<th scope="col" class="ta-left">Left<\/th>/);
  assert.match(html, /<th scope="col" class="ta-center">Center<\/th>/);
  assert.match(html, /<th scope="col" class="ta-right">Right<\/th>/);
  assert.match(html, /<th scope="col">Default<\/th>/);
  assert.match(html, /<td class="ta-left">a<\/td><td class="ta-center">b<\/td><td class="ta-right">c<\/td><td>d<\/td>/);
});

test('escaped pipes stay inside a cell, and cells keep inline formatting', () => {
  const html = renderMarkdown('| Name | Note |\n| --- | --- |\n| Oil \\| watercolor | **bold** and *italic* plus [site](https://tjm.art/) |', []);
  assert.match(html, /<td>Oil \| watercolor<\/td>/);
  assert.match(html, /<td><strong>bold<\/strong> and <em>italic<\/em> plus <a href="https:\/\/tjm.art\/">site<\/a><\/td>/);
});

test('table cells escape HTML and drop unsafe links the same way paragraphs do', () => {
  const html = renderMarkdown('| Title | Link |\n| --- | --- |\n| <script>alert(1)</script> | [click](javascript:alert(1)) |\n| Mail | [ok](mailto:studio@tjm.art) |', []);
  assert.doesNotMatch(html, /<script|javascript:/i);
  assert.match(html, /<td>&lt;script&gt;alert\(1\)&lt;\/script&gt;<\/td>/);
  assert.match(html, /<td>click\)<\/td>/);
  assert.match(html, /<td><a href="mailto:studio@tjm.art">ok<\/a><\/td>/);
  const paragraph = renderMarkdown('<script>alert(1)</script>\n\n[click](javascript:alert(1))\n\n[ok](mailto:studio@tjm.art)', []);
  assert.match(paragraph, /<p>&lt;script&gt;alert\(1\)&lt;\/script&gt;<\/p>/);
  assert.match(paragraph, /<p>click\)<\/p>/);
  assert.match(paragraph, /<p><a href="mailto:studio@tjm.art">ok<\/a><\/p>/);
  const quoted = renderMarkdown('| Quote |\n| --- |\n| [x](https://tjm.art/"onclick="alert(1)) |', []);
  const quotedParagraph = renderMarkdown('[x](https://tjm.art/"onclick="alert(1))', []);
  assert.match(quoted, /<a href="https:\/\/tjm.art\/&amp;quot;onclick=&amp;quot;alert\(1">x<\/a>/);
  assert.match(quotedParagraph, /<a href="https:\/\/tjm.art\/&amp;quot;onclick=&amp;quot;alert\(1">x<\/a>/);
  assert.doesNotMatch(quoted, /<a href="[^"]*" onclick=/);
});

test('ordinary pipes and malformed tables stay paragraphs or lists', () => {
  assert.equal(renderMarkdown('Use a pipe | in a sentence.', []), '<p>Use a pipe | in a sentence.</p>');
  assert.equal(renderMarkdown('Still | not a table', []), '<p>Still | not a table</p>');
  assert.equal(renderMarkdown('| not | a table |\n| still | not |', []), '<p>| not | a table |<br>| still | not |</p>');
  assert.equal(renderMarkdown('Name | Value\nno separator here', []), '<p>Name | Value<br>no separator here</p>');
  assert.equal(renderMarkdown('| a | b |\n| --- |', []), '<p>| a | b |<br>| --- |</p>');
  assert.equal(renderMarkdown('| a | b |\n| --- | xxx |', []), '<p>| a | b |<br>| --- | xxx |</p>');
  assert.equal(renderMarkdown('- one | two\n- three | four', []), '<ul><li>one | two</li><li>three | four</li></ul>');
  assert.equal(renderMarkdown('> quote | with pipe\n> more', []), '<blockquote><p>quote | with pipe<br>more</p></blockquote>');
});

test('existing Markdown without tables renders exactly as before', () => {
  assert.equal(renderMarkdown('A paragraph.\n\nSecond paragraph.', []), '<p>A paragraph.</p>\n<p>Second paragraph.</p>');
  assert.equal(
    renderMarkdown('## Heading\n\n- one\n- two | three\n\n1. first\n2. second\n\n> quote | with pipe\n> more', []),
    '<h2>Heading</h2>\n<ul><li>one</li><li>two | three</li></ul>\n<ol><li>first</li><li>second</li></ol>\n<blockquote><p>quote | with pipe<br>more</p></blockquote>',
  );
  assert.equal(
    renderMarkdown('**bold** and *italic* and [link](https://tjm.art/) and [bad](javascript:alert(1))', []),
    '<p><strong>bold</strong> and <em>italic</em> and <a href="https://tjm.art/">link</a> and bad)</p>',
  );
  assert.equal(
    renderMarkdown('<script>alert(1)</script>\n\n[click](javascript:alert(1))\n\nYou can pay with Bitcoin.', []),
    '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>\n<p>click)</p>\n<p class="pay-bitcoin"><strong>You can pay with Bitcoin.</strong></p>',
  );
});

test('tables without outer pipes still parse, and a second table is labeled separately', () => {
  const html = renderMarkdown('Name | Count\n--- | ---:\nRed | 2\n\n| Other |\n| --- |\n| x |', []);
  assert.match(html, /aria-label="Table"/);
  assert.match(html, /aria-label="Table 2"/);
  assert.match(html, /<th scope="col">Name<\/th><th scope="col" class="ta-right">Count<\/th>/);
  assert.match(html, /<td>Red<\/td><td class="ta-right">2<\/td>/);
});

test('a rendered story adds table CSS only when the body has a table', () => {
  const base = { slug: 'test-canvas', title: 'Test canvas', summary: 'Not a real painting.', published_on: '2026-12-01', updated_at: '2026-12-01T00:00:00.000Z', card_key: PHOTO.variants[0].key, social_key: 'blog/test-canvas/social.jpg', card_alt: 'A fake red square', status: 'published' };
  const plain = renderStory({ ...base, body_md: 'A paragraph.\n\n![A fake red square](photo:abcdef1234)' }, [PHOTO]);
  assert.equal(storyHasTable(plain), false);
  assert.doesNotMatch(plain, /\.table-scroll\{/);
  const withTable = renderStory({ ...base, body_md: `A paragraph.\n\n${SAMPLE}\n\n![A fake red square](photo:abcdef1234)` }, [PHOTO]);
  assert.match(withTable, /<table>/);
  assert.match(withTable, /\.table-scroll\{margin:0 0 1.25em;max-width:100%;overflow-x:auto/);
  assert.match(withTable, /min-width:46rem/);
  assert.equal(TABLE_STYLE.includes('overflow-x:auto'), true);
});

test('cards, descriptions, and feeds keep using the summary, not table Markdown', () => {
  const post = { slug: 'test-canvas', title: 'Test canvas', summary: 'A short card summary.', body_md: SAMPLE, published_on: '2026-12-01', updated_at: '2026-12-01T00:00:00.000Z', card_key: PHOTO.variants[0].key, social_key: 'blog/test-canvas/social.jpg', card_alt: 'A fake red square', status: 'published' };
  const page = renderStory(post, [PHOTO]);
  assert.match(page, /<meta name="description" content="A short card summary\.">/);
  assert.doesNotMatch(page, /<meta name="description" content="[^"]*Painting/);
  const card = cardHtml(post);
  assert.match(card, /<p>A short card summary\.<\/p>/);
  assert.doesNotMatch(card, /\| Painting \||---/);
  const stories = [{ href: '/blog/test-canvas/', title: post.title, summary: post.summary, datetime: post.published_on }];
  const rss = feedXml(stories, 'rss');
  const atom = feedXml(stories, 'atom');
  assert.match(rss, /<description>A short card summary\.<\/description>/);
  assert.match(atom, /<summary>A short card summary\.<\/summary>/);
  assert.doesNotMatch(rss, /\| Painting/);
  assert.doesNotMatch(atom, /\| Painting/);
});

test('preview of a draft with a table renders the HTML table', async () => {
  const live = env();
  const cookie = await signIn(live);
  await call('/blog-admin/api/save', live, { method: 'POST', cookie, json: { slug: 'test-canvas', title: 'Test canvas', summary: 'Not a real painting.', body: SAMPLE, date: '2026-12-02' } });
  const preview = await blogResponse(new Request('https://tjm.art/blog/test-canvas/?preview=1', { headers: { Cookie: cookie } }), live);
  assert.equal(preview.status, 200);
  const html = await preview.text();
  assert.match(html, /<th scope="col">Painting<\/th>/);
  assert.match(html, /class="table-scroll"/);
  assert.match(html, /\.table-scroll\{/);
});

test('a 300-row table with links stays under the story length limit', async () => {
  const rows = ['| Painting | Status | Service and model | What moves | Clip |', '| --- | --- | --- | --- | --- |'];
  for (let i = 1; i <= 300; i++) {
    rows.push(`| Painting ${i} with a longer studio title | animated | Animated in code (procedural animation of the painting) | Clouds drift, the water ripples, and the camera pans left to right along the wide panorama. | [Watch the clip](https://tjm.art/blog/painting-${i}/) |`);
  }
  const md = rows.join('\n');
  assert.ok(md.length > 60000, `expected a large table, got ${md.length}`);
  assert.ok(md.length < 100000, `300-row table is ${md.length} characters`);
  const html = renderMarkdown(md, []);
  assert.equal((html.match(/<tr>/g) || []).length, 301);
  const live = env();
  const cookie = await signIn(live);
  const saved = await call('/blog-admin/api/save', live, { method: 'POST', cookie, json: { slug: 'test-canvas', title: 'Test canvas', summary: 'Not a real painting.', body: md, date: '2026-12-02' } });
  assert.equal(saved.status, 200, await saved.clone().text());
  const tooLong = await call('/blog-admin/api/save', live, { method: 'POST', cookie, json: { slug: 'test-canvas', title: 'Test canvas', summary: 'Not a real painting.', body: 'x'.repeat(100001), date: '2026-12-02' } });
  assert.equal(tooLong.status, 400);
  assert.match(await tooLong.text(), /too long/);
});
