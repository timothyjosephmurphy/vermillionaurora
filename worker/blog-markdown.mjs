// Markdown for studio stories. The source is escaped before any tag is added,
// so a pasted <script> or a javascript: link cannot become HTML.
import { IMAGE_ORIGIN } from './blog-images.mjs';

export const BITCOIN_LINE = 'You can pay with Bitcoin.';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function hasBitcoinLine(md) {
  return String(md || '').replace(/\r\n/g, '\n').split(/\n\s*\n/).some(block => block.trim() === BITCOIN_LINE);
}

export function hasH1Heading(md) {
  return /^#\s+\S/m.test(String(md || '').replace(/\r\n/g, '\n'));
}

function safeUrl(raw) {
  const url = String(raw || '').trim();
  if (/^https?:\/\//i.test(url) && !/[\s<>"]/.test(url)) return url;
  if (/^\/(?!\/)/.test(url) && !/[\s<>"]/.test(url)) return url;
  if (/^mailto:[^\s<>"]+$/i.test(url)) return url;
  return '';
}

function srcOf(key, bust) {
  return `${IMAGE_ORIGIN}/${key}${bust ? `?v=${encodeURIComponent(bust)}` : ''}`;
}

function inline(source, photos, bust) {
  let s = esc(source);
  s = s.replace(/!\[([^\]]*)\]\(photo:([a-f0-9]{10})\)/g, (all, alt, id) => {
    const photo = photos.get(id);
    if (!photo) return esc(`[Missing photo ${id}]`);
    return figure(photo, alt || photo.alt, false, bust);
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (all, label, href) => {
    const url = safeUrl(href);
    if (!url) return label;
    return `<a href="${esc(url)}">${label}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  return s;
}

const VIDEO_FILE = /^[a-z0-9][a-z0-9._-]{0,80}\.(mp4|webm)$/;
const POSTER_FILE = /^[a-z0-9][a-z0-9._-]{0,80}\.(jpg|jpeg|png|webp)$/;
const SLUG = /^[a-z0-9-]+$/;
const MODEL_PATH = /^\/[A-Za-z0-9._~/-]+\.(glb|gltf)$/i;
const POSTER_PATH = /^\/[A-Za-z0-9._~/-]+\.(jpe?g|png|webp)$/i;
const MODEL_HOST = /^https:\/\/img\.tjm\.art\/[A-Za-z0-9._~/-]+\.(glb|gltf)$/i;
const POSTER_HOST = /^https:\/\/img\.tjm\.art\/[A-Za-z0-9._~/-]+\.(jpe?g|png|webp)$/i;
const SAFE_QUERY = /^\?[A-Za-z0-9._~=&%-]*$/;
export const MODEL_VIEWER_SRC = '/blog/vendor/model-viewer-4.4.0.min.js';
export const MODEL_VIEWER_SCRIPT = `<script type="module" src="${MODEL_VIEWER_SRC}"></script>`;
export const MODEL_STYLE = `
    figure.model{margin:36px 0;background:#1b1d22}
    figure.model model-viewer{display:block;width:100%;height:560px;background:#1b1d22}
    figure.model figcaption{font-size:.82rem;line-height:1.45;color:var(--muted);margin-top:8px;text-align:left}
    @media(max-width:700px){figure.model{margin:28px -19px}figure.model model-viewer{height:min(560px,70vh)}}
  `;

// ![alt](video:clip.mp4|poster.jpg) names two files already stored under blog/<slug>/ in tjm-images.
export function videoFigure(slug, alt, spec, bust) {
  const [file, poster] = String(spec || '').split('|');
  if (!SLUG.test(slug || '') || !VIDEO_FILE.test(file || '') || !POSTER_FILE.test(poster || '') || !alt) return `<p>${esc(alt || 'Video')}</p>`;
  const src = srcOf(`blog/${slug}/${file}`, bust);
  const still = srcOf(`blog/${slug}/${poster}`, bust);
  return `<figure class="photo video"><video controls playsinline preload="metadata" poster="${esc(still)}" src="${esc(src)}" aria-label="${esc(alt)}"></video></figure>`;
}

function splitSafeUrl(raw) {
  const url = String(raw || '').trim();
  if (!url || /[\s<>"'\\]/.test(url) || url.includes('..') || url.includes('//', 8)) return null;
  const q = url.indexOf('?');
  if (q < 0) return { path: url, href: url };
  const path = url.slice(0, q);
  const query = url.slice(q);
  if (!SAFE_QUERY.test(query)) return null;
  return { path, href: url };
}

export function safeModelUrl(raw) {
  const parts = splitSafeUrl(raw);
  if (!parts) return '';
  if (MODEL_HOST.test(parts.path) || (MODEL_PATH.test(parts.path) && !parts.path.startsWith('//'))) return parts.href;
  return '';
}

export function safePosterUrl(raw) {
  const url = String(raw || '').trim();
  if (!url) return '';
  const parts = splitSafeUrl(url);
  if (!parts) return '';
  if (POSTER_HOST.test(parts.path) || (POSTER_PATH.test(parts.path) && !parts.path.startsWith('//'))) return parts.href;
  return '';
}

function attr(tag, name) {
  const match = String(tag || '').match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return match ? (match[1] ?? match[2] ?? match[3] ?? '') : '';
}

function captionFromHtml(html) {
  return String(html || '')
    .replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

// Pasted <figure class="model"> blocks become the shortcode so blank lines inside
// the figure cannot split the markdown renderer.
export function collapseModelFigures(md) {
  return String(md || '').replace(/<figure\b[^>]*\bclass\s*=\s*["'][^"']*\bmodel\b[^"']*["'][^>]*>[\s\S]*?<\/figure>/gi, block => {
    const viewer = block.match(/<model-viewer\b[^>]*>/i)?.[0] || '';
    const src = attr(viewer, 'src');
    const poster = attr(viewer, 'poster');
    const alt = attr(viewer, 'alt').replace(/]/g, '');
    const caption = captionFromHtml(block.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i)?.[1] || '');
    if (!src || !alt) return block;
    const spec = poster ? `${src}|${poster}` : src;
    return caption ? `![${alt}](model:${spec})\n${caption}` : `![${alt}](model:${spec})`;
  });
}

export function modelFigure(alt, spec, caption, photos, bust) {
  const text = String(alt || '').trim();
  const [rawSrc, rawPoster] = String(spec || '').split('|');
  const src = safeModelUrl(rawSrc);
  const poster = rawPoster ? safePosterUrl(rawPoster) : '';
  if (!text || !src || (rawPoster && !poster)) return `<p>${esc(text || '3D model')}</p>`;
  const posterAttr = poster ? ` poster="${esc(poster)}"` : '';
  const captionHtml = String(caption || '').trim()
    ? `<figcaption>${inline(String(caption).trim(), photos || new Map(), bust || '')}</figcaption>`
    : '';
  return `<figure class="model"><model-viewer src="${esc(src)}"${posterAttr} alt="${esc(text)}" camera-controls auto-rotate camera-orbit="20deg 80deg auto" min-camera-orbit="auto auto 50%" max-camera-orbit="auto auto 200%" touch-action="pan-y" shadow-intensity="1" loading="lazy" style="width:100%;height:560px;background:#1b1d22"></model-viewer>${captionHtml}</figure>`;
}

export function storyHasModel(html) {
  return /<model-viewer\b/i.test(String(html || ''));
}

function figure(photo, alt, eager, bust) {
  const variants = [...(photo.variants || [])].filter(v => typeof v.key === 'string' && v.key.startsWith(`blog/${photo.slug}/`)).sort((a, b) => a.width - b.width);
  if (!variants.length || !alt) return `<p>${esc(alt || 'Photo')}</p>`;
  const pick = variants.find(v => v.width >= 960) || variants[variants.length - 1];
  const srcset = variants.map(v => `${srcOf(v.key, bust)} ${v.width}w`).join(', ');
  const height = pick.height || Math.max(1, Math.round(pick.width * photo.height / photo.width));
  const portrait = photo.height > photo.width ? ' portrait' : '';
  const load = eager ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"';
  return `<figure class="photo${portrait}"><img${load} src="${srcOf(pick.key, bust)}" srcset="${srcset}" sizes="(max-width: 800px) 100vw, 760px" width="${pick.width}" height="${height}" alt="${esc(alt)}" decoding="async"></figure>`;
}

export function renderMarkdown(md, photos, { eagerFirst = true, cacheBust = '', slug = '' } = {}) {
  const byId = new Map((photos || []).map(photo => [photo.id, photo]));
  const blocks = collapseModelFigures(String(md || '').replace(/\r\n/g, '\n')).trim().split(/\n\s*\n/);
  let first = eagerFirst;
  const out = [];
  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;
    const lines = trimmed.split('\n');
    const onlyPhoto = trimmed.match(/^!\[([^\]]*)\]\(photo:([a-f0-9]{10})\)$/);
    if (onlyPhoto) {
      const photo = byId.get(onlyPhoto[2]);
      out.push(photo ? figure(photo, onlyPhoto[1] || photo.alt, first, cacheBust) : `<p>${esc(`[Missing photo ${onlyPhoto[2]}]`)}</p>`);
      first = false;
      continue;
    }
    const onlyVideo = trimmed.match(/^!\[([^\]]*)\]\(video:([^)\s]+)\)$/);
    if (onlyVideo) {
      out.push(videoFigure(slug, onlyVideo[1], onlyVideo[2], ''));
      first = false;
      continue;
    }
    const modelLines = trimmed.split('\n');
    const onlyModel = modelLines[0].match(/^!\[([^\]]*)\]\(model:([^)\s]+)\)$/);
    if (onlyModel) {
      out.push(modelFigure(onlyModel[1], onlyModel[2], modelLines.slice(1).join('\n'), byId, cacheBust));
      first = false;
      continue;
    }
    if (trimmed === BITCOIN_LINE) {
      out.push('<p class="pay-bitcoin"><strong>You can pay with Bitcoin.</strong></p>');
      continue;
    }
    if (lines.length === 1) {
      const heading = trimmed.match(/^(#{2,3})\s+(.+)$/);
      if (heading) {
        const tag = heading[1].length === 2 ? 'h2' : 'h3';
        out.push(`<${tag}>${inline(heading[2], byId, cacheBust)}</${tag}>`);
        continue;
      }
    }
    if (lines.every(line => /^[-*] /.test(line))) {
      out.push('<ul>' + lines.map(line => `<li>${inline(line.replace(/^[-*] /, ''), byId, cacheBust)}</li>`).join('') + '</ul>');
      continue;
    }
    if (lines.every(line => /^\d+\. /.test(line))) {
      out.push('<ol>' + lines.map(line => `<li>${inline(line.replace(/^\d+\. /, ''), byId, cacheBust)}</li>`).join('') + '</ol>');
      continue;
    }
    if (lines.every(line => /^> /.test(line))) {
      out.push('<blockquote><p>' + lines.map(line => inline(line.replace(/^> /, ''), byId, cacheBust)).join('<br>') + '</p></blockquote>');
      continue;
    }
    out.push('<p>' + inline(trimmed, byId, cacheBust).replace(/\n/g, '<br>') + '</p>');
  }
  return out.join('\n');
}
