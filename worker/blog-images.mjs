// Photo bytes for /blog-admin/. The browser resizes; the Worker only checks the
// file and the key, then writes tjm-images under blog/<slug>/.
export const IMAGE_ORIGIN = 'https://img.tjm.art';
export const MAX_IMAGE_BYTES = 8_000_000;
export const MAX_MODEL_BYTES = 40_000_000;
const WIDTHS = [480, 960, 1600];

export function variantWidths(natural) {
  const width = Number(natural);
  if (!Number.isInteger(width) || width < 1 || width > 12000) return [];
  const out = WIDTHS.filter(w => w < width);
  if (width <= 1600) out.push(width);
  else if (!out.includes(1600)) out.push(1600);
  return out;
}

export function variantHeight(sourceWidth, sourceHeight, width) {
  return Math.max(1, Math.round(width * sourceHeight / sourceWidth));
}

export function photoKey(slug, base, hash, width) {
  return `blog/${slug}/${base}-${hash}-${width}.webp`;
}

export function socialKey(slug) {
  return `blog/${slug}/social.jpg`;
}

export function validModelName(name) {
  return typeof name === 'string' && /^[a-z0-9][a-z0-9._-]{0,80}\.glb$/.test(name);
}

export function modelKey(slug, name) {
  return `blog/${slug}/${name}`;
}

export function isGlb(bytes) {
  const b = new Uint8Array(bytes);
  if (b.byteLength < 12) return false;
  return b[0] === 0x67 && b[1] === 0x6c && b[2] === 0x54 && b[3] === 0x46;
}

export function validSlug(slug) {
  return typeof slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80;
}

export function validBase(base) {
  return typeof base === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(base) && base.length <= 40;
}

export function validHash(hash) {
  return typeof hash === 'string' && /^[a-f0-9]{10}$/.test(hash);
}

export function isWebp(bytes) {
  const b = new Uint8Array(bytes);
  if (b.byteLength < 12) return false;
  const mark = String.fromCharCode(b[0], b[1], b[2], b[3], b[8], b[9], b[10], b[11]);
  return mark === 'RIFFWEBP';
}

// SOF dimensions. Returns null when the buffer is not a JPEG we can measure.
export function jpegSize(bytes) {
  const b = new Uint8Array(bytes);
  if (b.byteLength < 10 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 8 < b.byteLength) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    if (marker === 0xd8 || marker === 0xd9) return null;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
    const len = (b[i + 2] << 8) + b[i + 3];
    if (len < 2 || i + 2 + len > b.byteLength) return null;
    if (marker >= 0xc0 && marker <= 0xc3) {
      return { height: (b[i + 5] << 8) + b[i + 6], width: (b[i + 7] << 8) + b[i + 8] };
    }
    i += 2 + len;
  }
  return null;
}

export function sameBytes(a, b) {
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  if (x.byteLength !== y.byteLength) return false;
  let diff = 0;
  for (let i = 0; i < x.byteLength; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

// Writes the object. Same bytes are left in place. Different bytes need replace=true.
export async function writeImage(bucket, key, bytes, contentType, replace) {
  if (!bucket) throw Error('Image storage is not configured.');
  const existing = await bucket.get(key);
  if (existing) {
    const prev = await existing.arrayBuffer();
    if (sameBytes(prev, bytes)) return { ok: true, unchanged: true };
    if (!replace) return { conflict: true };
  }
  await bucket.put(key, bytes, {
    httpMetadata: {
      contentType,
      cacheControl: 'public, max-age=86400, s-maxage=31536000, stale-while-revalidate=604800',
    },
  });
  return { ok: true };
}
