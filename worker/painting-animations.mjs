// Animations rendered from original paintings on their product pages (/paintings/<slug>/).
// Rows live in the tjm-catalog D1 table painting_animations (catalog/d1/painting-animations-schema.sql),
// one row per animation. The still painting stays the main image (and the LCP element); the animation block is
// added under it inside .product-media, with the video lazy-loaded by its own script.
// Any D1 error, a missing table, or no rows leaves the page exactly as it was.
import map from '../catalog/painting-url-map.json' with { type: 'json' };

const MEDIA_ORIGIN = 'https://img.tjm.art/';
const PAGE_RE = /^\/paintings\/([a-z0-9-]+)\/?$/;
const CACHE_MS = 60_000;
const cache = new Map(); // key -> { at, rows }

export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function animationPageSlug(pathname) {
  return pathname.match(PAGE_RE)?.[1] || null;
}

// Every slug that can name this painting: the public path slug, its catalog id, and any alias that maps to it.
export function animationKeys(pathSlug) {
  const keys = new Set([pathSlug]);
  const owner = map.ownerByPublic[pathSlug];
  if (owner) keys.add(owner);
  const pub = map.publicBySlug[pathSlug];
  if (pub) { keys.add(pub); if (map.ownerByPublic[pub]) keys.add(map.ownerByPublic[pub]); }
  for (const [archive, p] of Object.entries(map.publicBySlug)) if (p === pathSlug) keys.add(archive);
  return [...keys];
}

const safeUrl = u => typeof u === 'string' && u.startsWith(MEDIA_ORIGIN) && !/[\s"'<>]/.test(u);

export function orderVersions(rows) {
  return (rows || [])
    .filter(r => safeUrl(r.video_url))
    .sort((a, b) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0) || (a.sort_order ?? 0) - (b.sort_order ?? 0) || (a.id ?? 0) - (b.id ?? 0));
}

export async function readAnimations(db, keys, now = Date.now()) {
  const ck = keys.join('|');
  const hit = cache.get(ck);
  if (hit && now - hit.at < CACHE_MS) return hit.rows;
  const marks = keys.map(() => '?').join(', ');
  const { results } = await db.prepare(
    `SELECT id, product_slug, archive_slug, title, video_url, poster_url, width, height, is_primary, sort_order
     FROM painting_animations WHERE product_slug IN (${marks}) OR archive_slug IN (${marks})`
  ).bind(...keys, ...keys).all();
  const rows = orderVersions(results || []);
  if (cache.size > 500) cache.clear();
  cache.set(ck, { at: now, rows });
  return rows;
}

export function clearAnimationCache() { cache.clear(); }

const dim = n => (Number.isFinite(Number(n)) && Number(n) > 0 ? Math.round(Number(n)) : null);

export const ANIMATION_STYLE = `<style>
.painting-animation{margin:1.5rem 0 0;max-width:100%}
.painting-animation-heading{margin:0 0 .6rem;font-size:.8rem;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.painting-animation-video{display:block;width:auto;height:auto;max-width:100%;max-height:75vh;background:var(--paper);border:1px solid var(--line)}
.painting-animation-caption{margin:.5rem 0 0;font-size:.85rem;color:var(--muted)}
.painting-animation-versions{margin-top:.9rem}
.painting-animation-versions-label{margin:0 0 .5rem;font-size:.8rem;color:var(--muted)}
.painting-animation-strip{display:flex;flex-wrap:wrap;gap:.6rem;margin:0;padding:0;list-style:none}
.painting-animation-thumb{display:block;width:76px;height:76px;padding:0;border:1px solid var(--line);border-radius:4px;background:var(--paper);cursor:pointer;overflow:hidden;color:var(--muted)}
.painting-animation-thumb img{display:block;width:100%;height:100%;object-fit:cover}
.painting-animation-thumb[aria-pressed="true"]{outline:2px solid var(--accent);outline-offset:2px}
.painting-animation-thumb:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
@media (max-width:600px){.painting-animation-thumb{width:64px;height:64px}}
@media (max-width:800px){.painting-animation-video{max-height:65vh}}
</style>`;

