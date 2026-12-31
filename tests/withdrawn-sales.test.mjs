import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {load} from 'cheerio';
import catalog from '../cloudflare/checkout-catalog.mjs';
import {prints,installPrintCatalog,printCatalogInstalledVersion} from '../cloudflare/print-catalog-store.mjs';
import '../cloudflare/print-catalog.mjs';
import {overlay} from '../cloudflare/catalog-overlay.mjs';
import {readyPrints} from '../catalog/prints.mjs';

const id='archived-painting-354', printId='print-archived-painting-354-small';

test('Painting #354 offers neither the original nor prints',()=>{
  assert.equal(catalog[id],undefined);
  assert.equal(Object.values(readyPrints).filter(p=>p.productId===id).length,0);
  const $=load(fs.readFileSync('dist/paintings/painting-354/index.html','utf8'));
  assert.equal($('.product-availability').text(),'Not for sale');
  assert.equal($('[data-print-open], #print-purchase-dialog, [data-original-purchase]').length,0);
  assert.match($('meta[name="description"]').attr('content'),/Not for sale/);
  assert.doesNotMatch($('meta[name="description"]').attr('content'),/prints from|\$/i);
  for(const node of $('script[type="application/ld+json"]').toArray())assert.doesNotMatch($(node).text(),/"offers"/);
  assert.equal(fs.existsSync('dist/print-preview/archived-painting-354/index.html'),false);
});

test('older catalog data cannot restore Painting #354 to checkout',()=>{
  const before={...prints},version=printCatalogInstalledVersion();
  try{
    installPrintCatalog({...before,[printId]:{id:printId,productId:id,amount:'65.00'}},version);
    assert.equal(prints[printId],undefined);
    assert.deepEqual(Object.keys(prints),Object.keys(before));
    overlay({rev:'withdrawn-test',paintings:new Map([[id,{source:'admin',price_amount:'500',title:'Painting #354'}]]),status:new Map([[id,{status:'available'}]]),editions:new Map([[printId,{enabled:1,amount:'65.00',title:'Print'}]])});
    assert.equal(catalog[id],undefined);
    assert.equal(prints[printId],undefined);
    assert(Object.keys(prints).length>0,'Other prints remain available');
  }finally{
    installPrintCatalog(before,version);
  }
});
