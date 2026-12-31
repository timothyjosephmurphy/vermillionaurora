// Website Worker. wrangler.jsonc sets assets.run_worker_first to an explicit route list, so static files, pages,
// static/_redirects and 404s are served by the Cloudflare assets layer WITHOUT invoking this Worker
// (and without counting toward the Workers request limit). Only the routes listed there reach this code: the
// QuickBooks API, the testimonials API and the original-inventory API (forwarded to the checkout Worker),
// the testimonials page (approved quotes inlined for crawlers), newsletter signup (own storage plus one
// at-cost print code, forwarded to the checkout Worker) and the
// Apple Pay merchant-id file, /play (hex gallery proxy; Quake files that still exist stay on assets),
// and /blog, /blog/*, /sitemap.xml, and /blog-admin (D1 stories; static story files are passed back to assets),
// and /climb, /climb/, /climb/p/*, and /climb/api/* (climbing crew; the script and stylesheet stay on assets),
// and /deltoid and /deltoid/* (Planet Deltoid private preview; Basic auth, then assets).
// Route constants live in worker/routes-config.mjs. scripts/sync-worker-routes.mjs copies them into
// wrangler.jsonc, and tests/worker-routes.test.mjs fails if that list drifts.
// /site.webmanifest is not in that list.
// Neural Dance pages and /api/neural-dance/debug/* are served by vermillion-neural-dance.
//
// Host-level redirects now live at the Cloudflare edge (zone Redirect Rules, see docs/static-bypass-zone-rules.md):
// www.tjm.art -> tjm.art, http://tjm.art -> https, and vermillionaurora.com (and www) -> tjm.art with the
// KEEP_ON_LEGACY exceptions. hostRedirect below is kept as a harmless second line of defence for requests that do
// reach the Worker (for example if a zone rule were disabled), with the same behaviour as before.
// The one-year immutable Cache-Control on 200 responses under /_astro/ and /display/ is a zone Response Header Transform Rule
// (a static/_headers rule would also stamp it on 404s for those paths).
import { APPLE_PAY_DOMAIN_ASSOCIATION } from './apple-pay-domain-association.mjs';
import { relocatedPath, renamedProductPath } from './product-renames.mjs';
import { catalogResponse, CATALOG_PATHS } from './catalog-pages.mjs';
import { catalogAdmin } from './catalog-admin.mjs';
import { testimonialsPage } from './testimonials-html.mjs';
import { GALLERY_3D_URL } from '../src/data/gallery-entry.mjs';
import { playGallery } from './play-gallery.mjs';
import { withSiteSecurityHeaders, handleCspReport, CSP_REPORT_PATH } from './security-headers.mjs';
import { isPrintMasterRequest, servePrintMaster, PRINT_MASTER_WORKER_FIRST } from './print-masters.mjs';
import { blogResponse, isBlogWorkerPath } from './blog-pages.mjs';
import { HERO_MANIFEST_PATH, heroManifestResponse } from './hero-manifest.mjs';
import { withPaintingAnimation } from './painting-animations.mjs';
import { climbResponse, isClimbPath } from './climb.mjs';
import { deltoidResponse, isDeltoidPath } from './deltoid-gate.mjs';
import {
  COMMISSION_PATHS, CATALOG_WORKER_FIRST, QUICKBOOKS_PATHS, TESTIMONIALS_API, TESTIMONIALS_PAGE, NEWSLETTER_PATHS,
  ORIGINALS_API, CART_API, STICKERS_API, SHOP_REDIRECTS, APPLE_PAY_ASSOCIATION_PATH, NOSTR_JSON_PATH, LNURLP_PREFIX, PLAY_WORKER_FIRST, CSP_REPORT_PATHS, HERO_MANIFEST_PATHS, BLOG_WORKER_FIRST, CLIMB_WORKER_FIRST, DELTOID_WORKER_FIRST,
} from './routes-config.mjs';
export { TESTIMONIALS_PAGE, TESTIMONIALS_API, PLAY_WORKER_FIRST, COMMISSION_PATHS, CATALOG_WORKER_FIRST, NEWSLETTER_PATHS, ORIGINALS_API, CART_API, STICKERS_API, SHOP_REDIRECTS, APPLE_PAY_ASSOCIATION_PATH, NOSTR_JSON_PATH, LNURLP_PREFIX, PRINT_MASTER_WORKER_FIRST, CSP_REPORT_PATHS, HERO_MANIFEST_PATHS, BLOG_WORKER_FIRST, CLIMB_WORKER_FIRST, DELTOID_WORKER_FIRST };
// Catalog pages and the catalog admin run the Worker first (see worker/catalog-pages.mjs).
export const COMMISSION_API = COMMISSION_PATHS[0];

