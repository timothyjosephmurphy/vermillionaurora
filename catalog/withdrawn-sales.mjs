// Paintings that TJ has withdrawn from sale entirely: no original, prints or other merchandise.
// The painting pages and animations remain on the site.
export const WITHDRAWN_FROM_SALE = {
  'archived-painting-354': true, // Lion. TJ, Dec 31 2026: not for sale, original and prints.
};
export const isWithdrawnFromSale = id => Object.hasOwn(WITHDRAWN_FROM_SALE, String(id || ''));
export const isWithdrawnPrint = id => Object.keys(WITHDRAWN_FROM_SALE).some(p => String(id || '').startsWith('print-' + p + '-'));
