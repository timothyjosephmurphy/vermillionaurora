import map from '../catalog/painting-url-map.json' with { type: 'json' };

// Path slug (pretty URL, catalog id, or legacy alias) → the stock id the page was built from.
export function catalogSlugForPath(pathSlug) {
  if (map.ownerByPublic[pathSlug]) return map.ownerByPublic[pathSlug];
  const pub = map.publicBySlug[pathSlug];
  return pub ? map.ownerByPublic[pub] || null : null;
}

// 301 target for an old painting path, or null when the request is already canonical.
export function paintingRelocatedPath(pathname) {
  const slug = pathname.match(/^\/(?:products|paintings)\/([a-z0-9-]+)\/?$/)?.[1];
  if (!slug) return null;
  const pub = map.publicBySlug[slug];
  if (!pub) return null;
  const dest = `/paintings/${pub}/`;
  const here = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return here === dest ? null : dest;
}
