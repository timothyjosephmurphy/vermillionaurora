import products from './all-products.mjs';
import { canonicalArtwork } from '../src/data/canonical-artworks.mjs';
import { PRODUCT_RENAMES } from './legacy-product-renames.mjs';

// Hash and number-style painting slugs. Readable slugs (words, series names) stay as they are.
export function isOpaqueSlug(slug) {
  return /^book-art-[0-9a-f]{8,}$/.test(slug)
    || /^archived-painting-(?:img-)?\d+$/.test(slug)
    || /^paul-murphy-painting-\d+$/.test(slug)
    || /^painting-\d+$/.test(slug);
}

// "Painting #193" stays a number, as painting-193. Everything else is the title in lowercase hyphens.
export function slugifyTitle(title) {
  const numbered = String(title || '').trim().match(/^painting\s*#\s*(\d+)$/i);
  if (numbered) return `painting-${numbered[1]}`;
  const slug = String(title || '')
    .normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/&/g, ' and ')
    .replace(/[’']/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  return slug || 'painting';
}

const redirectKeys = new Set([...Object.keys(PRODUCT_RENAMES), ...Object.keys(canonicalArtwork)]);

function resolveChain(slug) {
  const seen = new Set();
  let current = slug;
  while (!seen.has(current) && (Object.hasOwn(PRODUCT_RENAMES, current) || Object.hasOwn(canonicalArtwork, current))) {
    seen.add(current);
    current = PRODUCT_RENAMES[current] || canonicalArtwork[current];
  }
  return current;
}

const taken = new Set(products.map(product => product.slug));
function claim(base) {
  let slug = base || 'painting';
  if (!taken.has(slug)) { taken.add(slug); return slug; }
  let n = 2;
  while (taken.has(`${slug}-${n}`)) n += 1;
  slug = `${slug}-${n}`;
  taken.add(slug);
  return slug;
}

const urlById = new Map();
const paintings = products.filter(product => product.type === 'painting');
for (const product of paintings) {
  if (redirectKeys.has(product.slug) || isOpaqueSlug(product.slug)) continue;
  urlById.set(product.slug, product.slug);
}
const opaqueOwners = paintings
  .filter(product => !redirectKeys.has(product.slug) && isOpaqueSlug(product.slug))
  .sort((a, b) => a.slug.localeCompare(b.slug));
for (const product of opaqueOwners) {
  let base = slugifyTitle(product.title);
  if (taken.has(base)) {
    const pages = product.bookSources?.[0]?.pages;
    if (pages?.length) base = `${base}-page-${pages.join('-')}`;
  }
  urlById.set(product.slug, claim(base));
}

export function isPublicPainting(slug) {
  return urlById.has(slug);
}

// Public /paintings/ slug. Merged duplicates and legacy renames follow to the surviving page.
export function publicSlug(slug) {
  const id = resolveChain(slug);
  return urlById.get(id) || id;
}

// Pretty URL segment or an old catalog slug → the stock id the page was built from.
export function catalogSlugForPath(pathSlug) {
  if (urlById.has(pathSlug)) return pathSlug;
  for (const [id, pretty] of urlById) if (pretty === pathSlug) return id;
  const chained = resolveChain(pathSlug);
  return urlById.has(chained) ? chained : null;
}

export function paintingRelocatedPath(pathname) {
  const slug = pathname.match(/^\/(?:products|paintings)\/([a-z0-9-]+)\/?$/)?.[1];
  if (!slug) return null;
  const known = urlById.has(slug) || urlById.has(resolveChain(slug)) || redirectKeys.has(slug);
  if (!known) return null;
  const dest = `/paintings/${publicSlug(slug)}/`;
  const here = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return here === dest ? null : dest;
}

export function readableRenames() {
  return opaqueOwners.map(product => ({
    id: product.slug,
    title: product.title,
    from: product.slug,
    to: urlById.get(product.slug),
  }));
}

// Committed lookup for the website Worker. It must not import the product catalog.
export function paintingUrlMap() {
  const publicBySlug = {};
  const ownerByPublic = {};
  for (const [id, pretty] of urlById) {
    publicBySlug[id] = pretty;
    ownerByPublic[pretty] = id;
  }
  for (const key of redirectKeys) {
    const pretty = urlById.get(resolveChain(key));
    if (pretty) publicBySlug[key] = pretty;
  }
  const sort = obj => Object.fromEntries(Object.entries(obj).sort(([a], [b]) => a.localeCompare(b)));
  return { publicBySlug: sort(publicBySlug), ownerByPublic: sort(ownerByPublic) };
}
