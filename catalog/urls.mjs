import { publicSlug } from './painting-paths.mjs';

export { catalogSlugForPath, isOpaqueSlug, isPublicPainting, paintingRelocatedPath, paintingUrlMap, publicSlug, readableRenames, slugifyTitle } from './painting-paths.mjs';

// A painting product page is type "painting": originals, book-gallery paintings
// (including works sold only through a book), archive and older-work pages.
export const isPainting = product => product?.type === 'painting';

// Built file and public URL. Redirected duplicates share the surviving page.
export function ownPath(product) {
  if (!isPainting(product)) return `/products/${product.slug}/`;
  return `/paintings/${publicSlug(product.slug)}/`;
}

export function urlFor(product) {
  if (!isPainting(product)) return `/products/${product.slug}/`;
  return `/paintings/${publicSlug(product.slug)}/`;
}
