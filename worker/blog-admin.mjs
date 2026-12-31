// /blog-admin/: write a story, drop in photos, preview, then press Publish.
// Password is the Worker secret BLOG_ADMIN_PASSWORD. Nothing here publishes on its own.
import { STATIC_BLOG_SLUGS } from '../src/content/blog/static-slugs.mjs';
import { authed, bearerToken, clientIp, cookieHeader, loginAllowed, LOGIN_FAIL_DELAY_MS, noteLoginFail, noteLoginOk, same, secretsAreDistinct, sessionCookie } from './blog-auth.mjs';
import { IMAGE_ORIGIN, isGlb, isWebp, jpegSize, MAX_IMAGE_BYTES, MAX_MODEL_BYTES, modelKey, photoKey, socialKey, validBase, validHash, validModelName, validSlug, variantHeight, variantWidths, writeImage } from './blog-images.mjs';
import { safeModelUrl } from './blog-markdown.mjs';
import { publishProblems } from './blog-render.mjs';
import { anyPost, bumpRevision, listAll, photosFor, tablesReady } from './blog-store.mjs';
import { DEFAULT_HERO_CLIPS } from '../src/data/hero-clips.mjs';
import { putHeroMedia, readHeroManifest, saveHeroManifest } from './hero-manifest.mjs';

const RESERVED = new Set([...STATIC_BLOG_SLUGS, 'index']);
const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
const MISSING_SECRET = 'Set the BLOG_ADMIN_PASSWORD Worker secret. The editor does nothing until that secret exists.';
const MISSING_TOKEN = 'Set the BLOG_API_TOKEN Worker secret. The assistant API does nothing until that secret exists.';
const SAME_SECRET = 'BLOG_API_TOKEN must be different from BLOG_ADMIN_PASSWORD.';
const MISSING_TABLES = 'Apply catalog/d1/blog-schema.sql to the tjm-catalog database.';
const API_SCOPE = 'blog-api';

const line = (value, max) => {
  const s = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (s.length > max) throw Error('That text is too long.');
  return s;
};

async function stored(bucket, key) {
  if (!bucket) return false;
  if (typeof bucket.head === 'function') return !!(await bucket.head(key));
  const hit = await bucket.get(key);
  return !!hit;
}

export async function blogAdmin(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/blog-admin' && request.method === 'GET') {
    return new Response(PAGE, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'same-origin',
      },
    });
  }
  if (!path.startsWith('/blog-admin/api/')) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  if (!env.CATALOG_DB) return json({ error: 'The catalog database is not connected.' }, 503);
  const op = path.slice('/blog-admin/api/'.length);
  const db = env.CATALOG_DB;
  const machine = !!bearerToken(request);
  try {
    if (!await tablesReady(db)) return json({ error: MISSING_TABLES }, 503);
    if (machine) {
      const denied = await machineGate(request, env, db);
      if (denied) return denied;
    } else {
      if (!env.BLOG_ADMIN_PASSWORD) return json({ error: MISSING_SECRET }, 503);
      if (request.method !== 'GET' && request.method !== 'HEAD' && request.headers.get('Origin') !== url.origin) return json({ error: 'Wrong origin.' }, 403);
    }
    if (!machine && op === 'login' && request.method === 'POST') {
      const ip = clientIp(request);
      if (!await loginAllowed(db, ip)) return json({ error: 'Too many tries. Wait 15 minutes.' }, 429);
      const { password } = await request.json().catch(() => ({}));
      if (!password || !await same(password, env.BLOG_ADMIN_PASSWORD)) {
        await new Promise(r => setTimeout(r, LOGIN_FAIL_DELAY_MS));
        await noteLoginFail(db, ip);
        return json({ error: 'Wrong password.' }, 403);
      }
      await noteLoginOk(db, ip);
      return json({ ok: true }, 200, { 'Set-Cookie': await sessionCookie(env.BLOG_ADMIN_PASSWORD) });
    }
    if (op === 'logout' && request.method === 'POST') return json({ ok: true }, 200, { 'Set-Cookie': cookieHeader('', 0) });
    if (op === 'session' && request.method === 'GET') {
      if (!machine && !await authed(request, env)) return json({ ok: false }, 401);
      return json({ ok: true, machine });
    }
    if (!machine && !await authed(request, env)) return json({ error: 'Sign in first.' }, 401);
    if (op === 'posts' && request.method === 'GET') {
      const posts = (await listAll(db)).map(({ body_md, ...rest }) => rest);
      return json({ posts });
    }
    if (op === 'post' && request.method === 'GET') {
      const slug = url.searchParams.get('slug') || '';
      const post = await anyPost(db, slug);
      if (!post) return json({ error: 'No story with that address.' }, 404);
      return json({ post, photos: await photosFor(db, slug) });
    }
    if (op === 'save' && request.method === 'POST') return json(await savePost(db, await request.json().catch(() => ({})), { machine }));
    if (op === 'publish' && request.method === 'POST') return json(await setStatus(db, await request.json().catch(() => ({})), 'published', { machine }));
    if (op === 'unpublish' && request.method === 'POST') return json(await setStatus(db, await request.json().catch(() => ({})), 'draft', { machine }));
    if (op === 'photo' && request.method === 'PUT') return jsonResult(await putPhoto(env, url, request));
    if (op === 'photo/done' && request.method === 'POST') return json(await finishPhoto(env, await request.json().catch(() => ({}))));
    if (op === 'social' && request.method === 'PUT') return jsonResult(await putSocial(env, url, request));
    if (op === 'model' && request.method === 'PUT') return jsonResult(await putModel(env, url, request));
    if (op === 'hero' && request.method === 'GET') return json({ ...(await readHeroManifest(env, { includeDisabled: true })), defaults: DEFAULT_HERO_CLIPS });
    if (op === 'hero' && request.method === 'POST') return json(await saveHeroManifest(env, await request.json().catch(() => ({}))));
    if (op === 'hero/media' && request.method === 'PUT') return jsonResult(await putHeroMedia(env, url, request));
    return json({ error: 'Unknown request.' }, 404);
  } catch (error) {
    const message = error?.message || 'Request failed.';
    const unavailable = /no such table|not configured|blog-schema|BLOG_ADMIN_PASSWORD/i.test(message);
    return json({ error: /no such table/i.test(message) ? MISSING_TABLES : message }, unavailable ? 503 : 400);
  }
}

async function machineGate(request, env, db) {
  if (!env.BLOG_API_TOKEN) return json({ error: MISSING_TOKEN }, 503);
  if (!await secretsAreDistinct(env)) return json({ error: SAME_SECRET }, 503);
  const ip = clientIp(request);
  if (!await loginAllowed(db, ip, Date.now(), API_SCOPE)) return json({ error: 'Too many tries. Wait 15 minutes.' }, 429);
  if (!await same(bearerToken(request), env.BLOG_API_TOKEN)) {
    await new Promise(r => setTimeout(r, LOGIN_FAIL_DELAY_MS));
    await noteLoginFail(db, ip, Date.now(), API_SCOPE);
    return json({ error: 'Wrong token.' }, 401);
  }
  await noteLoginOk(db, ip, API_SCOPE);
  return null;
}

function jsonResult(result) {
  if (result?.conflict) return json({ error: result.error }, 409);
  return json(result);
}

function publishFlag(body, machine) {
  if (!machine || body.publish == null || body.publish === false) return false;
  if (body.publish === true) return true;
  throw Error('Pass publish=true to publish. Otherwise the story stays a draft.');
}

