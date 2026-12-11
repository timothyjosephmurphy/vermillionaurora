// Visible category in product breadcrumbs (studio-tracker #95).
// Available originals that only pointed at the whole gallery now name Available Paintings.
// Sold and not-for-sale originals stay on Gallery. Book sections use their own back label.
const productBack = href => href.startsWith('/products/') || href.startsWith('/paintings/');
export function productCrumb(product) {
  const href = product.back?.href || '/gallery/';
  const fromLabel = String(product.back?.label || '').replace(/^←\s*Back to\s+/u, '').trim();
  if (product.archive) return { href, name: 'Archived Paintings' };
  if (product.olderWork && !productBack(href)) return { href, name: 'Older Work' };
  if (product.series === 'strawberry-point' && !productBack(href)) return { href, name: 'Strawberry Point Backpacking Trip' };
  if (product.artist === 'Paul Murphy') return { href, name: 'Paul Murphy' };
  if (product.type === 'commission') return { href, name: 'Commissions' };
  if (productBack(href) || href.startsWith('/book-galleries/')) return { href, name: fromLabel || 'Gallery' };
  if (product.type === 'painting' && product.listing?.status === 'available' && (href === '/gallery/' || href === '/gallery')) {
    return { href: '/gallery/available/', name: 'Available Paintings' };
  }
  return { href, name: 'Gallery' };
}
