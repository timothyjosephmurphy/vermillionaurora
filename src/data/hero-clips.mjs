// Homepage hero carousel clip definitions and strict runtime manifest validation.
// Shared by src/pages/index.astro (built-in fallback), worker/hero-manifest.mjs (R2 API),
// and unit tests. Never touches /play/ routes or R2 play/ folders.

export const HERO_IMAGE_ORIGIN = 'https://img.tjm.art';
export const HERO_ORIGIN = 'https://img.tjm.art/hero/v1';
export const HERO_MANIFEST_KEY = 'hero/manifest.json';
export const HERO_UPLOAD_PREFIX = 'hero/uploads/';
export const HERO_MANIFEST_PATH = '/api/hero-manifest';
export const HERO_MANIFEST_CACHE_CONTROL = 'public, max-age=30, stale-while-revalidate=60';
export const HERO_MAX_CLIPS = 30;

const HERO_OVERRIDES = {
  '07-hope-vermillion-aurora': {
    webm: 'https://img.tjm.art/hero/v2/07-hope-vermillion-aurora.webm',
    mp4: 'https://img.tjm.art/hero/v2/07-hope-vermillion-aurora.mp4',
    poster: 'https://img.tjm.art/hero/v2/07-hope-vermillion-aurora-poster.webp',
  },
  '08-strawberry-point-1': {
    webm: 'https://img.tjm.art/hero/v3/08-strawberry-point-1.webm?v=3',
    mp4: 'https://img.tjm.art/hero/v3/08-strawberry-point-1.mp4?v=3',
    poster: 'https://img.tjm.art/hero/v3/08-strawberry-point-1-poster.webp?v=3',
  },
};

const DEFAULT_TITLES = {
  '01-sunrise-el-zonte': 'Sunrise, El Zonte',
  '02-el-zonte-at-dawn': 'El Zonte at Dawn',
  '03-el-zonte-before-dawn': 'El Zonte Before Dawn',
  '04-flamenco-guitarist-zihuatanejo': 'Flamenco Guitarist, Zihuatanejo',
  '05-sedona-bell-rock': 'Sedona Bell Rock',
  '06-sunset-twelve-apostles': 'Sunset, Twelve Apostles',
  '07-hope-vermillion-aurora': 'Hope (Vermillion Aurora)',
  '08-strawberry-point-1': 'Strawberry Point #1',
  '09-close-to-the-edge': 'Close to the Edge',
};

const DEFAULT_IDS = [
  '01-sunrise-el-zonte',
  '02-el-zonte-at-dawn',
  '03-el-zonte-before-dawn',
  '04-flamenco-guitarist-zihuatanejo',
  '05-sedona-bell-rock',
  '06-sunset-twelve-apostles',
  '07-hope-vermillion-aurora',
  '08-strawberry-point-1',
  '09-close-to-the-edge',
];

export const DEFAULT_HERO_CLIPS = Object.freeze(
  DEFAULT_IDS.map((id) => {
    const media = HERO_OVERRIDES[id] || {
      webm: `${HERO_ORIGIN}/${id}.webm`,
      mp4: `${HERO_ORIGIN}/${id}.mp4`,
      poster: `${HERO_ORIGIN}/${id}-poster.webp`,
    };
    return Object.freeze({
      id,
      title: DEFAULT_TITLES[id] || humanizeClipId(id),
      enabled: true,
      ...media,
    });
  })
);

// Compact built-in fallback shape embedded in index.astro data-hero-clips.
export const FALLBACK_HERO_CLIPS = Object.freeze(
  DEFAULT_HERO_CLIPS.map(({ id, webm, mp4, poster }) => Object.freeze({ id, webm, mp4, poster }))
);

export function humanizeClipId(id) {
  return String(id || '')
    .replace(/^\d+[-_]+/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b[a-z]/g, (c) => c.toUpperCase())
    .trim() || String(id || '');
}

export function validClipId(id) {
  return typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{0,79}$/.test(id);
}

const KIND_EXT = {
  webm: /\.webm$/i,
  mp4: /\.mp4$/i,
  poster: /\.(?:webp|jpe?g|png)$/i,
};

// Allow only https://img.tjm.art/... or same-origin /... paths, never /play/ or traversal.
export function isAllowedHeroUrl(raw, kind) {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500 || /[\s\u0000-\u001f\u007f\\]/.test(trimmed)) return false;
  if (trimmed.startsWith('//') || trimmed.includes('..')) return false;
  let parsed;
  const relative = trimmed.startsWith('/');
  try {
    parsed = relative ? new URL(trimmed, 'https://tjm.art') : new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.username || parsed.password) return false;
  if (relative) {
    if (parsed.origin !== 'https://tjm.art') return false;
  } else {
    if (parsed.protocol !== 'https:' || parsed.origin !== HERO_IMAGE_ORIGIN) return false;
  }
  const pathname = parsed.pathname;
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  if (pathname.includes('..') || decoded.includes('..') || decoded.includes('\\')) return false;
  if (decoded === '/play' || decoded.startsWith('/play/')) return false;
  if (kind && KIND_EXT[kind] && !KIND_EXT[kind].test(pathname)) return false;
  return true;
}