async function savePost(db, body, { machine = false } = {}) {
  const slug = String(body.slug || '').toLowerCase();
  if (!validSlug(slug)) throw Error('Use a slug like my-new-story.');
  const title = line(body.title, 200);
  if (!title) throw Error('A title is required.');
  const summary = line(body.summary, 400);
  const markdown = String(body.body ?? '').replace(/\r\n/g, '\n');
  if (markdown.length > 100000) throw Error('The story is too long.');
  const date = String(body.date || '').trim();
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error('Use a date like 2026-12-01.');
  const override = body.bitcoinOverride ? 1 : 0;
  const wantPublish = publishFlag(body, machine);
  const now = new Date().toISOString();
  const cur = await anyPost(db, slug);
  if (!cur && RESERVED.has(slug)) throw Error('That address is already used by a story on the site.');
  if (machine && cur?.status === 'published' && !wantPublish) throw Error('This story is already live. Pass publish=true to update it, or unpublish it first.');
  let cardKey = cur?.card_key || null;
  let cardAlt = cur?.card_alt || '';
  let hero = cur?.hero_id || null;
  if (body.heroId) {
    const id = String(body.heroId);
    if (!validHash(id)) throw Error('Choose a photo that was uploaded for this story.');
    const photos = await photosFor(db, slug);
    const photo = photos.find(item => item.id === id);
    if (!photo) throw Error('Upload the card photo before choosing it.');
    const pick = photo.variants.find(item => item.width >= 960) || photo.variants[photo.variants.length - 1];
    if (!pick) throw Error('That photo has no sizes yet.');
    cardKey = pick.key;
    cardAlt = photo.alt;
    hero = id;
  }
  const next = {
    slug, title, summary, body_md: markdown, published_on: date || cur?.published_on || null,
    updated_at: now, status: cur?.status || 'draft', card_key: cardKey, card_alt: cardAlt,
    social_key: cur?.social_key || null, bitcoin_override: override, hero_id: hero,
  };
  if (cur?.status === 'published') {
    const problems = publishProblems(next, await photosFor(db, slug));
    if (problems.length) throw Error(problems[0]);
  }
  if (!cur) {
    await db.prepare(`INSERT INTO blog_posts (slug, title, summary, body_md, published_on, updated_at, created_at, status, card_key, card_alt, social_key, bitcoin_override, hero_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, NULL, ?, ?)`).bind(slug, title, summary, markdown, next.published_on, now, now, cardKey, cardAlt, override, hero).run();
  } else {
    await db.prepare(`UPDATE blog_posts SET title=?, summary=?, body_md=?, published_on=?, updated_at=?, card_key=?, card_alt=?, bitcoin_override=?, hero_id=? WHERE slug=?`)
      .bind(title, summary, markdown, next.published_on, now, cardKey, cardAlt, override, hero, slug).run();
    if (cur.status === 'published') await bumpRevision(db);
  }
  if (wantPublish) {
    const published = await setStatus(db, { ...body, slug, publish: true }, 'published', { machine: true });
    return { ...published, slug, preview: `/blog/${slug}/?preview=1` };
  }
  return { ok: true, slug, status: cur?.status || 'draft', preview: `/blog/${slug}/?preview=1` };
}

async function setStatus(db, body, status, { machine = false } = {}) {
  const slug = String(body.slug || '');
  const cur = await anyPost(db, slug);
  if (!cur) throw Error('Save the story before publishing it.');
  if (status === 'published' && machine && body.publish !== true) throw Error('Pass publish=true to publish. Otherwise the story stays a draft.');
  const now = new Date().toISOString();
  if (status === 'published') {
    const post = { ...cur, bitcoin_override: body.bitcoinOverride ? 1 : cur.bitcoin_override };
    if (body.bitcoinOverride) {
      await db.prepare('UPDATE blog_posts SET bitcoin_override=1, updated_at=? WHERE slug=?').bind(now, slug).run();
      post.bitcoin_override = 1;
      post.updated_at = now;
    }
    const problems = publishProblems(post, await photosFor(db, slug));
    if (problems.length) throw Error(problems.join(' '));
    await db.prepare(`UPDATE blog_posts SET status='published', published_on=?, updated_at=? WHERE slug=?`).bind(post.published_on, now, slug).run();
  } else {
    await db.prepare(`UPDATE blog_posts SET status='draft', updated_at=? WHERE slug=?`).bind(now, slug).run();
  }
  const revision = await bumpRevision(db);
  return { ok: true, status, revision, url: `/blog/${slug}/` };
}

async function putPhoto(env, url, request) {
  const slug = url.searchParams.get('slug') || '';
  const id = url.searchParams.get('id') || '';
  const base = url.searchParams.get('base') || '';
  const width = Number(url.searchParams.get('width'));
  const sourceWidth = Number(url.searchParams.get('sw'));
  const sourceHeight = Number(url.searchParams.get('sh'));
  if (!validSlug(slug) || !validHash(id) || !validBase(base)) throw Error('That photo name is not allowed.');
  if (!await anyPost(env.CATALOG_DB, slug)) throw Error('Save the story before uploading a photo.');
  if (!variantWidths(sourceWidth).includes(width) || sourceHeight < 1 || sourceHeight > 12000) throw Error('That photo size is not one this story uses.');
  if (request.headers.get('Content-Type') !== 'image/webp') throw Error('Upload WebP.');
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength < 100 || bytes.byteLength > MAX_IMAGE_BYTES || !isWebp(bytes)) throw Error('That file is not a WebP image.');
  const key = photoKey(slug, base, id, width);
  const wrote = await writeImage(env.IMAGES, key, bytes, 'image/webp', url.searchParams.get('replace') === '1');
  if (wrote.conflict) return { error: 'That photo is already stored. Confirm replace to overwrite it.', conflict: true, status: 409 };
  return { ok: true, key, unchanged: !!wrote.unchanged };
}

async function finishPhoto(env, body) {
  const slug = String(body.slug || '');
  const id = String(body.id || '');
  const base = String(body.base || '');
  const alt = line(body.alt, 300);
  const width = Number(body.width);
  const height = Number(body.height);
  if (!alt) throw Error('Every photo needs alt text.');
  if (!validSlug(slug) || !validHash(id) || !validBase(base)) throw Error('That photo name is not allowed.');
  const post = await anyPost(env.CATALOG_DB, slug);
  if (!post) throw Error('Save the story before uploading a photo.');
  const widths = variantWidths(width);
  if (!widths.length || height < 1) throw Error('That photo has no usable size.');
  const variants = widths.map(w => ({ key: photoKey(slug, base, id, w), width: w, height: variantHeight(width, height, w) }));
  for (const variant of variants) {
    if (!await stored(env.IMAGES, variant.key)) throw Error('Upload the photo again. A size is missing.');
  }
  const now = new Date().toISOString();
  await env.CATALOG_DB.prepare(`INSERT INTO blog_photos (id, slug, alt, base, width, height, variants_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug, id) DO UPDATE SET alt=excluded.alt, base=excluded.base, width=excluded.width, height=excluded.height, variants_json=excluded.variants_json`)
    .bind(id, slug, alt, base, width, height, JSON.stringify(variants), now).run();
  if (body.card || !post.card_key) {
    const pick = variants.find(item => item.width >= 960) || variants[variants.length - 1];
    await env.CATALOG_DB.prepare('UPDATE blog_posts SET card_key=?, card_alt=?, hero_id=?, updated_at=? WHERE slug=?').bind(pick.key, alt, id, now, slug).run();
    if (post.status === 'published') await bumpRevision(env.CATALOG_DB);
  }
  return { ok: true, id, variants };
}

