import {readFileSync} from 'node:fs';
import { readdir, mkdir, copyFile, writeFile, readFile } from 'node:fs/promises';
import {readyPrints,printVersion} from '../catalog/prints.mjs';
import {publicCartItem} from '../cloudflare/cart-policy.mjs';
import { products, catalogVersion, statusLabel, urlFor } from '../catalog/catalog.mjs';
import { canonicalArtwork } from '../src/data/canonical-artworks.mjs';
import { publicImageSrc } from '../src/data/public-image.mjs';
const publicImage = image => image && publicImageSrc(image) === image.src ? image : image && {...image, src: publicImageSrc(image)};
// Book scans merged into a catalog painting 301 to it; public feeds list only the surviving page.
const listed=products.filter(p=>!Object.hasOwn(canonicalArtwork,p.id));

// Copy only public assets. Worker code, payment maintenance scripts, catalogs with
// shipping notes, old hosting bundles, dependencies and tests never enter dist.
const roots=['featured-carousel','about','book-viewer','exhibitions','gallery','gallery-images','murals','products'];
const types=/\.(?:html|css|js|json|jpg|jpeg|png|webp|gif|svg|ico|avif|woff2?|ttf|pdf|mp4|webm|mp3|wav|wasm)$/i;
const migrated=new Set(['index.html','gallery/index.html','exhibitions/index.html','exhibitions/paul-murphy/index.html','exhibitions/chase-toole/index.html','exhibitions/gavin-robertson/index.html',...products.map(p=>`products/${p.slug}/index.html`)]);
async function copy(path) {
  if(migrated.has(path)||path==='gallery/inventory.json')return;
  await mkdir(`dist/${path.slice(0,path.lastIndexOf('/'))}`,{recursive:true});
  await copyFile(path,`dist/${path}`);
}
async function walk(dir) {
  for(const entry of await readdir(dir,{withFileTypes:true})) {
    const path=`${dir}/${entry.name}`;
    if(entry.name.startsWith('.'))continue;
    if(entry.isDirectory())await walk(path);
    else if(types.test(path))await copy(path);
  }
}
for(const root of roots)await walk(root);
for(const entry of await readdir('.', {withFileTypes:true})) if(entry.isFile() && /\.(css|js|ico|svg|png|txt|xml)$/.test(entry.name) && !entry.name.endsWith('.config.js')) {await copyFile(entry.name,`dist/${entry.name}`);}
await mkdir('dist/payments',{recursive:true});
await mkdir('dist/catalog',{recursive:true});
await copyFile('catalog/availability.js','dist/catalog/availability.js');
await writeFile('dist/catalog/products.json',JSON.stringify({version:catalogVersion,printVersion,prints:Object.values(readyPrints).filter(p=>!p.testOnly).map(p=>publicCartItem({...p,quantity:1})),products:listed.map(p=>({id:p.id,slug:p.slug,title:p.title,type:p.type,listing:p.listing,image:publicImage(p.image),href:urlFor(p)}))}));
await writeFile('dist/catalog/version.json',JSON.stringify({version:catalogVersion,products:products.length}));
// Read-only compatibility export for existing links and integrations. Never edit it.
await writeFile('dist/gallery/inventory.json',JSON.stringify({paintings:listed.filter(p=>p.type==='painting').map(p=>({A:p.slug,B:p.title,C:p.listing.price?.amount||'0',D:p.listing.price?.currency||'USD',E:statusLabel(p),F:p.dimensions?.width||'',G:p.dimensions?.height||'',H:p.dimensions?.unit||'',I:p.medium||(p.id==='cormorant-presiding-over-sunset-on-puget-sound'?p.mediumDisplay:''),J:p.surface||'',K:p.year||'',L:p.framing||'',M:p.story.join('\n\n'),O:`https://tjm.art${urlFor(p)}`,P:publicImageSrc(p.image),image:publicImageSrc(p.image)}))}));
console.log(`Public assets copied; catalog ${catalogVersion}`);

// All public pages, including the remaining static pages, share cart navigation/assets.
await copyFile('payments/cart.js','dist/payments/cart.js');
await copyFile('payments/cart.css','dist/payments/cart.css');
await copyFile('payments/prints.js','dist/payments/prints.js');
await copyFile('payments/stickers.js','dist/payments/stickers.js');
await copyFile('payments/prints.css','dist/payments/prints.css');
await copyFile('payments/print-samples.js','dist/payments/print-samples.js');
function addMobileMenu(html) {
  const astro=readFileSync('src/components/SiteHeader.astro','utf8');
  const cart=astro.match(/<a href="\/cart\/" class="cart-nav cart-nav-mobile"[^]*?<\/a>/)[0];
  const tail=astro.match(/<button type="button" class="nav-toggle"[^]*?<\/noscript>/)[0];
  if(!/<nav class="main-nav"/.test(html)||!html.includes('<div class="header-actions">'))return html;
  // Older pages still carry the pre-#208 "TJM.art by Vermillion Aurora Productions" brand,
  // which wraps to three lines on phones; use the shared TJ Murphy brand block instead.
  const nav=astro.match(/<nav class="main-nav"[^]*?<\/nav>/)[0];
  const brand=astro.match(/<div class="brand-block">[^]*?<\/div>/)[0];
  return html
    .replace(/<div class="brand-block">[^]*?<\/div>/,brand)
    // Same nav links as SiteHeader.astro (Blog, 3D gallery, cart). The gallery href must stay a literal URL: this paste is not compiled (studio-tracker #218, #771).
    .replace(/<nav class="main-nav"[^>]*>[^]*?<\/nav>/,()=>nav)
    .replace(/(<div class="header-actions">)([^]*?)(<\/div>)/,(m,open,body,close)=>`${open}${cart}${body}${tail}${close}`);
}
async function addCartAssets(dir) {
  for(const entry of await readdir(dir,{withFileTypes:true})) {
    const path=`${dir}/${entry.name}`;
    if(entry.isDirectory())await addCartAssets(path);
    else if(entry.name.endsWith('.html')) {
      const html=await readFile(path,'utf8');
      if(!html.includes('class="site-header"'))continue;
      let next=html;
      if(!next.includes('src="/payments/cart.js"'))next=next.replace('</head>','<link rel="stylesheet" href="/payments/cart.css"><script src="/payments/cart.js" defer></script></head>');
      // Remaining static pages also get the shared mobile hide-on-scroll header script.
      if(!next.includes('src="/site-header.js"'))next=next.replace('</head>','<script src="/site-header.js" defer></script></head>');
      // Film links point at the dedicated /film/ page.
      next=next.replaceAll('href="/#film"','href="/film/"');
      // Remaining static pages also get the shared mobile hamburger menu markup.
      if(!next.includes('class="nav-toggle"'))next=addMobileMenu(next);
      if(next!==html)await writeFile(path,next);
    }
  }
}
await addCartAssets('dist');
