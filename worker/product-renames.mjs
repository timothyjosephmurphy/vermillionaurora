import products from '../catalog/all-products.mjs';
import { canonicalArtwork } from '../src/data/canonical-artworks.mjs';
// Product pages renamed to title-based slugs (Oct 2026). static/_redirects 301s the old tjm.art URLs;
// the legacy-domain redirect in site.mjs maps them directly to the new URL (one hop).
// Painting pages now live at /paintings/<slug>. Never reuse an old slug for a different painting.
const paintingSlugs = new Set(products.filter(product => product.type === 'painting').map(product => product.slug));
export const PRODUCT_RENAMES = Object.freeze({
  "painting-beach-walk": "sunset-in-el-tunco-el-salvador",
  "painting-family-portrait": "myself-my-mother-ruth-my-grandpa-howard",
  "painting-golden-reflection": "sunset-in-el-zonte-el-salvador",
  "painting-mount-rainier-at-sunset": "girl-wearing-flower-crown",
  "painting-portrait-in-blue": "grandpa-howard",
  "painting-sunset-reflection": "joaquim-in-zihuatanejo",
  "painting-sunset-shore": "daniel-portrait-1",
  "painting-two-soldiers": "rice-paddies-in-vietnam",
  "grandpa-mom-myself": "myself-my-mother-ruth-my-grandpa-howard",
  "painting-embrace": "romance-in-yelapa",
  "michael-and-katie-in-yelapa": "romance-in-yelapa",
  "sunset-from-la-libertad-el-salvador": "sunset-in-el-zonte-el-salvador",
  "joachim-in-zihuatanejo": "joaquim-in-zihuatanejo",
  "daniel-being-reprimanded-in-vietnam": "daniel-portrait-1",
  "sunset-from-atami-el-salvador": "sunset-in-el-tunco-el-salvador",
  "ukrainian-woman-with-flower-crown": "girl-wearing-flower-crown",
  "rice-paddy-in-vietnam": "rice-paddies-in-vietnam",
  "older-work-coconut-190": "older-work-hummingbird-feeder-190",
  "older-work-breedlove-ammous-livera": "older-work-ammous-livera", // Robert Breedlove portrait removed (distorted image)
  "painting-portrait-with-scarf": "archived-painting-img-1608" // Father Paul merged into My Dad, Paul Murphy (same painting, better photo)
});

// Book scans merged into their catalog painting (src/data/canonical-artworks.mjs) also go straight to it.
// Returns the public painting path when this request should 301, or null when the path stays.
export function relocatedPath(pathname) {
  const slug = pathname.match(/^\/(?:products|paintings)\/([a-z0-9-]+)\/?$/)?.[1];
  if (!slug) return null;
  const next = Object.hasOwn(PRODUCT_RENAMES, slug) ? PRODUCT_RENAMES[slug]
    : Object.hasOwn(canonicalArtwork, slug) ? canonicalArtwork[slug] : null;
  if (next) return `/paintings/${next}/`;
  if (pathname.startsWith('/products/') && paintingSlugs.has(slug)) return `/paintings/${slug}/`;
  return null;
}
export function renamedProductPath(pathname) {
  return relocatedPath(pathname) || pathname;
}
