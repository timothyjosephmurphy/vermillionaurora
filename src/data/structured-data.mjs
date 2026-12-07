// Shared schema.org data. Social profiles mirror /links/.
export const SITE = 'https://tjm.art';
export const sameAs = [
  'https://www.instagram.com/tj_de_la_playa/',
  'https://www.facebook.com/profile.php?id=61594734493796',
  'https://x.com/tj_de_la_playa',
  'https://njump.me/npub10m0uf224v7tly6k6h8gl6kkmuhmx7969gmudmmhqj5pv65e03r9sxsumee'
];
export const person = {
  '@context': 'https://schema.org',
  '@type': ['Person', 'VisualArtist'],
  '@id': `${SITE}/#tj-murphy`,
  name: 'TJ Murphy',
  alternateName: 'Timothy Joseph Murphy',
  jobTitle: 'Watercolor artist',
  description: 'Seattle watercolor artist TJ Murphy paints Pacific Northwest light, travel scenes, portraits and murals in watercolor pastel.',
  url: `${SITE}/about/`,
  image: `${SITE}/about/images/tj-murphy-portrait.jpg`,
  homeLocation: { '@type': 'Place', name: 'Seattle, Washington' },
  brand: { '@type': 'Brand', name: 'Vermillion Aurora Productions' },
  sameAs
};
// Site name for search results: TJM.art (alternate: TJ Murphy).
export const website = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE}/#website`,
  name: 'TJM.art',
  alternateName: ['TJ Murphy', 'tjm.art'],
  url: `${SITE}/`,
  publisher: { '@id': `${SITE}/#tj-murphy` }
};
// Gallery and shop listings. Names and URLs only, so the page stays a catalog for search without repeating every image.
export const collectionPage = ({ name, url, crumbs, items }) => ({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'CollectionPage', '@id': `${url}#page`, name, url, isPartOf: { '@id': `${SITE}/#website` }, about: { '@id': `${SITE}/#tj-murphy` }, mainEntity: { '@id': `${url}#list` } },
    { '@type': 'ItemList', '@id': `${url}#list`, numberOfItems: items.length, itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, url: item.url, name: item.name })) },
    { '@type': 'BreadcrumbList', itemListElement: crumbs.map((crumb, i) => ({ '@type': 'ListItem', position: i + 1, name: crumb.name, item: crumb.url })) }
  ]
});
export const studio = { '@type': 'Organization', name: 'Vermillion Aurora Productions', url: `${SITE}/` };
export const ld = data => JSON.stringify(data).replace(/</g, '\\u003c');

const absolute = href => new URL(href, `${SITE}/`).href;

// A commission with no painting page is the service on /commissions/. Anything else without a
// link stays on the testimonials page, where the words are published.
function productUrl(t, painting) {
  if (t.paintingHref) return absolute(t.paintingHref);
  if (/commission/i.test(painting)) return `${SITE}/commissions/`;
  return `${SITE}/testimonials/`;
}

// Google review snippets reject VisualArtwork on itemReviewed. The reviewed item is the
// painting or commission as a Product (TJ Murphy / Vermillion Aurora Productions, a sole
// proprietorship). A nested Review is enough: do not invent an offer price or aggregateRating.
export function testimonialReviews(list) {
  return (Array.isArray(list) ? list : []).filter(t => t?.quote).map(t => {
    const painting = typeof t.painting === 'string' ? t.painting.trim() : '';
    const image = t.photo || t.video?.poster || '';
    const itemReviewed = {
      '@type': 'Product',
      name: !painting ? 'Painting by TJ Murphy' : painting.endsWith(' by TJ Murphy') ? painting : `${painting} by TJ Murphy`,
      url: productUrl(t, painting),
      brand: { '@type': 'Brand', name: 'TJ Murphy' },
      seller: { '@type': 'Person', '@id': person['@id'], name: person.name },
    };
    if (image) itemReviewed.image = absolute(image);
    return {
      '@type': 'Review',
      author: { '@type': 'Person', name: t.name },
      reviewBody: t.quote,
      itemReviewed,
    };
  });
}