export function validateHeroClip(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  if (!validClipId(id)) return null;
  if (raw.enabled !== undefined && typeof raw.enabled !== 'boolean') return null;
  const enabled = raw.enabled === undefined ? true : raw.enabled;
  const poster = typeof raw.poster === 'string' ? raw.poster.trim() : '';
  if (!isAllowedHeroUrl(poster, 'poster')) return null;

  const mp4 = typeof raw.mp4 === 'string' ? raw.mp4.trim() : '';
  const webm = typeof raw.webm === 'string' ? raw.webm.trim() : '';
  if (mp4 && !isAllowedHeroUrl(mp4, 'mp4')) return null;
  if (webm && !isAllowedHeroUrl(webm, 'webm')) return null;
  if (!mp4 && !webm) return null;

  let title = '';
  if (raw.title !== undefined && raw.title !== null) {
    if (typeof raw.title !== 'string') return null;
    title = raw.title.replace(/\s+/g, ' ').trim();
    if (title.length > 120) return null;
  }
  if (!title) title = DEFAULT_TITLES[id] || humanizeClipId(id);

  return { id, title, enabled, webm, mp4, poster };
}

function cloneDefault(list) {
  return list.map((c) => ({ ...c }));
}

export function validateHeroManifest(raw, { includeDisabled = false, fallback = DEFAULT_HERO_CLIPS } = {}) {
  let input = raw;
  if (typeof input === 'string') {
    try {
      input = JSON.parse(input);
    } catch {
      return { clips: cloneDefault(fallback), usedFallback: true, dropped: 0, reason: 'invalid-json', updatedAt: null };
    }
  }
  const updatedAt = input && typeof input === 'object' && !Array.isArray(input) && typeof input.updatedAt === 'string'
    ? input.updatedAt
    : null;
  const list = Array.isArray(input) ? input : (input && typeof input === 'object' && Array.isArray(input.clips) ? input.clips : null);
  if (!list) {
    return { clips: cloneDefault(fallback), usedFallback: true, dropped: 0, reason: 'invalid-shape', updatedAt: null };
  }

  const seen = new Set();
  const valid = [];
  let dropped = 0;
  for (const item of list) {
    if (valid.length >= HERO_MAX_CLIPS) {
      dropped += 1;
      continue;
    }
    const clip = validateHeroClip(item);
    if (!clip || seen.has(clip.id)) {
      dropped += 1;
      continue;
    }
    seen.add(clip.id);
    if (includeDisabled || clip.enabled) valid.push(clip);
  }

  if (valid.length === 0) {
    return { clips: cloneDefault(fallback), usedFallback: true, dropped, reason: 'empty-after-validation', updatedAt: null };
  }
  return { clips: valid, usedFallback: false, dropped, reason: null, updatedAt };
}

// Strict validation for /blog-admin/ save: never silently drops bad entries.
export function validateHeroManifestForSave(raw) {
  const list = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' && Array.isArray(raw.clips) ? raw.clips : null);
  if (!list) return { ok: false, error: 'Manifest must contain a clips array.' };
  if (list.length === 0) return { ok: false, error: 'Add at least one clip before saving.' };
  if (list.length > HERO_MAX_CLIPS) return { ok: false, error: `At most ${HERO_MAX_CLIPS} clips are allowed.` };

  const seen = new Set();
  const clips = [];
  for (let i = 0; i < list.length; i += 1) {
    const clip = validateHeroClip(list[i]);
    if (!clip) {
      const label = list[i] && typeof list[i] === 'object' && list[i].id ? `"${list[i].id}"` : `#${i + 1}`;
      return {
        ok: false,
        error: `Clip ${label} is invalid. Check its ID (lowercase letters/numbers/hyphens) and ensure URLs are on https://img.tjm.art/ (or same-origin /) with valid .mp4, .webm, and .webp/.jpg/.png extensions.`,
      };
    }
    if (seen.has(clip.id)) {
      return { ok: false, error: `Duplicate clip ID "${clip.id}". Every clip needs a unique ID.` };
    }
    seen.add(clip.id);
    clips.push(clip);
  }
  if (!clips.some((c) => c.enabled)) {
    return { ok: false, error: 'Keep at least one clip enabled so the homepage hero is not empty.' };
  }
  return { ok: true, clips };
}
