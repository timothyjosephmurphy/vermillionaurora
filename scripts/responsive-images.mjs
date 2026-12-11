// Point display images on DISPLAY_PAGES at committed WebP derivatives (static/display/,
// made by make-display-images.mjs) with srcset and layout-specific sizes.
// The catalog original stays in data-image-src for cart/catalog checks.
// Only HTML on DISPLAY_PAGES is rewritten. Original files, catalog JSON, print assets,
// and print samples are left untouched, so catalog and checkout hashes do not change.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { DISPLAY_PAGES, SIZES, DEFAULT_SIZES, PAGE_SIZES } from './display-images.config.mjs';
const map = JSON.parse(await readFile('scripts/display-images.json', 'utf8'));
const pick = v => v.filter(x => x.w <= 960).at(-1) || v[0];
const sizesFor = (before, page) => {
  let best = DEFAULT_SIZES, at = -1;
  for (const [cls, sizes] of SIZES) {
    const i = before.lastIndexOf(cls);
    if (i > at) { at = i; best = PAGE_SIZES[page]?.[cls] ?? sizes; }
  }
  return best;
};
const type = src => /\.png$/i.test(src) ? 'image/png' : 'image/jpeg';
let imgs = 0, backgrounds = 0;
for (const page of DISPLAY_PAGES) {
  const file = `dist${page}index.html`;
  const html = await readFile(file, 'utf8').catch(() => null);
  if (html === null) continue;
  let next = html.replace(/<img\b[^>]*>/g, (tag, offset) => {
    const src = tag.match(/\ssrc="([^"]+)"/)?.[1];
    const entry = src && map[src];
    if (!entry || /\ssrcset=/.test(tag)) return tag;
    const v = entry.variants;
    // Look back over the surrounding markup to find the layout this image sits in.
    const sizes = sizesFor(html.slice(Math.max(0, offset - 600), offset), page);
    const keep = /\sdata-image-src=/.test(tag) ? '' : ` data-image-src="${src}"`;
    imgs++;
    return tag.replace(` src="${src}"`, `${keep} src="${pick(v).src}" srcset="${v.map(x => `${x.src} ${x.w}w`).join(', ')}" sizes="${sizes}"`);
  });
  // Preload hints must point at the same file the page will actually use.
  next = next.replace(/<link rel="preload" as="image" href="([^"]+)"/g, (m, src) => map[src] ? `<link rel="preload" as="image" type="image/webp" href="${pick(map[src].variants).src}"` : m);
  // Inline background images (e.g. the homepage featured painting panel).
  next = next.replace(/background-image:url\('([^']+)'\)/g, (m, src) => {
    const entry = map[src];
    if (!entry) return m;
    backgrounds++;
    return `${m};background-image:image-set(url('${pick(entry.variants).src}') type('image/webp'),url('${src}') type('${type(src)}'))`;
  });
  if (next !== html) await writeFile(file, next);
}
// Painting pages: only the main (fetchpriority="high") image becomes responsive WebP, with intrinsic
// width/height so it reserves space. The original stays in data-image-src, the full-screen viewer and
// og:image, so print, checkout and catalog checks are unaffected.
const webpSize = buf => {
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null;
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
  if (chunk === 'VP8L') { const b = buf.readUInt32LE(21); return { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 }; }
  if (chunk === 'VP8X') return { w: buf.readUIntLE(24, 3) + 1, h: buf.readUIntLE(27, 3) + 1 };
  return null;
};
const PRODUCT_SIZES = '(max-width: 980px) calc(100vw - 48px), 560px';
let products = 0;
for (const dir of ['dist/products', 'dist/paintings']) for (const slug of await readdir(dir).catch(() => [])) {
  const file = `${dir}/${slug}/index.html`;
  const html = await readFile(file, 'utf8').catch(() => null);
  if (html === null) continue;
  const next = html.replace(/<img\b[^>]*\sfetchpriority="high"[^>]*>/, tag => {
    const src = tag.match(/\ssrc="([^"]+)"/)?.[1], entry = src && map[src];
    if (!entry || /\ssrcset=/.test(tag)) return tag;
    const v = entry.variants, largest = v.at(-1);
    const dims = webpSize(Buffer.from(readFileSync(`static${largest.src}`)));
    let out = tag.replace(` src="${src}"`, ` data-image-src="${src}" src="${pick(v).src}" srcset="${v.map(x => `${x.src} ${x.w}w`).join(', ')}" sizes="${PRODUCT_SIZES}"`);
    if (dims && !/\swidth=/.test(tag)) out = out.replace(/^<img\b/, `<img width="${dims.w}" height="${dims.h}"`);
    products++;
    return out;
  })
  // Full-screen view and its "open" link: the largest display WebP (served from img.tjm.art by
  // r2-image-urls.mjs) instead of the multi-megabyte original; the original stays in data-image-src.
  .replace(/(<dialog id="painting-lightbox"[^>]*>[^]*?)(<img\b[^>]*>)/, (m, pre, tag) => {
    const src = tag.match(/\ssrc="([^"]+)"/)?.[1], entry = src && map[src];
    if (!entry || /\sdata-image-src=/.test(tag)) return m;
    return pre + tag.replace(` src="${src}"`, ` data-image-src="${src}" src="${entry.variants.at(-1).src}"`);
  })
  .replace(/(<a class="painting-image-trigger" href=")([^"]+)"/, (m, pre, href) => map[href] ? `${pre}${map[href].variants.at(-1).src}"` : m);
  if (next !== html) await writeFile(file, next);
}
console.log(`Responsive WebP display images: ${imgs} img tags, ${backgrounds} inline backgrounds, ${products} painting-page main images`);
