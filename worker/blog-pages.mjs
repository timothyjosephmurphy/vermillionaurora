// Request-time Stories from the Studio. Known static slugs and other /blog files
// (CSS, the carousel script) are passed to the asset layer with no D1 read.
// New posts have no file, so /blog/* has to invoke the Worker; not_found_handling
// is 404-page and would otherwise swallow a data-only URL.
// Published HTML is edge-cached under a key that includes the blog revision.
// Publish and Unpublish bump that revision. If D1 errors, the static blog is served.
import { STATIC_BLOG_SLUGS } from '../src/content/blog/static-slugs.mjs';
import { blogAdmin } from './blog-admin.mjs';
import { authed, tokenAuthed } from './blog-auth.mjs';
import { feedXml, mergeIndexHtml, mergeSitemap, renderStory, storiesFromIndex } from './blog-render.mjs';
import { blogRevision, photosFor, publishedPost, anyPost, listPublished } from './blog-store.mjs';

const STATIC = new Set(STATIC_BLOG_SLUGS);
export const BLOG_CACHE_VERSION = '1';

export function blogCacheUrl(revision, pathname) {
  return `https://tjm.art/__blog/v${BLOG_CACHE_VERSION}/${encodeURIComponent(revision)}${pathname}`;
}

export function blogPathKind(pathname) {
  if (pathname === '/sitemap.xml') return 'sitemap';
  if (pathname === '/blog-admin' || pathname.startsWith('/blog-admin/')) return 'admin';
  if (pathname === '/blog' || pathname === '/blog/' || pathname === '/blog/index.html') return 'index';
  if (pathname === '/blog/feed.xml') return 'rss';
  if (pathname === '/blog/atom.xml') return 'atom';
  const slug = pathname.match(/^\/blog\/([a-z0-9-]+)\/?$/)?.[1]
    || pathname.match(/^\/blog\/([a-z0-9-]+)\/index\.html$/)?.[1];
  if (slug) return STATIC.has(slug) ? 'static' : 'post';
  if (pathname.startsWith('/blog/')) return 'static';
  return '';
}

export function isBlogWorkerPath(pathname) {
  return pathname === '/sitemap.xml' || pathname === '/blog' || pathname.startsWith('/blog/') || pathname === '/blog-admin' || pathname.startsWith('/blog-admin/');
}

function html(body, revision, extra = {}) {
  return new Response(body, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'X-Blog-Rev': revision,
      ...extra,
    },
  });
}

function xml(body, revision, type) {
  return new Response(body, {
    headers: {
      'Content-Type': type,
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'X-Blog-Rev': revision,
    },
  });
}

function browserCopy(hit) {
  const headers = new Headers(hit.headers);
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  headers.delete('Age');
  return new Response(hit.body, { status: hit.status, headers });
}

async function shortHash(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
}

function edgeCache() {
  // Workers expose caches.default. Node tests set the same property. The ES2022 globalThis type has neither.
  const host = /** @type {typeof globalThis & { caches?: { default?: { match: Function, put: Function } } }} */ (globalThis);
  return host.caches?.default || null;
}

async function withCache(request, ctx, revision, pathname, produce) {
  const cache = edgeCache();
  const key = new Request(blogCacheUrl(revision, pathname));
  if (cache && request.method === 'GET') {
    const hit = await cache.match(key).catch(() => null);
    if (hit) return browserCopy(hit);
  }
  const fresh = await produce();
  if (!fresh?.ok || !cache || request.method !== 'GET') return fresh;
  const headers = new Headers(fresh.headers);
  headers.set('Cache-Control', 'public, max-age=86400');
  const store = new Response(fresh.clone().body, { status: fresh.status, headers });
  ctx?.waitUntil?.(cache.put(key, store).catch(() => {}));
  return fresh;
}

async function assetText(env, url, pathname) {
  const response = await env.ASSETS.fetch(new Request(new URL(pathname, url)));
  if (!response.ok) return { response, text: '' };
  return { response, text: await response.text() };
}