async function putSocial(env, url, request) {
  const slug = url.searchParams.get('slug') || '';
  if (!validSlug(slug)) throw Error('Use a slug like my-new-story.');
  const post = await anyPost(env.CATALOG_DB, slug);
  if (!post) throw Error('Save the story before uploading a photo.');
  if (request.headers.get('Content-Type') !== 'image/jpeg') throw Error('Upload a JPEG share image.');
  const bytes = await request.arrayBuffer();
  const size = jpegSize(bytes);
  if (!size || size.width !== 1200 || size.height !== 630 || bytes.byteLength > MAX_IMAGE_BYTES) throw Error('The share image must be a 1200 by 630 JPEG.');
  const key = socialKey(slug);
  const wrote = await writeImage(env.IMAGES, key, bytes, 'image/jpeg', url.searchParams.get('replace') === '1');
  if (wrote.conflict) return { error: 'The share image is already stored. Confirm replace to overwrite it.', conflict: true, status: 409 };
  const now = new Date().toISOString();
  await env.CATALOG_DB.prepare('UPDATE blog_posts SET social_key=?, updated_at=? WHERE slug=?').bind(key, now, slug).run();
  if (post.status === 'published') await bumpRevision(env.CATALOG_DB);
  return { ok: true, key };
}

async function putModel(env, url, request) {
  const slug = url.searchParams.get('slug') || '';
  const name = String(url.searchParams.get('name') || '').toLowerCase();
  if (!validSlug(slug) || !validModelName(name)) throw Error('Use a .glb file name with letters, digits, dot, dash, or underscore.');
  if (!await anyPost(env.CATALOG_DB, slug)) throw Error('Save the story before uploading a 3D model.');
  const type = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (type && type !== 'model/gltf-binary' && type !== 'application/octet-stream') throw Error('Upload a .glb file.');
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength < 12 || bytes.byteLength > MAX_MODEL_BYTES || !isGlb(bytes)) throw Error('That file is not a .glb model.');
  const key = modelKey(slug, name);
  const href = `${IMAGE_ORIGIN}/${key}`;
  if (!safeModelUrl(href)) throw Error('That model address is not allowed.');
  const wrote = await writeImage(env.IMAGES, key, bytes, 'model/gltf-binary', url.searchParams.get('replace') === '1');
  if (wrote.conflict) return { error: 'That model is already stored. Confirm replace to overwrite it.', conflict: true, status: 409 };
  return { ok: true, key, url: href, unchanged: !!wrote.unchanged };
}

