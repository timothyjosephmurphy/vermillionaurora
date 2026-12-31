// Runtime homepage hero carousel manifest and authenticated media upload.
// Reads and writes hero/manifest.json and hero/uploads/* in the R2 IMAGES bucket (tjm-images).
// Never touches /play/ routes or R2 play/ folders.
import {
  DEFAULT_HERO_CLIPS,
  HERO_IMAGE_ORIGIN,
  HERO_MANIFEST_CACHE_CONTROL,
  HERO_MANIFEST_KEY,
  HERO_MANIFEST_PATH,
  HERO_UPLOAD_PREFIX,
  validateHeroManifest,
  validateHeroManifestForSave,
} from '../src/data/hero-clips.mjs';
import { isWebp, sameBytes } from './blog-images.mjs';

export { HERO_MANIFEST_PATH };

export const MAX_HERO_VIDEO_BYTES = 25_000_000;
export const MAX_HERO_POSTER_BYTES = 4_000_000;

const MEDIA_KINDS = {
  mp4: { contentType: 'video/mp4', maxBytes: MAX_HERO_VIDEO_BYTES, ext: '.mp4', check: isMp4 },
  webm: { contentType: 'video/webm', maxBytes: MAX_HERO_VIDEO_BYTES, ext: '.webm', check: isWebm },
  poster: { contentType: 'image/webp', maxBytes: MAX_HERO_POSTER_BYTES, ext: '-poster.webp', check: isWebp },
};

export function isMp4(bytes) {
  const b = new Uint8Array(bytes);
  if (b.byteLength < 12) return false;
  return b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70;
}

export function isWebm(bytes) {
  const b = new Uint8Array(bytes);
  if (b.byteLength < 4) return false;
  return b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
}

export function validUploadId(id) {
  return typeof id === 'string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(id);
}

export function validVersionToken(v) {
  return typeof v === 'string' && /^[a-z0-9]{1,16}$/.test(v);
}

export function heroMediaKey(id, kind, version) {
  if (!validUploadId(id)) throw Error('Use a clip ID with lowercase letters, numbers, and hyphens.');
  const spec = MEDIA_KINDS[kind];
  if (!spec) throw Error('Unknown media kind. Use mp4, webm, or poster.');
  if (!validVersionToken(version)) throw Error('Invalid version token.');
  const key = `${HERO_UPLOAD_PREFIX}${id}-${version}${spec.ext}`;
  if (!key.startsWith(HERO_UPLOAD_PREFIX) || key.includes('..')) throw Error('Invalid media key.');
  return key;
}

export async function readHeroManifest(env, { includeDisabled = false } = {}) {
  if (!env?.IMAGES) {
    return {
      version: 1,
      clips: DEFAULT_HERO_CLIPS.map((c) => ({ ...c })),
      source: 'fallback',
      updatedAt: null,
      usedFallback: true,
      dropped: 0,
    };
  }
  try {
    const obj = await env.IMAGES.get(HERO_MANIFEST_KEY);
    if (!obj) {
      return {
        version: 1,
        clips: DEFAULT_HERO_CLIPS.map((c) => ({ ...c })),
        source: 'fallback',
        updatedAt: null,
        usedFallback: true,
        dropped: 0,
      };
    }
    const text = typeof obj.text === 'function'
      ? await obj.text()
      : new TextDecoder().decode(await obj.arrayBuffer());
    const result = validateHeroManifest(text, { includeDisabled });
    return {
      version: 1,
      clips: result.clips,
      source: result.usedFallback ? 'fallback' : 'r2',
      updatedAt: result.updatedAt,
      usedFallback: result.usedFallback,
      dropped: result.dropped,
    };
  } catch {
    return {
      version: 1,
      clips: DEFAULT_HERO_CLIPS.map((c) => ({ ...c })),
      source: 'fallback',
      updatedAt: null,
      usedFallback: true,
      dropped: 0,
    };
  }
}

export async function heroManifestResponse(request, env) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', {
      status: 405,
      headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' },
    });
  }
  const data = await readHeroManifest(env, { includeDisabled: false });
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': HERO_MANIFEST_CACHE_CONTROL,
    'X-Content-Type-Options': 'nosniff',
    'X-Hero-Source': data.source,
  };
  if (request.method === 'HEAD') return new Response(null, { status: 200, headers });
  return new Response(
    JSON.stringify({
      version: data.version,
      updatedAt: data.updatedAt,
      source: data.source,
      clips: data.clips,
    }),
    { status: 200, headers }
  );
}

export async function saveHeroManifest(env, body) {
  if (!env?.IMAGES) throw Error('Image storage is not configured.');
  const check = validateHeroManifestForSave(body);
  if (!check.ok) throw Error(check.error);
  const updatedAt = new Date().toISOString();
  const payload = JSON.stringify({ version: 1, updatedAt, clips: check.clips }, null, 2);
  await env.IMAGES.put(HERO_MANIFEST_KEY, payload, {
    httpMetadata: {
      contentType: 'application/json; charset=utf-8',
      cacheControl: HERO_MANIFEST_CACHE_CONTROL,
    },
  });
  return { ok: true, version: 1, updatedAt, clips: check.clips, source: 'r2' };
}

export async function putHeroMedia(env, url, request) {
  if (!env?.IMAGES) throw Error('Image storage is not configured.');
  const id = (url.searchParams.get('id') || '').toLowerCase();
  const kind = (url.searchParams.get('kind') || '').toLowerCase();
  const version = (url.searchParams.get('v') || '').toLowerCase() || Date.now().toString(36).slice(-8);
  const replace = url.searchParams.get('replace') === '1';

  const spec = MEDIA_KINDS[kind];
  if (!spec) throw Error('Unknown media kind. Use mp4, webm, or poster.');
  const key = heroMediaKey(id, kind, version);

  const bytes = await request.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > spec.maxBytes) {
    const limitMb = Math.round(spec.maxBytes / 1_000_000);
    throw Error(`File must be between 1 byte and ${limitMb} MB.`);
  }
  if (!spec.check(bytes)) {
    throw Error(`Uploaded file does not match the expected ${kind.toUpperCase()} format.`);
  }

  const existing = await env.IMAGES.get(key);
  if (existing) {
    const prev = await existing.arrayBuffer();
    if (sameBytes(prev, bytes)) {
      return { ok: true, unchanged: true, key, url: `${HERO_IMAGE_ORIGIN}/${key}`, kind, bytes: bytes.byteLength };
    }
    if (!replace) {
      return { conflict: true, error: `${key} already exists with different bytes.` };
    }
  }

  await env.IMAGES.put(key, bytes, {
    httpMetadata: {
      contentType: spec.contentType,
      cacheControl: 'public, max-age=31536000, immutable',
    },
  });
  return { ok: true, key, url: `${HERO_IMAGE_ORIGIN}/${key}`, kind, bytes: bytes.byteLength };
}
