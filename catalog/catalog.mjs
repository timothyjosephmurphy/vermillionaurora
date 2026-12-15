import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import productData from './all-products.mjs';
import collectionData from './collections.json' with {type:'json'};
import { createHash } from 'node:crypto';
export { isPainting, ownPath, publicSlug, urlFor } from './urls.mjs';

export const products = productData;
export const collections = collectionData;
export const byId = Object.fromEntries(products.map(p => [p.id, p]));
export const catalogVersion = createHash('sha256').update(JSON.stringify({products, collections})).digest('hex').slice(0, 20);
export const statusLabel = p => ({available:'Available', sold:'Sold', 'not-for-sale':'Not for sale', inquiry:'Available by inquiry', unavailable:'Not currently available', retired:'Unavailable'})[p.listing?.status] || '';
// Visible price text omits the currency (all prices are USD); pass true where the code must be shown.
export const priceLabel = (p, currency=false) => p.listing?.price ? `${p.listing.price.from ? 'From ' : ''}$${Number(p.listing.price.amount).toLocaleString('en-US', {maximumFractionDigits:2})}${currency ? ` ${p.listing.price.currency}` : ''}` : '';
export function dimensionLabel(p) {
  if (!p.dimensions) return 'Measurements available on request';
  const {width, height, unit} = p.dimensions;
  return p.dimensionOrder === 'height-width' ? `${height} × ${width} ${unit} (H × W)` : `${width} × ${height} ${unit} (W × H)`;
}

// Gallery-card size line: both units, e.g. "13 × 24 in (33 × 61 cm) (W × H)". Same order rule as dimensionLabel.
// Inches show up to one decimal, centimetres are rounded to the nearest whole cm. Product pages keep the stored unit.
export function dimensionLabelBoth(p) {
  if (!p.dimensions) return dimensionLabel(p);
  const {width, height, unit} = p.dimensions;
  if (unit !== 'in' && unit !== 'cm') return dimensionLabel(p);
  const inch = v => +(unit === 'in' ? v : v / 2.54).toFixed(1), cm = v => Math.round(unit === 'cm' ? v : v * 2.54);
  const hw = p.dimensionOrder === 'height-width', [a, b] = hw ? [height, width] : [width, height];
  return `${inch(a)} × ${inch(b)} in (${cm(a)} × ${cm(b)} cm) ${hw ? '(H × W)' : '(W × H)'}`;
}
export function validateCatalog(items=products, groups=collections) {
  const ids=new Set(), slugs=new Set();
  const fail=(p,msg)=>{throw Error(`Catalog ${p.id || '(missing id)'}: ${msg}`);};
  const media=(p,img)=>{
    if (!img?.src || !img.alt) fail(p,'image and alt text required');
    if (!img.src.startsWith('/') && !img.src.startsWith('https://')) fail(p,'image URL must use HTTPS or a site path');
    if (img.src.startsWith('/') && !existsSync(resolve(process.cwd(),img.src.slice(1)))) fail(p,`missing image ${img.src}`);
  };
  for(const p of items) {
    if (!/^[a-z0-9-]+$/.test(p.id) || !/^[a-z0-9-]+$/.test(p.slug) || ids.has(p.id) || slugs.has(p.slug)) fail(p,'invalid or duplicate identity');
    // These IDs are existing Durable Object names. A URL rename needs an explicit migration.
    if(p.id!==p.slug) fail(p,'keep stock identity and slug stable');
    ids.add(p.id);slugs.add(p.slug);
    if (!p.title || !['painting','commission','book','work'].includes(p.type)) fail(p,'title or type missing');
    if (!Array.isArray(p.story)) fail(p,'story must be an array of paragraphs');
    if (['painting','book'].includes(p.type)) media(p,p.image);
    for(const img of p.examples || []) media(p,img);
    // Extra product photos (room shots) and an optional product video, both reusable per painting.
    // Their files live in static/ (published at the site root).
    const published=src=>src?.startsWith('/')&&[src.slice(1),'static'+src].some(f=>existsSync(resolve(process.cwd(),f)));
    for(const g of p.gallery || []) {
      if(!g.alt || !published(g.fallback) || !Array.isArray(g.widths) || !g.widths.length || !(g.width>0&&g.height>0)) fail(p,'gallery photo needs alt text, a fallback file, widths and size');
      for(const w of g.widths) for(const ext of ['avif','webp']) if(!published(`${g.base}-${w}.${ext}`)) fail(p,`missing gallery image ${g.base}-${w}.${ext}`);
    }
    if(p.video) {
      const v=p.video;
      if(!v.label || !Array.isArray(v.sources) || !v.sources.length || v.sources.some(s=>!s.src?.startsWith('https://media.vermillionaurora.com/') || s.type!=='video/mp4')) fail(p,'video needs a label and HTTPS MP4 sources on the media domain');
      if(!published(v.poster)) fail(p,`missing video poster ${v.poster}`);
    }
    const price=p.listing?.price;
    if(p.type!=='book' && !['available','sold','not-for-sale','inquiry','unavailable','retired'].includes(p.listing?.status)) fail(p,'listing status required');
    if(price && (!/^\d+\.\d{2}$/.test(price.amount) || Number(price.amount)<=0 || price.currency!=='USD')) fail(p,'positive USD price with two decimal places required');
    if(p.listing?.status==='available' && !price) fail(p,'available artwork needs a price');
    if(p.dimensions && (!['in','cm'].includes(p.dimensions.unit) || !['width','height'].every(k=>Number.isFinite(p.dimensions[k])&&p.dimensions[k]>0))) fail(p,'invalid dimensions');
    if(p.type==='book' && p.listing?.status==='inquiry') {
      // Books not sold through checkout (no print-on-demand files yet): shown with a web PDF and an inquiry link.
      if(!p.book?.pdfUrl?.startsWith('https://')) fail(p,'book PDF missing');
      if(p.book.purchaseUrl||p.book.rpi||p.listing.price) fail(p,'inquiry books have no price, purchase link or print files yet');
    } else if(p.type==='book') {
      const rpi=p.book?.rpi;
      if(!p.book?.pdfUrl?.startsWith('https://')) fail(p,'book PDF missing');
      if(p.book.purchaseUrl) fail(p,'book purchases stay on this site');
      if(!rpi||!/^VA-[A-Z0-9-]+$/.test(rpi.sku||'')) fail(p,'book print SKU missing');
      if(!Number.isInteger(rpi.pageCount)||rpi.pageCount<20||rpi.pageCount>550||rpi.pageCount%2) fail(p,'book page count must be an even number in range');
      for(const key of ['coverUrl','gutsUrl']) if(!rpi[key]?.startsWith('https://img.tjm.art/print-books/')) fail(p,'book print file URL missing');
      if(p.listing?.status!=='available'||p.listing?.price?.amount!=='40.00'||p.listing?.price?.currency!=='USD') fail(p,'book price must be 40.00 USD');
    }
    if(p.checkout?.mode==='integrated') {
      const s=p.checkout.shipping;
      if(!price || !p.dimensions || !s || !['length','width','height','weight'].every(k=>Number.isFinite(s[k])&&s[k]>0) || !['flat','tube'].includes(s.packaging) || !['estimated','verified'].includes(s.verification)) fail(p,'explicit shipping profile and price required');
    }
  }
  for(const [key,entries] of Object.entries(groups)) {
    const seen=new Set();
    for(const entry of entries) {
      if(!ids.has(entry.product)||seen.has(entry.product)) throw Error(`Collection ${key}: unknown or duplicate ${entry.product}`);
      seen.add(entry.product);
    }
  }
  return true;
}
validateCatalog();