export const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Stories admin</title>
<style>
body{margin:0;background:#fff;color:#2c2924;font:16px/1.5 Inter,system-ui,sans-serif}
header{display:flex;gap:12px;align-items:center;padding:14px 20px;background:#2c2924;color:#fff}
header a{color:#fff;text-decoration:none;font-weight:600}
header h1{font-size:18px;margin:0 auto 0 0;font-weight:600}
main{display:grid;grid-template-columns:280px 1fr;gap:24px;padding:20px;max-width:1180px;margin:0 auto}
@media(max-width:800px){main{grid-template-columns:1fr}}
#list button,#tools button,button{font:inherit;padding:8px 12px;cursor:pointer;border:1px solid #d8cfc2;background:#fff;border-radius:6px}
#list button{display:block;width:100%;text-align:left;border-radius:0;border-left:0;border-right:0}
#list button[aria-current]{background:#fafafa}
label{display:block;margin:12px 0 4px;font-size:.9rem}
input[type=text],input[type=date],textarea,select{width:100%;box-sizing:border-box;font:inherit;padding:8px;border:1px solid #d8cfc2;border-radius:6px}
textarea{min-height:280px;resize:vertical}
#drop,#modelbox{border:1px dashed #d8cfc2;border-radius:8px;padding:16px;background:#fafafa;margin:12px 0}
#modelbox model-viewer{display:block;width:100%;height:320px;background:#1b1d22;margin-top:12px}
#modelbox model-viewer[hidden],#modelbox[hidden]{display:none}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:12px 0}
.msg{min-height:1.4em}
.err{color:#9c3e32}
iframe{width:100%;height:640px;border:1px solid #d8cfc2;border-radius:8px;background:#fff}
.check{display:flex;gap:8px;align-items:flex-start;margin:14px 0}
.check input{margin-top:4px}
small{color:#6f685e}

.tabs{display:flex;gap:8px;padding:10px 20px;border-bottom:1px solid #d8cfc2;background:#fafafa;max-width:1180px;margin:0 auto}
.tabs[hidden]{display:none}
.tabs button{font:inherit;padding:8px 14px;border:1px solid #d8cfc2;background:#fff;border-radius:6px;cursor:pointer}
.tabs button[aria-current="page"]{background:#2c2924;color:#fff;border-color:#2c2924}
.hero-admin{max-width:980px;margin:0 auto;padding:20px}
.hero-admin[hidden]{display:none}
main[hidden]{display:none}
.hero-list{display:flex;flex-direction:column;gap:10px;margin:14px 0}
.hero-card{display:grid;grid-template-columns:120px 1fr auto;gap:14px;align-items:start;padding:12px;border:1px solid #d8cfc2;border-radius:8px;background:#fff}
.hero-card.is-off{opacity:.58;background:#faf8f5}
.hero-card.is-drag{outline:2px dashed #2c2924}
.hero-thumb{width:120px;height:68px;object-fit:cover;border-radius:6px;background:#1a1614;display:block}
.hero-meta strong{display:block;font-size:1rem}
.hero-meta small{display:block;word-break:break-all}
.hero-actions{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.hero-box{border:1px solid #d8cfc2;border-radius:8px;padding:16px;background:#fafafa;margin:16px 0}
.hero-box h3{margin:0 0 8px;font-size:1.05rem}
.hero-edit{margin-top:8px;padding-top:8px;border-top:1px solid #e7dfd4}
.hero-edit[hidden]{display:none}
.hero-primary{background:#2c2924;color:#fff;border-color:#2c2924}
@media(max-width:700px){.hero-card{grid-template-columns:1fr}.hero-thumb{width:100%;height:140px}}
</style></head><body>
<header><h1><a href="/">TJ Murphy</a> · Site admin</h1><button id="logout" hidden>Sign out</button></header>
<nav id="tabs" class="tabs" hidden><button type="button" id="tab-stories" aria-current="page">Stories</button><button type="button" id="tab-hero">Homepage Carousel</button></nav>
<div id="login" style="max-width:520px;padding:32px 20px">
<p>Write a story, add photos, look at the preview, then press Publish. Nothing goes on the site until you do. This page needs its own password, stored as the Worker secret BLOG_ADMIN_PASSWORD.</p>
<form id="lf"><label>Password <input type="password" id="pw" autocomplete="current-password" required></label><button>Sign in</button><p class="msg err" id="lm"></p></form>
</div>
<main id="app" hidden>
<div>
<p><button id="newer" type="button">New story</button></p>
<div id="list"></div>
</div>
<div>
<p id="state" class="msg"></p>
<form id="form">
<label>Title <input type="text" id="title" required></label>
<label>Address <input type="text" id="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" required> <small>This becomes /blog/your-address/. It cannot be changed after the first save.</small></label>
<label>Date <input type="date" id="date" required></label>
<label>Summary <input type="text" id="summary" maxlength="400" required> <small>Shown on the story card.</small></label>
<label>Story <textarea id="body"></textarea></label>
<div id="drop">Drop photos here, or choose a file. The browser makes the 480, 960, and 1600 WebP sizes, and the share image.</div>
<label>Alt text <input type="text" id="alt" placeholder="What the photo shows"></label>
<p class="row"><input type="file" id="file" accept="image/*"> <label class="check"><input type="checkbox" id="makecard" checked> <span>Use this photo as the card and the share image</span></label></p>
<label>Card image <select id="hero"></select></label>
<p class="row"><button type="button" id="insertmodel">Insert 3D Model</button></p>
<div id="modelbox" hidden>
<p><small>Paste an R2 address such as https://img.tjm.art/blog/your-story/piece.glb, or upload a .glb. Poster, alt text, and caption are optional except the alt text.</small></p>
<label>Model URL <input type="text" id="modelsrc" placeholder="https://img.tjm.art/blog/your-story/piece.glb"></label>
<label>Poster image URL <input type="text" id="modelposter" placeholder="https://img.tjm.art/blog/your-story/poster.jpg"></label>
<label>Model alt text <input type="text" id="modelalt" placeholder="What the 3D model shows"></label>
<label>Caption <input type="text" id="modelcaption" placeholder="Drag to rotate, pinch or scroll to zoom."></label>
<p class="row"><input type="file" id="modelfile" accept=".glb,model/gltf-binary"> <button type="button" id="modelupload">Upload .glb</button> <button type="button" id="modelinsert">Add to story</button> <button type="button" id="modelclose">Close</button></p>
<model-viewer id="modelpreview" camera-controls auto-rotate camera-orbit="20deg 80deg auto" min-camera-orbit="auto auto 50%" max-camera-orbit="auto auto 200%" touch-action="pan-y" shadow-intensity="1" loading="lazy" style="width:100%;height:320px;background:#1b1d22" hidden></model-viewer>
</div>
<div class="row" id="tools">
<button type="submit">Save</button>
<button type="button" id="preview">Preview</button>
<button type="button" id="publish">Publish</button>
<button type="button" id="unpublish" hidden>Unpublish</button>
</div>
<p class="msg" id="m"></p>
</form>
<iframe id="frame" title="Story preview" hidden></iframe>
</div>
</main>
<section id="heroapp" class="hero-admin" hidden>
  <div class="row" style="justify-content:space-between">
    <div>
      <h2 style="margin:0">Homepage Hero Carousel</h2>
      <small id="herostatus">Loading…</small>
    </div>
    <div class="row" style="margin:0">
      <button type="button" id="herosave" class="hero-primary">Save carousel</button>
      <button type="button" id="heroreset">Reset to defaults</button>
    </div>
  </div>
  <p class="msg" id="heromsg"></p>
  <div id="herolist" class="hero-list"></div>

  <div class="hero-box">
    <h3>Upload &amp; transcode a new video clip</h3>
    <p><small>Converts your video in the browser to a muted 1280px 24 fps H.264 MP4 (faststart), VP9 WebM, and WebP poster, then uploads to R2 under <code>hero/uploads/</code>. Best for short loops (5–20 s, under ~50 MB). Keep this tab open until upload finishes, then click Save carousel.</small></p>
    <div class="row">
      <label style="flex:1;min-width:180px;margin:0">Clip ID <input type="text" id="hupid" placeholder="10-my-painting"></label>
      <label style="flex:1;min-width:180px;margin:0">Title <input type="text" id="huptitle" placeholder="My Painting"></label>
    </div>
    <p class="row"><input type="file" id="hupfile" accept="video/*"></p>
    <label class="check"><input type="checkbox" id="hupwebm" checked> <span>Also generate VP9 WebM (matches existing hero clips; takes ~20–90 s in browser; uncheck for fast MP4 + poster only)</span></label>
    <p class="row"><button type="button" id="hupgo" class="hero-primary">Transcode &amp; upload</button></p>
    <p class="msg" id="hupmsg"></p>
    <details style="margin-top:10px">
      <summary style="cursor:pointer;font-size:.9rem">Or upload pre-encoded MP4 / WebM / WebP files directly</summary>
      <p><small>Upload already-encoded files directly to R2 <code>hero/uploads/</code> without browser transcoding.</small></p>
      <div class="row">
        <label style="flex:1;min-width:160px;margin:0">Poster (.webp) <input type="file" id="hrawposter" accept="image/webp,.webp"></label>
        <label style="flex:1;min-width:160px;margin:0">MP4 (.mp4) <input type="file" id="hrawmp4" accept="video/mp4,.mp4"></label>
        <label style="flex:1;min-width:160px;margin:0">WebM (.webm, optional) <input type="file" id="hrawwebm" accept="video/webm,.webm"></label>
      </div>
      <p class="row"><button type="button" id="hrawgo">Upload pre-encoded files</button></p>
    </details>
  </div>

  <div class="hero-box">
    <h3>Add clip by URL</h3>
    <p><small>URLs must be on <code>https://img.tjm.art/</code> (or a same-origin path starting with <code>/</code>). After adding, click Save carousel to go live in ~30 seconds.</small></p>
    <div class="row">
      <label style="flex:1;min-width:180px;margin:0">Clip ID <input type="text" id="haddid" placeholder="10-new-clip"></label>
      <label style="flex:1;min-width:180px;margin:0">Title <input type="text" id="haddtitle" placeholder="New Clip"></label>
    </div>
    <label>Poster URL (.webp / .jpg / .png) <input type="text" id="haddposter" placeholder="https://img.tjm.art/hero/v1/10-new-clip-poster.webp"></label>
    <label>MP4 URL (.mp4) <input type="text" id="haddmp4" placeholder="https://img.tjm.art/hero/v1/10-new-clip.mp4"></label>
    <label>WebM URL (.webm, optional) <input type="text" id="haddwebm" placeholder="https://img.tjm.art/hero/v1/10-new-clip.webm"></label>
    <p class="row"><button type="button" id="haddgo">Add to list</button></p>
  </div>
</section>
<script type="module" src="/blog/vendor/model-viewer-4.4.0.min.js"></script>
<script>
const $=function(s){return document.querySelector(s);};
let posts=[], current=null, slugLocked=false, timer=0, files={};
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function api(p,o){
  o=o||{};
  return fetch('/blog-admin/api/'+p,{credentials:'same-origin',method:o.method||'GET',headers:Object.assign({},o.json?{'Content-Type':'application/json'}:{},o.headers||{}),body:o.json?JSON.stringify(o.json):o.body}).then(function(r){
    return (r.headers.get('Content-Type')||'').indexOf('json')>=0?r.json().then(function(j){return {r:r,j:j};}):Promise.resolve({r:r,j:null});
  }).then(function(x){
    if(x.r.status===409){var err=Error((x.j&&x.j.error)||'Already stored'); err.conflict=true; throw err;}
    if(!x.r.ok)throw Error((x.j&&x.j.error)||x.r.statusText);
    return x.j;
  });
}
function today(){return new Date().toLocaleDateString('en-CA',{timeZone:'America/Los_Angeles'});}
function slugify(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80);}
function say(text, bad){var n=$('#m'); n.textContent=text||''; n.className=bad?'msg err':'msg';}
function payload(){return {slug:$('#slug').value.trim(), title:$('#title').value.trim(), summary:$('#summary').value.trim(), body:$('#body').value, date:$('#date').value, heroId:$('#hero').value};}
function save(){
  var body=payload();
  if(!body.slug||!body.title){say('Add a title and an address first.', true); return Promise.reject(Error('missing'));}
  return api('save',{method:'POST',json:body}).then(function(res){
    slugLocked=true; $('#slug').readOnly=true; current=res.slug; say(res.status==='published'?'Saved. The live story is updated.':'Saved as a draft.');
    return loadList();
  }).catch(function(err){if(err.message!=='missing')say(err.message,true); throw err;});
}
function loadList(){
  return api('posts').then(function(data){
    posts=data.posts||[];
    $('#list').innerHTML=posts.map(function(p){
      return '<button type="button" data-slug="'+esc(p.slug)+'"'+(p.slug===current?' aria-current="true"':'')+'>'+esc(p.title)+'<br><small>'+esc(p.status)+' · '+esc(p.published_on||'no date')+'</small></button>';
    }).join('')||'<p><small>No stories yet.</small></p>';
  });
}
function fill(data){
  var p=data.post, photos=data.photos||[];
  current=p.slug; slugLocked=true;
  $('#title').value=p.title||''; $('#slug').value=p.slug; $('#slug').readOnly=true;
  $('#date').value=p.published_on||today(); $('#summary').value=p.summary||''; $('#body').value=p.body_md||'';
  $('#hero').innerHTML=photos.map(function(photo){return '<option value="'+esc(photo.id)+'"'+(photo.id===p.hero_id?' selected':'')+'>'+esc(photo.alt||photo.id)+'</option>';}).join('');
  $('#unpublish').hidden=p.status!=='published';
  $('#state').textContent=p.status==='published'?'This story is live. Save updates the live page. Unpublish takes it off the site.':'Draft. Preview does not list it. Publish is what makes it live.';
}
function openPost(slug){
  return api('post?slug='+encodeURIComponent(slug)).then(fill).catch(function(err){say(err.message,true);});
}
function blank(){
  current=null; slugLocked=false; $('#form').reset(); $('#slug').readOnly=false; $('#date').value=today();
  $('#hero').innerHTML=''; $('#unpublish').hidden=true; $('#frame').hidden=true; $('#state').textContent='New draft. Nothing is public.';
  say('');
}
function widths(n){var out=[]; [480,960,1600].forEach(function(w){if(w<n)out.push(w);}); if(n<=1600)out.push(n); else out.push(1600); return out;}
function blobOf(bmp,w,h,type,q){
  var c=document.createElement('canvas'); c.width=w; c.height=h;
  var g=c.getContext('2d'); g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high';
  if(type==='image/jpeg'){g.fillStyle='rgb(244,239,232)'; g.fillRect(0,0,w,h);} 
  g.drawImage(bmp,0,0,w,h);
  return new Promise(function(resolve,reject){c.toBlob(function(blob){blob?resolve(blob):reject(Error('This browser could not make the image.'));},type,q);});
}
function sha10(buf){return crypto.subtle.digest('SHA-256',buf).then(function(d){return Array.from(new Uint8Array(d)).map(function(b){return b.toString(16).padStart(2,'0');}).join('').slice(0,10);});}
function putFile(path, blob, type){
  return fetch('/blog-admin/api/'+path,{method:'PUT',credentials:'same-origin',headers:{'Content-Type':type},body:blob}).then(function(r){
    return r.json().catch(function(){return null;}).then(function(j){return {r:r,j:j};});
  }).then(function(x){
    if(x.r.status===409){
      if(!confirm((x.j&&x.j.error)||'Replace the stored file?'))throw Error('Left the existing file in place.');
      var join=path.indexOf('?')>=0?'&':'?';
      return fetch('/blog-admin/api/'+path+join+'replace=1',{method:'PUT',credentials:'same-origin',headers:{'Content-Type':type},body:blob}).then(function(r){
        return r.json().then(function(j){if(!r.ok)throw Error(j.error||r.statusText); return j;});
      });
    }
    if(!x.r.ok)throw Error((x.j&&x.j.error)||x.r.statusText);
    return x.j;
  });
}
function uploadSocial(slug, bmp){
  var w=bmp.width,h=bmp.height,maxW=1140,maxH=590,scale=Math.min(maxW/w,maxH/h,1);
  var dw=Math.max(1,Math.round(w*scale)), dh=Math.max(1,Math.round(h*scale));
  var c=document.createElement('canvas'); c.width=1200; c.height=630;
  var g=c.getContext('2d'); g.fillStyle='rgb(244,239,232)'; g.fillRect(0,0,1200,630);
  g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high';
  g.drawImage(bmp,(1200-dw)/2,(630-dh)/2,dw,dh);
  return new Promise(function(resolve,reject){c.toBlob(function(blob){blob&&blob.type==='image/jpeg'?resolve(blob):reject(Error('This browser cannot make the JPEG share image. Use Chrome, Edge, or Firefox.'));},'image/jpeg',0.84);})
    .then(function(blob){return putFile('social?slug='+encodeURIComponent(slug), blob, 'image/jpeg');});
}
function uploadOne(file, alt, asCard){
  var slug=$('#slug').value.trim();
  return file.arrayBuffer().then(function(buf){return sha10(buf).then(function(id){return {buf:buf,id:id};});}).then(function(got){
    return createImageBitmap(file,{imageOrientation:'from-image'}).then(function(bmp){
      var base=(file.name||'photo').toLowerCase().replace(/\\.[a-z0-9]+$/,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'photo';
      var list=widths(bmp.width);
      var chain=Promise.resolve();
      list.forEach(function(w){
        chain=chain.then(function(){
          var h=Math.max(1,Math.round(w*bmp.height/bmp.width));
          say('Preparing '+w+' px…');
          return blobOf(bmp,w,h,'image/webp',0.8).then(function(blob){
            if(blob.type!=='image/webp')throw Error('This browser cannot make WebP. Use Chrome, Edge, or Firefox.');
            var q='photo?slug='+encodeURIComponent(slug)+'&id='+got.id+'&base='+encodeURIComponent(base)+'&width='+w+'&sw='+bmp.width+'&sh='+bmp.height;
            return putFile(q, blob, 'image/webp');
          });
        });
      });
      return chain.then(function(){
        return api('photo/done',{method:'POST',json:{slug:slug,id:got.id,base:base,alt:alt,width:bmp.width,height:bmp.height,card:!!asCard}});
      }).then(function(){
        files[got.id]=file;
        if($('#body').value.indexOf('photo:'+got.id)<0){
          var gap=$('#body').value&&!$('#body').value.endsWith('\\n')?'\\n\\n':'';
          $('#body').value=$('#body').value+gap+'!['+alt.replace(/\\]/g,'')+'](photo:'+got.id+')';
        }
        if(asCard)return uploadSocial(slug,bmp);
      }).then(function(){bmp.close&&bmp.close(); return save();}).then(function(){return openPost(slug);});
    });
  });
}
$('#lf').onsubmit=function(e){e.preventDefault(); api('login',{method:'POST',json:{password:$('#pw').value}}).then(function(){$('#pw').value=''; return boot();}).catch(function(err){$('#lm').textContent=err.message;});};
$('#logout').onclick=function(){api('logout',{method:'POST'}).then(function(){location.reload();});};
$('#newer').onclick=blank;
$('#list').onclick=function(e){var b=e.target.closest('button[data-slug]'); if(b)openPost(b.getAttribute('data-slug'));};
$('#title').oninput=function(){if(!slugLocked)$('#slug').value=slugify($('#title').value); schedule();};
$('#slug').oninput=function(){slugLocked=$('#slug').value!==slugify($('#title').value);};
['summary','body','date'].forEach(function(id){$('#'+id).oninput=schedule;});
function schedule(){
  clearTimeout(timer);
  if(!current)return;
  if(!$('#unpublish').hidden)return;
  timer=setTimeout(function(){save().catch(function(){});},1500);
}
$('#form').onsubmit=function(e){e.preventDefault(); save().catch(function(){});};
$('#preview').onclick=function(){
  save().then(function(){
    var src='/blog/'+$('#slug').value+'/?preview=1';
    $('#frame').hidden=false; $('#frame').src=src;
  }).catch(function(){});
};
$('#publish').onclick=function(){
  if(!confirm('Publish this story on tjm.art now?'))return;
  save().then(function(){return api('publish',{method:'POST',json:{slug:$('#slug').value,publish:true}});})
    .then(function(res){say('Published. '+res.url); return openPost($('#slug').value).then(loadList);}).catch(function(err){say(err.message,true);});
};
$('#unpublish').onclick=function(){
  if(!confirm('Take this story off the site? The draft stays here.'))return;
  api('unpublish',{method:'POST',json:{slug:$('#slug').value}}).then(function(){say('Unpublished. It is a draft again.'); return openPost($('#slug').value).then(loadList);}).catch(function(err){say(err.message,true);});
};
function take(list){
  var alt=$('#alt').value.trim();
  if(!alt){say('Write the alt text first.', true); return;}
  var file=list&&list[0]; if(!file){say('Choose a photo.', true); return;}
  var asCard=$('#makecard').checked||!$('#hero').value;
  save().then(function(){say('Uploading…'); return uploadOne(file, alt, asCard);}).then(function(){say('Photo added.'); $('#alt').value=''; $('#file').value='';}).catch(function(err){say(err.message,true);});
}
$('#file').onchange=function(){take($('#file').files);};
var drop=$('#drop');
drop.ondragover=function(e){e.preventDefault();};
drop.ondrop=function(e){e.preventDefault(); take(e.dataTransfer.files);};
function safeModelSrc(raw){
  var url=String(raw||'').trim();
  if(!url||/[\\s<>"'\\\\]/.test(url)||url.indexOf('..')>=0)return '';
  var path=url.split('?')[0];
  if(/^https:\\/\\/img\\.tjm\\.art\\/[A-Za-z0-9._~/-]+\\.(glb|gltf)$/i.test(path))return url;
  if(/^\\/[A-Za-z0-9._~/-]+\\.(glb|gltf)$/i.test(path)&&url.indexOf('//')!==0)return url;
  return '';
}
function safePosterSrc(raw){
  var url=String(raw||'').trim();
  if(!url)return '';
  if(/[\\s<>"'\\\\]/.test(url)||url.indexOf('..')>=0)return '';
  var path=url.split('?')[0];
  if(/^https:\\/\\/img\\.tjm\\.art\\/[A-Za-z0-9._~/-]+\\.(jpe?g|png|webp)$/i.test(path))return url;
  if(/^\\/[A-Za-z0-9._~/-]+\\.(jpe?g|png|webp)$/i.test(path)&&url.indexOf('//')!==0)return url;
  return '';
}
function previewModel(){
  var view=$('#modelpreview'), src=safeModelSrc($('#modelsrc').value), poster=safePosterSrc($('#modelposter').value), alt=$('#modelalt').value.trim();
  if(!src){view.hidden=true; view.removeAttribute('src'); view.removeAttribute('poster'); return;}
  view.hidden=false; view.setAttribute('src', src); view.setAttribute('alt', alt||'3D model preview');
  if(poster)view.setAttribute('poster', poster); else view.removeAttribute('poster');
}
function modelName(file){
  var name=String(file&&file.name||'model.glb').toLowerCase().replace(/[^a-z0-9._-]+/g,'-').replace(/^-+|-+$/g,'');
  if(!/\\.glb$/.test(name))name=(name.replace(/\\.[a-z0-9]+$/,'')||'model')+'.glb';
  if(!/^[a-z0-9]/.test(name))name='model-'+name;
  return name.slice(0,84);
}
$('#insertmodel').onclick=function(){$('#modelbox').hidden=false; previewModel();};
$('#modelclose').onclick=function(){$('#modelbox').hidden=true;};
['modelsrc','modelposter','modelalt'].forEach(function(id){$('#'+id).oninput=previewModel;});
$('#modelupload').onclick=function(){
  var file=$('#modelfile').files&&$('#modelfile').files[0];
  if(!file){say('Choose a .glb file.', true); return;}
  save().then(function(){
    var slug=$('#slug').value.trim(), name=modelName(file);
    say('Uploading 3D model…');
    return file.arrayBuffer().then(function(buf){
      return putFile('model?slug='+encodeURIComponent(slug)+'&name='+encodeURIComponent(name), buf, 'model/gltf-binary');
    }).then(function(res){
      $('#modelsrc').value=res.url; previewModel(); say('Model uploaded. Check the preview, then add it to the story.');
    });
  }).catch(function(err){say(err.message,true);});
};
$('#modelinsert').onclick=function(){
  var src=safeModelSrc($('#modelsrc').value), posterRaw=$('#modelposter').value.trim(), poster=safePosterSrc(posterRaw), alt=$('#modelalt').value.trim().replace(/\\]/g,''), caption=$('#modelcaption').value.trim();
  if(!src){say('Use a .glb or .gltf address on img.tjm.art, or a site path that starts with /.', true); return;}
  if(posterRaw&&!poster){say('Poster must be a jpg, png, or webp on img.tjm.art, or a site path that starts with /.', true); return;}
  if(!alt){say('Write the alt text for the 3D model first.', true); return;}
  var spec=poster?src+'|'+poster:src;
  var block='!['+alt+'](model:'+spec+')'+(caption?'\\n'+caption:'');
  var gap=$('#body').value&&!$('#body').value.endsWith('\\n')?'\\n\\n':'';
  $('#body').value=$('#body').value+gap+block+'\\n';
  schedule();
  say('3D model added to the story.');
};
$('#hero').onchange=function(){
  var id=$('#hero').value, file=files[id], slug=$('#slug').value;
  if(!file||!slug)return;
  createImageBitmap(file,{imageOrientation:'from-image'}).then(function(bmp){return uploadSocial(slug,bmp).then(function(){bmp.close&&bmp.close(); return save();});})
    .then(function(){say('Share image updated.');}).catch(function(err){say(err.message,true);});
};

var heroClips=[], heroDefaults=[], heroLoaded=false, heroDragIdx=-1, ffInst=null, ffLoading=null;
function hsay(text, bad){var n=$('#heromsg'); if(!n)return; n.textContent=text||''; n.className=bad?'msg err':'msg';}
function hupsay(text, bad){var n=$('#hupmsg'); if(!n)return; n.textContent=text||''; n.className=bad?'msg err':'msg';}
function showTab(which){
  var isHero=which==='hero';
  $('#app').hidden=isHero;
  $('#heroapp').hidden=!isHero;
  if(isHero){$('#tab-hero').setAttribute('aria-current','page'); $('#tab-stories').removeAttribute('aria-current'); if(!heroLoaded)loadHero();}
  else{$('#tab-stories').setAttribute('aria-current','page'); $('#tab-hero').removeAttribute('aria-current');}
}
$('#tab-stories').onclick=function(){showTab('stories');};
$('#tab-hero').onclick=function(){showTab('hero');};
function renderHero(){
  var enabledCount=heroClips.filter(function(c){return c.enabled!==false;}).length;
  var list=$('#herolist');
  list.innerHTML=heroClips.map(function(c,i){
    var off=c.enabled===false;
    return '<div class="hero-card'+(off?' is-off':'')+'" draggable="true" data-hidx="'+i+'">'
      +'<img class="hero-thumb" src="'+esc(c.poster)+'" alt="" loading="lazy">'
      +'<div class="hero-meta">'
      +'<strong>'+(i+1)+'. '+esc(c.title||c.id)+' <small style="display:inline">('+esc(c.id)+')</small></strong>'
      +'<small>Poster: '+esc(c.poster)+'</small>'
      +(c.mp4?'<small>MP4: '+esc(c.mp4)+'</small>':'')
      +(c.webm?'<small>WebM: '+esc(c.webm)+'</small>':'')
      +'<div class="hero-edit" data-hedit="'+i+'" hidden>'
      +'<label>Title <input type="text" data-hf="title" data-hi="'+i+'" value="'+esc(c.title||'')+'"></label>'
      +'<label>Poster URL <input type="text" data-hf="poster" data-hi="'+i+'" value="'+esc(c.poster||'')+'"></label>'
      +'<label>MP4 URL <input type="text" data-hf="mp4" data-hi="'+i+'" value="'+esc(c.mp4||'')+'"></label>'
      +'<label>WebM URL <input type="text" data-hf="webm" data-hi="'+i+'" value="'+esc(c.webm||'')+'"></label>'
      +'</div></div>'
      +'<div class="hero-actions">'
      +'<label style="margin:0;display:flex;align-items:center;gap:4px"><input type="checkbox" data-htoggle="'+i+'"'+(off?'':' checked')+'> On</label>'
      +'<button type="button" data-hup="'+i+'"'+(i===0?' disabled':'')+'>↑</button>'
      +'<button type="button" data-hdn="'+i+'"'+(i===heroClips.length-1?' disabled':'')+'>↓</button>'
      +'<button type="button" data-hed="'+i+'">Edit</button>'
      +'<button type="button" data-hrm="'+i+'">Remove</button>'
      +'</div></div>';
  }).join('');
  var st=$('#herostatus');
  if(st&&st.dataset.base)st.textContent=st.dataset.base+' · '+enabledCount+' of '+heroClips.length+' enabled';
}
function loadHero(){
  hsay('Loading carousel…');
  return api('hero').then(function(res){
    heroClips=(res.clips||[]).map(function(c){return Object.assign({},c);});
    heroDefaults=(res.defaults||[]).map(function(c){return Object.assign({},c);});
    heroLoaded=true;
    var base=(res.source==='r2'?'Live R2 manifest':'Built-in fallback (not saved to R2 yet)')+(res.updatedAt?' · saved '+new Date(res.updatedAt).toLocaleString():'');
    $('#herostatus').dataset.base=base;
    renderHero();
    hsay('');
  }).catch(function(err){hsay(err.message,true);});
}
function moveHero(from, to){
  if(from===to||from<0||to<0||from>=heroClips.length||to>=heroClips.length)return;
  var item=heroClips.splice(from,1)[0];
  heroClips.splice(to,0,item);
  renderHero();
  hsay('Order changed. Click Save carousel to publish.');
}
$('#herolist').onclick=function(e){
  var t=e.target;
  if(t.hasAttribute('data-hup')){moveHero(Number(t.getAttribute('data-hup')),Number(t.getAttribute('data-hup'))-1); return;}
  if(t.hasAttribute('data-hdn')){moveHero(Number(t.getAttribute('data-hdn')),Number(t.getAttribute('data-hdn'))+1); return;}
  if(t.hasAttribute('data-hrm')){
    var idx=Number(t.getAttribute('data-hrm'));
    if(!confirm('Remove "'+heroClips[idx].id+'" from the carousel list?'))return;
    heroClips.splice(idx,1); renderHero(); hsay('Clip removed. Click Save carousel to publish.'); return;
  }
  if(t.hasAttribute('data-hed')){
    var box=$('#herolist [data-hedit="'+t.getAttribute('data-hed')+'"]');
    if(box)box.hidden=!box.hidden;
  }
};
$('#herolist').onchange=function(e){
  var t=e.target;
  if(t.hasAttribute('data-htoggle')){
    var i=Number(t.getAttribute('data-htoggle'));
    heroClips[i].enabled=!!t.checked;
    renderHero();
    hsay('Visibility changed. Click Save carousel to publish.');
  }
};
$('#herolist').oninput=function(e){
  var t=e.target;
  if(t.hasAttribute('data-hf')){
    var i=Number(t.getAttribute('data-hi')), f=t.getAttribute('data-hf');
    heroClips[i][f]=t.value.trim();
  }
};
$('#herolist').ondragstart=function(e){
  var card=e.target.closest('.hero-card'); if(!card)return;
  heroDragIdx=Number(card.getAttribute('data-hidx'));
  card.classList.add('is-drag');
};
$('#herolist').ondragend=function(e){
  var card=e.target.closest('.hero-card'); if(card)card.classList.remove('is-drag');
  heroDragIdx=-1;
};
$('#herolist').ondragover=function(e){e.preventDefault();};
$('#herolist').ondrop=function(e){
  e.preventDefault();
  var card=e.target.closest('.hero-card'); if(!card||heroDragIdx<0)return;
  moveHero(heroDragIdx, Number(card.getAttribute('data-hidx')));
  heroDragIdx=-1;
};
$('#herosave').onclick=function(){
  hsay('Saving carousel…');
  api('hero',{method:'POST',json:{clips:heroClips}}).then(function(res){
    heroClips=(res.clips||[]).map(function(c){return Object.assign({},c);});
    $('#herostatus').dataset.base='Live R2 manifest · saved '+new Date(res.updatedAt).toLocaleString();
    renderHero();
    hsay('Saved! Changes go live on tjm.art within ~30 seconds.');
  }).catch(function(err){hsay(err.message,true);});
};
$('#heroreset').onclick=function(){
  if(!heroDefaults.length)return;
  if(!confirm('Load the built-in 9 default clips into the editor? Nothing changes on the site until you click Save carousel.'))return;
  heroClips=heroDefaults.map(function(c){return Object.assign({},c);});
  renderHero();
  hsay('Loaded built-in defaults. Click Save carousel to publish.');
};
$('#haddtitle').oninput=function(){if(!$('#haddid').dataset.locked)$('#haddid').value=slugify($('#haddtitle').value);};
$('#haddid').oninput=function(){$('#haddid').dataset.locked=$('#haddid').value?'1':'';};
$('#haddgo').onclick=function(){
  var id=slugify($('#haddid').value);
  var title=$('#haddtitle').value.trim()||id;
  var poster=$('#haddposter').value.trim();
  var mp4=$('#haddmp4').value.trim();
  var webm=$('#haddwebm').value.trim();
  if(!id){hsay('Enter a clip ID first.',true); return;}
  if(!poster||(!mp4&&!webm)){hsay('Enter a poster URL and at least an MP4 or WebM URL.',true); return;}
  if(heroClips.some(function(c){return c.id===id;})){hsay('A clip with ID "'+id+'" is already in the list.',true); return;}
  heroClips.push({id:id,title:title,enabled:true,poster:poster,mp4:mp4,webm:webm});
  renderHero();
  $('#haddid').value=''; $('#haddid').dataset.locked=''; $('#haddtitle').value=''; $('#haddposter').value=''; $('#haddmp4').value=''; $('#haddwebm').value='';
  hsay('Added "'+id+'" to the list. Click Save carousel to publish.');
};
$('#huptitle').oninput=function(){if(!$('#hupid').dataset.locked)$('#hupid').value=slugify($('#huptitle').value);};
$('#hupid').oninput=function(){$('#hupid').dataset.locked=$('#hupid').value?'1':'';};
$('#hupfile').onchange=function(){
  var f=$('#hupfile').files&&$('#hupfile').files[0];
  if(f&&!$('#hupid').value){
    var base=slugify(f.name.replace(/\.[a-z0-9]+$/i,''));
    $('#hupid').value=base;
    if(!$('#huptitle').value)$('#huptitle').value=base.replace(/-/g,' ');
  }
};
function toBlobURL(url, mime){
  return fetch(url).then(function(r){if(!r.ok)throw Error('Could not load '+url); return r.arrayBuffer();})
    .then(function(buf){return URL.createObjectURL(new Blob([buf],{type:mime}));});
}
function loadScript(src){
  return new Promise(function(resolve,reject){
    if(window.FFmpegWASM&&window.FFmpegWASM.FFmpeg)return resolve();
    var s=document.createElement('script'); s.src=src; s.onload=resolve; s.onerror=function(){reject(Error('Could not load ffmpeg.wasm script.'));};
    document.head.appendChild(s);
  });
}
function ensureFfmpeg(){
  if(ffInst)return Promise.resolve(ffInst);
  if(ffLoading)return ffLoading;
  hupsay('Loading in-browser video transcoder (~9 MB, first time only)…');
  ffLoading=loadScript('https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/umd/ffmpeg.js').then(function(){
    var ff=new window.FFmpegWASM.FFmpeg();
    ff.on('progress',function(p){
      if(p&&typeof p.progress==='number'&&p.progress>=0&&p.progress<=1){
        var pct=Math.round(p.progress*100);
        if(ff._stage)hupsay(ff._stage+' ('+pct+'%)…');
      }
    });
    return Promise.all([
      toBlobURL('https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/umd/814.ffmpeg.js','text/javascript'),
      toBlobURL('https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd/ffmpeg-core.js','text/javascript'),
      toBlobURL('https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd/ffmpeg-core.wasm','application/wasm'),
    ]).then(function(urls){
      return ff.load({classWorkerURL:urls[0],coreURL:urls[1],wasmURL:urls[2]}).then(function(){ffInst=ff; return ff;});
    });
  }).catch(function(err){ffLoading=null; throw err;});
  return ffLoading;
}
function posterFromVideo(file){
  return new Promise(function(resolve,reject){
    var url=URL.createObjectURL(file);
    var v=document.createElement('video');
    v.muted=true; v.playsInline=true; v.preload='auto'; v.src=url;
    var done=false;
    function finish(err,blob){if(done)return; done=true; URL.revokeObjectURL(url); if(err)reject(err); else resolve(blob);}
    v.onerror=function(){finish(Error('Browser could not decode video frame for poster.'));};
    v.onloadeddata=function(){
      var w=Math.min(1280, v.videoWidth||1280);
      var h=Math.max(2, Math.round(w*(v.videoHeight||720)/(v.videoWidth||1280)/2)*2);
      var c=document.createElement('canvas'); c.width=w; c.height=h;
      c.getContext('2d').drawImage(v,0,0,w,h);
      c.toBlob(function(b){if(b&&b.type==='image/webp')finish(null,b); else finish(Error('Canvas WebP unsupported'));},'image/webp',0.85);
    };
  });
}
function putHeroBlob(id, kind, v, blob, mime){
  return putFile('hero/media?id='+encodeURIComponent(id)+'&kind='+encodeURIComponent(kind)+'&v='+encodeURIComponent(v), blob, mime);
}
$('#hupgo').onclick=function(){
  var file=$('#hupfile').files&&$('#hupfile').files[0];
  var id=slugify($('#hupid').value);
  var title=$('#huptitle').value.trim()||id;
  var makeWebm=!!$('#hupwebm').checked;
  if(!file){hupsay('Choose a video file first.',true); return;}
  if(!id){hupsay('Enter a clip ID first.',true); return;}
  if(heroClips.some(function(c){return c.id===id;})){hupsay('Clip ID "'+id+'" already exists in the list. Pick a new ID.',true); return;}
  var v=Date.now().toString(36).slice(-8);
  var ext=(file.name.match(/\.[a-z0-9]+$/i)||['.mp4'])[0].toLowerCase();
  var inName='in'+ext;
  var btn=$('#hupgo'); btn.disabled=true;
  var urls={poster:'',mp4:'',webm:''};
  var posterP=posterFromVideo(file).catch(function(){return null;});
  ensureFfmpeg().then(function(ff){
    return file.arrayBuffer().then(function(buf){
      return ff.writeFile(inName, new Uint8Array(buf));
    }).then(function(){
      return posterP.then(function(blob){
        if(blob)return blob;
        ff._stage='Generating WebP poster';
        hupsay('Generating WebP poster…');
        return ff.exec(['-i',inName,'-frames:v','1','-vf','scale=min(1280\,iw):-2','-c:v','libwebp','-q:v','82','poster.webp'])
          .then(function(){return ff.readFile('poster.webp');})
          .then(function(data){return new Blob([data.buffer],{type:'image/webp'});});
      });
    }).then(function(posterBlob){
      hupsay('Uploading WebP poster…');
      return putHeroBlob(id,'poster',v,posterBlob,'image/webp').then(function(r){urls.poster=r.url;});
    }).then(function(){
      ff._stage='Transcoding muted H.264 MP4';
      hupsay('Transcoding muted H.264 MP4 (1280px, 24 fps, faststart)…');
      return ff.exec(['-i',inName,'-an','-vf','scale=min(1280\,iw):-2','-r','24','-c:v','libx264','-preset','veryfast','-crf','24','-pix_fmt','yuv420p','-movflags','+faststart','out.mp4'])
        .then(function(){return ff.readFile('out.mp4');});
    }).then(function(mp4Data){
      hupsay('Uploading MP4 ('+Math.round(mp4Data.byteLength/1024)+' KB)…');
      return putHeroBlob(id,'mp4',v,new Blob([mp4Data.buffer],{type:'video/mp4'}),'video/mp4').then(function(r){urls.mp4=r.url;});
    }).then(function(){
      if(!makeWebm)return;
      ff._stage='Transcoding muted VP9 WebM';
      hupsay('Transcoding muted VP9 WebM (1280px, 24 fps)…');
      return ff.exec(['-i',inName,'-an','-vf','scale=min(1280\,iw):-2','-r','24','-c:v','libvpx-vp9','-b:v','0','-crf','34','-deadline','realtime','-cpu-used','5','-pix_fmt','yuv420p','out.webm'])
        .then(function(){return ff.readFile('out.webm');})
        .then(function(webmData){
          hupsay('Uploading WebM ('+Math.round(webmData.byteLength/1024)+' KB)…');
          return putHeroBlob(id,'webm',v,new Blob([webmData.buffer],{type:'video/webm'}),'video/webm').then(function(r){urls.webm=r.url;});
        });
    }).finally(function(){
      ff._stage='';
      ['out.mp4','out.webm','poster.webp',inName].forEach(function(n){ff.deleteFile(n).catch(function(){});});
    });
  }).then(function(){
    heroClips.push({id:id,title:title,enabled:true,poster:urls.poster,mp4:urls.mp4,webm:urls.webm});
    renderHero();
    $('#hupfile').value=''; $('#hupid').value=''; $('#hupid').dataset.locked=''; $('#huptitle').value='';
    hupsay('Uploaded! Added "'+id+'" to the carousel list. Click Save carousel above to publish.');
  }).catch(function(err){
    hupsay(err.message||'Upload failed.',true);
  }).finally(function(){btn.disabled=false;});
};
$('#hrawgo').onclick=function(){
  var id=slugify($('#hupid').value);
  var title=$('#huptitle').value.trim()||id;
  var fp=$('#hrawposter').files&&$('#hrawposter').files[0];
  var fm=$('#hrawmp4').files&&$('#hrawmp4').files[0];
  var fw=$('#hrawwebm').files&&$('#hrawwebm').files[0];
  if(!id){hupsay('Enter a Clip ID above first.',true); return;}
  if(!fp||(!fm&&!fw)){hupsay('Choose a .webp poster and at least a .mp4 or .webm file.',true); return;}
  if(heroClips.some(function(c){return c.id===id;})){hupsay('Clip ID "'+id+'" already exists in the list.',true); return;}
  var v=Date.now().toString(36).slice(-8);
  var urls={poster:'',mp4:'',webm:''};
  hupsay('Uploading pre-encoded files to R2…');
  var chain=putHeroBlob(id,'poster',v,fp,'image/webp').then(function(r){urls.poster=r.url;});
  if(fm)chain=chain.then(function(){return putHeroBlob(id,'mp4',v,fm,'video/mp4').then(function(r){urls.mp4=r.url;});});
  if(fw)chain=chain.then(function(){return putHeroBlob(id,'webm',v,fw,'video/webm').then(function(r){urls.webm=r.url;});});
  chain.then(function(){
    heroClips.push({id:id,title:title,enabled:true,poster:urls.poster,mp4:urls.mp4,webm:urls.webm});
    renderHero();
    $('#hrawposter').value=''; $('#hrawmp4').value=''; $('#hrawwebm').value=''; $('#hupid').value=''; $('#hupid').dataset.locked=''; $('#huptitle').value='';
    hupsay('Uploaded! Added "'+id+'" to the list. Click Save carousel above to publish.');
  }).catch(function(err){hupsay(err.message,true);});
};

function boot(){
  return api('session').then(function(){
    $('#login').hidden=true; $('#tabs').hidden=false; $('#app').hidden=false; $('#logout').hidden=false; $('#date').value=$('#date').value||today();
    return loadList();
  });
}
api('session').then(function(){return boot();}).catch(function(err){
  if(err.message&&err.message.indexOf('secret')>=0||err.message.indexOf('blog-schema')>=0){$('#lm').textContent=err.message;}
});
</script></body></html>`;