async function publishedOrNull(env) {
  if (!env.CATALOG_DB) return null;
  const revision = await blogRevision(env.CATALOG_DB);
  const posts = await listPublished(env.CATALOG_DB);
  return { revision, posts };
}

async function listing(request, env, ctx, kind) {
  const url = new URL(request.url);
  const index = await assetText(env, url, '/blog/');
  if (!index.response.ok) return new Response(index.text, { status: index.response.status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  let live;
  try {
    live = await publishedOrNull(env);
    if (!live) throw Error('no database');
  } catch (error) {
    console.log(JSON.stringify({ blog: 'fallback', path: url.pathname, error: String(error?.message || error).slice(0, 180) }));
    if (kind === 'index' && index.text) return new Response(index.text, { headers: { 'Content-Type': index.response.headers.get('Content-Type') || 'text/html; charset=utf-8' } });
    return env.ASSETS.fetch(request);
  }
  const hash = await shortHash(index.text);
  return withCache(request, ctx, `${live.revision}/${hash}`, url.pathname, async () => {
    const merged = mergeIndexHtml(index.text, live.posts);
    if (kind === 'index') return html(merged, live.revision);
    if (kind === 'sitemap') {
      const site = await assetText(env, url, '/sitemap.xml');
      if (!site.text) return site.response;
      return xml(mergeSitemap(site.text, live.posts), live.revision, 'application/xml; charset=utf-8');
    }
    const stories = storiesFromIndex(merged);
    const type = kind === 'atom' ? 'application/atom+xml; charset=utf-8' : 'application/rss+xml; charset=utf-8';
    return xml(feedXml(stories, kind), live.revision, type);
  });
}

async function story(request, env, ctx, pathname) {
  const url = new URL(request.url);
  const slug = pathname.match(/^\/blog\/([a-z0-9-]+)/)[1];
  if (!pathname.endsWith('/')) return Response.redirect(new URL(`/blog/${slug}/${url.search}`, url.origin).href, 301);
  const preview = url.searchParams.get('preview') === '1';
  if (!env.CATALOG_DB) return env.ASSETS.fetch(request);
  try {
    if (preview) {
      if (!await authed(request, env) && !await tokenAuthed(request, env)) return env.ASSETS.fetch(request);
      const post = await anyPost(env.CATALOG_DB, slug);
      if (!post) return env.ASSETS.fetch(request);
      const photos = await photosFor(env.CATALOG_DB, slug);
      const body = renderStory(post, photos, { noindex: true });
      return new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
    }
    const revision = await blogRevision(env.CATALOG_DB);
    return withCache(request, ctx, revision, `/blog/${slug}/`, async () => {
      const post = await publishedPost(env.CATALOG_DB, slug);
      if (!post) return env.ASSETS.fetch(request);
      const photos = await photosFor(env.CATALOG_DB, slug);
      return html(renderStory(post, photos), revision);
    });
  } catch (error) {
    console.log(JSON.stringify({ blog: 'fallback', path: pathname, error: String(error?.message || error).slice(0, 180) }));
    return env.ASSETS.fetch(request);
  }
}

export async function blogResponse(request, env, ctx) {
  const url = new URL(request.url);
  const kind = blogPathKind(url.pathname);
  if (kind === 'admin') return blogAdmin(request, env);
  if (kind === 'static' || !kind) return env.ASSETS.fetch(request);
  if (request.method !== 'GET' && request.method !== 'HEAD') return env.ASSETS.fetch(request);
  // /blog is worker-first, so Cloudflare html_handling never adds the slash.
  // Keep /blog/ as the only 200 URL and preserve the query string.
  if (url.pathname === '/blog') return Response.redirect(new URL(`/blog/${url.search}`, url.origin).href, 307);
  if (url.pathname === '/blog/index.html') return Response.redirect(new URL('/blog/', url.origin).href, 301);
  if (kind === 'post') return story(request, env, ctx, url.pathname);
  return listing(request, env, ctx, kind);
}