export const LEGACY_HOSTS = new Set(['vermillionaurora.com', 'www.vermillionaurora.com']);
export const KEEP_ON_LEGACY = ['/print-editions/', '/print-samples/', '/print-masters/', '/print-test/', '/prints/', '/catalog/'];

const moved = (location) => new Response(null, { status: 301, headers: { Location: location, 'Cache-Control': 'public, max-age=3600' } });

export function hostRedirect(request, env = {}) {
  const url = new URL(request.url);
  const primary = env.PRIMARY_HOST || 'tjm.art';
  if (url.hostname === `www.${primary}`) return moved(`https://${primary}${url.pathname}${url.search}`);
  // Plain http on the primary host upgrades to https (same path and query).
  if (url.protocol === 'http:' && url.hostname === primary) return moved(`https://${primary}${url.pathname}${url.search}`);
  if (env.LEGACY_REDIRECT !== 'true' || !LEGACY_HOSTS.has(url.hostname)) return null;
  if (KEEP_ON_LEGACY.some((prefix) => url.pathname.startsWith(prefix))) return null;
  return moved(`https://${primary}${renamedProductPath(url.pathname)}${url.search}`);
}

// QuickBooks owner page, OAuth callback and owner API live in the checkout Worker (vermillion-commissions);
// they are forwarded through the CHECKOUT service binding so the Intuit redirect URI can be https://tjm.art/quickbooks/callback.
// The public pages /quickbooks/ and /quickbooks/disconnected/ stay static.
export const QUICKBOOKS_API = new Set(QUICKBOOKS_PATHS);

// Testimonial submission, the approved list, approved photos and the owner moderation API also live in the checkout
// Worker (private R2 storage); forwarding keeps them same-origin with /testimonials/ and /testimonial-manager/.
// Email-list signup, unsubscribe and the owner CSV export. The checkout Worker holds the list (private R2),
// print-code storage and the Gmail identity. Same-origin on tjm.art, like the testimonials API.

// Owner original-status page posts here; the checkout Worker holds stock and the Etsy token.

// Cart checkout API, same-origin on tjm.art (no workers.dev round trip). The public catalog GET is edge-cached for
// 60 s; holds, quotes and payments always reach the checkout Worker, which re-validates price and stock.
// Kiss-cut sticker checkout. The website Worker only forwards. The checkout Worker
// holds PRINTFUL_API_TOKEN. Committed PRINTFUL_STICKERS_MODE=draft still does not call
// Printful until the painting file is marked fileReady, and this code never confirms.
const CART_CATALOG = '/checkout/cart/catalog';
export async function cartApi(request, env, ctx) {
  if (!env.CHECKOUT) return Response.json({ error: 'Checkout is temporarily unavailable.' }, { status: 503 });
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.pathname !== CART_CATALOG) return env.CHECKOUT.fetch(request);
  // globalThis, not the bare `caches` binding: Node tests have no Cache API.
  const cache = /** @type {{ caches?: CacheStorage }} */ (globalThis).caches?.default, key = new Request(`${url.origin}${CART_CATALOG}`);
  let cached = cache ? await cache.match(key).catch(() => null) : null;
  if (!cached) {
    const origin = await env.CHECKOUT.fetch(new Request(key.url, { headers: { Accept: 'application/json' } }));
    if (!origin.ok) return origin;
    const body = await origin.text();
    cached = new Response(body, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60, s-maxage=60' } });
    if (cache) ctx?.waitUntil?.(cache.put(key, cached.clone()).catch(() => {}));
  }
  const headers = new Headers(cached.headers);
  headers.set('Cache-Control', 'public, max-age=60');
  headers.delete('Set-Cookie');
  return new Response(cached.body, { status: 200, headers });
}