// Loads the video only when the block nears the viewport, and never autoplays for prefers-reduced-motion
// (the poster stays; picking a version swaps the poster). Thumbnails are native buttons, so Tab/Enter/Space work.
export const ANIMATION_SCRIPT = `<script>
(function(){
  var root=document.querySelector('[data-painting-animation]');
  if(!root)return;
  var video=root.querySelector('video');
  if(!video)return;
  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)');
  var near=false, loaded=false;
  function reduced(){return !!(reduce&&reduce.matches);}
  function load(){
    if(loaded||!near||reduced())return;
    var src=video.getAttribute('data-src');
    if(!src)return;
    loaded=true;
    video.muted=true;
    video.src=src;
    var p=video.play();
    if(p&&p.catch)p.catch(function(){});
  }
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(entries){
      for(var i=0;i<entries.length;i++) if(entries[i].isIntersecting){near=true;io.disconnect();load();}
    },{rootMargin:'200px 0px'});
    io.observe(root);
  }else{
    window.addEventListener('load',function(){near=true;load();});
  }
  if(reduce&&reduce.addEventListener)reduce.addEventListener('change',function(){
    if(reduced()){video.pause();}else{load();}
  });
  var thumbs=[].slice.call(root.querySelectorAll('.painting-animation-thumb'));
  thumbs.forEach(function(btn){
    btn.addEventListener('click',function(){
      var src=btn.getAttribute('data-video'), poster=btn.getAttribute('data-poster');
      thumbs.forEach(function(b){b.setAttribute('aria-pressed',b===btn?'true':'false');});
      if(poster)video.setAttribute('poster',poster);else video.removeAttribute('poster');
      var w=btn.getAttribute('data-width'), h=btn.getAttribute('data-height');
      if(w&&h){video.setAttribute('width',w);video.setAttribute('height',h);video.style.aspectRatio=w+' / '+h;}
      video.setAttribute('data-src',src||'');
      if(loaded&&!reduced()&&src){
        video.src=src;
        var p=video.play();
        if(p&&p.catch)p.catch(function(){});
      }else if(!loaded){
        load();
      }
    });
  });
})();
</script>`;

export function animationBlock(rows, paintingTitle = '') {
  const versions = orderVersions(rows);
  if (!versions.length) return '';
  const first = versions[0];
  const name = paintingTitle || first.title || 'this painting';
  const w = dim(first.width), h = dim(first.height);
  const poster = safeUrl(first.poster_url) ? ` poster="${esc(first.poster_url)}"` : '';
  const size = w && h ? ` width="${w}" height="${h}"` : '';
  const ratio = w && h ? ` style="aspect-ratio: ${w} / ${h}"` : '';
  const strip = versions.length > 1
    ? `<div class="painting-animation-versions"><p class="painting-animation-versions-label" id="painting-animation-versions-label">Animations rendered from the original painting</p>` +
      `<ul class="painting-animation-strip" aria-labelledby="painting-animation-versions-label">` +
      versions.map((v, i) => {
        const thumb = safeUrl(v.poster_url) ? `<img src="${esc(v.poster_url)}" alt="" loading="lazy" decoding="async">` : `<span aria-hidden="true">${i + 1}</span>`;
        return `<li><button type="button" class="painting-animation-thumb" aria-pressed="${i === 0 ? 'true' : 'false'}" aria-label="Show animation ${i + 1} of ${versions.length}" data-video="${esc(v.video_url)}"${safeUrl(v.poster_url) ? ` data-poster="${esc(v.poster_url)}"` : ''}${dim(v.width) && dim(v.height) ? ` data-width="${dim(v.width)}" data-height="${dim(v.height)}"` : ''}>${thumb}</button></li>`;
      }).join('') +
      `</ul></div>`
    : '';
  return `<section class="painting-animation" data-painting-animation aria-label="${versions.length > 1 ? 'Animations' : 'Animation'} rendered from the original painting: ${esc(name)}">` +
    `<h2 class="painting-animation-heading">Animation</h2>` +
    `<video class="painting-animation-video" muted loop playsinline preload="none"${poster}${size}${ratio} data-src="${esc(first.video_url)}" aria-label="Animation rendered from the original painting: ${esc(name)}" disablepictureinpicture disableremoteplayback></video>` +
    `<p class="painting-animation-caption">Animation rendered from the original painting</p>` +
    strip +
    `</section>` + ANIMATION_STYLE + ANIMATION_SCRIPT;
}

// Insert before the end of the .product-media column (after the still, its photo thumbnails and any product video).
export function insertAnimation(html, block) {
  if (!block || html.includes('data-painting-animation')) return html;
  const open = html.search(/<div class="product-media"[^>]*>/);
  if (open < 0) return html;
  const tag = /<div\b|<!--[\s\S]*?-->|<\/div\s*>/g;
  tag.lastIndex = open;
  let depth = 0, m;
  while ((m = tag.exec(html))) {
    if (m[0].startsWith('<!--')) continue;
    if (m[0][1] === '/') {
      depth--;
      if (depth === 0) return html.slice(0, m.index) + block + html.slice(m.index);
    } else depth++;
  }
  return html;
}

function pageTitle(html) {
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1];
  return h1 ? h1.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim() : '';
}

// Adds the animation block to a painting page response when D1 has rows for it. Anything unexpected returns
// the original response untouched.
export async function withPaintingAnimation(response, request, env) {
  try {
    if (!response || (request.method !== 'GET' && request.method !== 'HEAD')) return response;
    const slug = animationPageSlug(new URL(request.url).pathname);
    if (!slug || response.status !== 200 || !env?.CATALOG_DB) return response;
    if (!/text\/html/i.test(response.headers.get('Content-Type') || '')) return response;
    const rows = await readAnimations(env.CATALOG_DB, animationKeys(slug));
    if (!rows.length) return response;
    const html = await response.clone().text();
    const out = insertAnimation(html, animationBlock(rows, pageTitle(html)));
    const headers = new Headers(response.headers);
    headers.delete('Content-Length');
    headers.delete('ETag');
    return new Response(request.method === 'HEAD' ? null : out, { status: response.status, statusText: response.statusText, headers });
  } catch {
    return response;
  }
}
