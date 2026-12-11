import { canonicalArtwork } from '../src/data/canonical-artworks.mjs';
import { PRODUCT_RENAMES } from '../worker/product-renames.mjs';

// A painting product page is type "painting": originals, book-gallery paintings
// (including works sold only through a book), archive and older-work pages.
export const isPainting = product => product?.type === 'painting';

// Merged duplicates keep one public page. Their own slug still builds a file, but links and canonicals use the survivor.
export function publicSlug(slug) {
  return PRODUCT_RENAMES[slug] || canonicalArtwork[slug] || slug;
}

// Where the built HTML file lives. Redirect sources keep a file under their own slug.
export function ownPath(product) {
  return `/${isPainting(product) ? 'paintings' : 'products'}/${product.slug}/`;
}

// Public URL. Paintings use /paintings/<slug>; books, commissions and other products stay at /products/.
export function urlFor(product) {
  if (!isPainting(product)) return `/products/${product.slug}/`;
  return `/paintings/${publicSlug(product.slug)}/`;
}