// Common shop URLs buyers type.
// Apple Pay on the Web (Square Web Payments SDK): Apple fetches this file to verify tjm.art. Serve Square's
// current copy (Square asks sellers to keep it in sync and avoid long caches), falling back to the committed snapshot.
const SQUARE_ASSOCIATION_URL = 'https://app.squareup.com/digital-wallets/apple-pay/apple-developer-merchantid-domain-association';
export async function applePayAssociation(fetcher = fetch) {
  let body = APPLE_PAY_DOMAIN_ASSOCIATION;
  try {
    const r = await fetcher(SQUARE_ASSOCIATION_URL, { cf: { cacheTtl: 3600, cacheEverything: true }, signal: AbortSignal.timeout(5000) });
    const text = r.ok ? (await r.text()).trim() : '';
    if (/^[0-9A-Fa-f]{1000,}$/.test(text)) body = text;
  } catch {}
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}

// NIP-05 (Nostr) identity: tj@tjm.art and _@tjm.art. Served by the Worker so it gets JSON + CORS headers
// without a static/_headers file and is never caught by trailing-slash handling.
export const NOSTR_PUBKEY = '7edfc4a9556797f26adab9d1fd5adbe5f66f174546f8ddeee09502cd532f88cb';
export function nostrJson() {
  return new Response(JSON.stringify({ names: { tj: NOSTR_PUBKEY, _: NOSTR_PUBKEY } }), {
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=3600' },
  });
}

// Lightning address tj@tjm.art, backed by TJ's BTCPay Server (Store > Lightning > Lightning Address 'tj').
// BTCPay's payRequest JSON is passed through unchanged; its callback issues the invoices.
export const LNURLP_NAMES = { tj: 'https://pay.tjm.art/.well-known/lnurlp/tj' };
const LNURLP_HEADERS = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=300' };
export async function lnurlp(name, fetcher = fetch) {
  const json = (obj, status) => new Response(JSON.stringify(obj), { status, headers: { ...LNURLP_HEADERS, 'Cache-Control': 'no-store' } });
  const upstream = Object.hasOwn(LNURLP_NAMES, name) ? LNURLP_NAMES[name] : null;
  if (!upstream) return json({ status: 'ERROR', reason: 'Unknown Lightning address' }, 404);
  try {
    const r = await fetcher(upstream, { headers: { Accept: 'application/json' }, cf: { cacheTtl: 300, cacheEverything: true }, signal: AbortSignal.timeout(5000) });
    const body = r.ok ? await r.text() : '';
    const data = body ? JSON.parse(body) : null;
    if (data?.tag !== 'payRequest' || !data.callback) throw Error('bad upstream');
    return new Response(body, { headers: LNURLP_HEADERS });
  } catch {
    return json({ status: 'ERROR', reason: 'Lightning address temporarily unavailable' }, 502);
  }
}

