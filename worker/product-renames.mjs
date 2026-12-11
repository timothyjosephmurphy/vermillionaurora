import { paintingRelocatedPath } from '../catalog/painting-paths.mjs';

export { PRODUCT_RENAMES } from '../catalog/legacy-product-renames.mjs';

// Legacy ids, merged book scans, and opaque painting slugs 301 to the public /paintings/ URL.
export function relocatedPath(pathname) {
  return paintingRelocatedPath(pathname);
}
export function renamedProductPath(pathname) {
  return relocatedPath(pathname) || pathname;
}
