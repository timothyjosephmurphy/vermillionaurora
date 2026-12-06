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

// ![alt](video:clip.mp4|poster.jpg) names two files already stored under blog/<slug>/ in tjm-images.
export function videoFigure(slug, alt, spec, bust) {
  const [file, poster] = String(spec || '').split('|');
  if (!SLUG.test(slug || '') || !VIDEO_FILE.test(file || '') || !POSTER_FILE.test(poster || '') || !alt) return `<p>${esc(alt || 'Video')}</p>`;
  const src = srcOf(`blog/${slug}/${file}`, bust);
  const still = srcOf(`blog/${slug}/${poster}`, bust);
  return `<figure class="photo video"><video controls playsinline preload="metadata" poster="${esc(still)}" src="${esc(src)}" aria-label="${esc(alt)}"></video></figure>`;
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
  const blocks = String(md || '').replace(/\r\n/g, '\n').trim().split(/\n\s*\n/);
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