export default {
  async fetch(request, env, ctx) {
    const redirect = hostRedirect(request, env);
    if (redirect) return redirect;
    const url = new URL(request.url);
    // Painting pages are /paintings/<slug>. Old /products/<slug> links, and merged duplicates, 301 there.
    const paintingPath = relocatedPath(url.pathname);
    if (paintingPath) return moved(new URL(paintingPath + url.search, url).href);
    // Full-resolution print masters are private. This runs before assets, including on the legacy
    // host that does not redirect /print-masters/. Unsigned requests are 403 and never read R2.
    if (isPrintMasterRequest(url.pathname)) return servePrintMaster(request, env);
    // Report-only CSP violations (Reporting-Endpoints csp-endpoint and report-uri).
    if (url.pathname === CSP_REPORT_PATH) return handleCspReport(request);
    if (isClimbPath(url.pathname)) return climbResponse(request, env);
    // Planet Deltoid is unpublished. Fail closed without PREVIEW_PASSWORD.
    if (isDeltoidPath(url.pathname)) return deltoidResponse(request, env);
    // /play entry is the hex gallery. Quake files that still exist are served from assets
    // inside playGallery; holo and book covers stay on the R2 redirects.
    if (url.pathname === '/play' || url.pathname.startsWith('/play/')) return withSiteSecurityHeaders(await playGallery(request, env));
    // Commission form + privacy API, same-origin on tjm.art (Safe Browsing: no PII posted to workers.dev).
    if (COMMISSION_PATHS.includes(url.pathname) && url.hostname === (env.PRIMARY_HOST || 'tjm.art')) {
      return env.CHECKOUT ? env.CHECKOUT.fetch(request) : Response.json({ success: false, error: 'Commission form is temporarily unavailable.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }
    if (QUICKBOOKS_API.has(url.pathname) && url.hostname === (env.PRIMARY_HOST || 'tjm.art')) {
      return env.CHECKOUT ? env.CHECKOUT.fetch(request) : new Response('QuickBooks connection unavailable', { status: 503 });
    }
    if (url.pathname.startsWith(TESTIMONIALS_API) && url.hostname === (env.PRIMARY_HOST || 'tjm.art')) {
      return env.CHECKOUT ? env.CHECKOUT.fetch(request) : Response.json({ success: false, error: 'Testimonials are temporarily unavailable.' }, { status: 503 });
    }
    if (NEWSLETTER_PATHS.includes(url.pathname) && url.hostname === (env.PRIMARY_HOST || 'tjm.art')) {
      return env.CHECKOUT ? env.CHECKOUT.fetch(request) : Response.json({ ok: false, error: 'Newsletter signup is temporarily unavailable.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }
    // Approved quotes in the first HTML byte (studio-tracker #102). The API route above stays a forward.
    if (TESTIMONIALS_PAGE.includes(url.pathname) && request.method === 'GET' && url.hostname === (env.PRIMARY_HOST || 'tjm.art')) {
      return withSiteSecurityHeaders(await testimonialsPage(request, env));
    }
    if (url.pathname === ORIGINALS_API && url.hostname === (env.PRIMARY_HOST || 'tjm.art')) {
      return env.CHECKOUT ? env.CHECKOUT.fetch(request) : Response.json({ error: 'Original inventory is temporarily unavailable.' }, { status: 503 });
    }
    if (url.pathname.startsWith(CART_API) && url.hostname === (env.PRIMARY_HOST || 'tjm.art')) return cartApi(request, env, ctx);
    if (url.pathname.startsWith(STICKERS_API) && url.hostname === (env.PRIMARY_HOST || 'tjm.art')) {
      return env.CHECKOUT ? env.CHECKOUT.fetch(request) : Response.json({ error: 'Sticker checkout is temporarily unavailable.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }
    if (SHOP_REDIRECTS[url.pathname]) return moved(new URL(SHOP_REDIRECTS[url.pathname] + url.search, url).href);
    if (url.pathname === APPLE_PAY_ASSOCIATION_PATH) return applePayAssociation();
    if (url.pathname === NOSTR_JSON_PATH) return nostrJson();
    if (url.pathname.startsWith(LNURLP_PREFIX)) return lnurlp(url.pathname.slice(LNURLP_PREFIX.length));
    // One painting wall: the older framed print wall moved to the all-paintings wall.
    // The old 3D room entry joins the production hex gallery at /play/.
    if (/^\/gallery\/room\/?$/.test(url.pathname)) {
      const dest = new URL(GALLERY_3D_URL);
      dest.search = url.search;
      return Response.redirect(dest.href, 301);
    }
    if (/^\/gallery\/wall\/?$/.test(url.pathname)) return Response.redirect(new URL('/gallery/wall/all/' + url.search, url).href, 301);
    // Stories written in /blog-admin/ live in D1. Static module posts are passed back to assets.
    // A D1 error serves the built blog (index, feeds, sitemap, and the static articles).
    if (url.pathname === HERO_MANIFEST_PATH) return heroManifestResponse(request, env);
    if (isBlogWorkerPath(url.pathname)) return withSiteSecurityHeaders(await blogResponse(request, env, ctx));
    // Live catalog (tjm-catalog D1): owner admin, and catalog pages patched at request time (built page on any D1 error).
    if (/^\/catalog-admin(?:\/|$)/.test(url.pathname)) return withSiteSecurityHeaders(await catalogAdmin(request, env, ctx));
    if (CATALOG_PATHS(url.pathname) && url.hostname === (env.PRIMARY_HOST || 'tjm.art')) {
      // Painting pages with animated versions in D1 (painting_animations) get the animation block under the still.
      try { return withSiteSecurityHeaders(await withPaintingAnimation(await catalogResponse(request, env, ctx), request, env)); } catch { return env.ASSETS.fetch(request); }
    }
    return withPaintingAnimation(await env.ASSETS.fetch(request), request, env);
  },
};
