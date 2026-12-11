import {chromium} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import prints,{printVersion} from '../cloudflare/print-catalog.mjs';
import {publicCartItem} from '../cloudflare/cart-policy.mjs';
// Edition JPEGs are rebuilt from private print masters. A checkout without those bytes
// still has to exercise layout, so a missing sheet is a large stand-in, not a 404.
const standIn=await sharp({create:{width:1600,height:2200,channels:3,background:'#ffffff'}}).jpeg({quality:70}).toBuffer();
const origin='https://vermillionaurora.com',root=path.resolve('dist'),id='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',key='b'.repeat(64),products=Object.values(prints).map(p=>({...publicCartItem({...p,quantity:1}),methods:['paypal','square'],status:'available'}));
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
try {
  const page=await browser.newPage(),errors=[],calls=[];let quote;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='web.squarecdn.com')return route.fulfill({contentType:'application/javascript',body:"window.Square={payments:()=>({card:async()=>({attach:async()=>{},tokenize:async()=>({status:'OK',token:'cnon:test'})})})};"});
    if(u.hostname==='applepay.cdn-apple.com')return route.fulfill({contentType:'application/javascript',body:''});
    if(u.pathname.startsWith('/checkout/cart/')) {
      const action=u.pathname.split('/').at(-1),body=route.request().postDataJSON();calls.push({action,body});
      if(action==='catalog')return route.fulfill({headers:{'Access-Control-Allow-Origin':origin},json:{enabled:true,version:'sample-test-'+printVersion,products,square:{applicationId:'sq0idp-test',locationId:'LOCATION',mode:'live'}}});
      if(action==='quote'){quote={items:body.items.map(i=>({...products.find(p=>p.id===i.id),quantity:i.quantity})),base:'50.00',shipping:'8.95',tax:'5.00',total:'63.95'};}
      if(action==='start'){assert.equal(body.method,'square');assert.equal(body.sourceId,'cnon:test');}
      const json=action==='quote'?{orderId:id,key,status:'quoted',methods:['paypal','square'],quote}:{orderId:id,status:'paid',method:'square',quote,printStatus:'in-production'};
      return route.fulfill({headers:{'Access-Control-Allow-Origin':origin},json});
    }
    if(u.hostname!==new URL(origin).hostname)return route.fulfill({json:{products:[],availability:{}}});
    const file=path.join(root,u.pathname,u.pathname.endsWith('/')?'index.html':'');
    if(!fs.existsSync(file))return /\.jpe?g$/i.test(u.pathname)?route.fulfill({body:standIn,contentType:'image/jpeg'}):route.fulfill({status:404});
    return route.fulfill({body:fs.readFileSync(file),contentType:({'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.jpg':'image/jpeg'})[path.extname(file)]||'application/octet-stream'});
  });
  for(const width of [1280,390]){
    await page.setViewportSize({width,height:900});await page.goto(origin+'/print-test/');await page.waitForFunction(()=>!document.querySelector('[data-print-samples] button').disabled);
    await page.waitForFunction(()=>[...document.querySelectorAll('[data-print-samples] img')].every(i=>i.complete&&i.naturalWidth>1000&&i.naturalHeight>1000));
    assert.equal(await page.locator('select').count(),2);assert.equal(await page.locator('select option').count(),8);
    assert.match(await page.locator('.sample-note').textContent(),/real purchase/);assert.equal(await page.locator('[data-print-samples] img').count(),2);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:`/tmp/live-print-samples-${width}.png`,fullPage:true});
  }
  await page.locator('[data-print-samples] button').click();await page.waitForURL(origin+'/cart/');await page.locator('[data-cart-form]').waitFor({state:'visible'});
  assert.equal(await page.locator('.cart-line').count(),2);assert.equal(await page.locator('.cart-line input').count(),2);assert.equal(await page.locator('.cart-line').filter({hasText:'Low-resolution sample'}).count(),0);
  for(const [name,value] of Object.entries({email:'buyer@example.test',name:'Test Buyer',street1:'600 4th Ave',city:'Seattle',state:'WA',zip:'98104'}))await page.locator(`[name="${name}"]`).fill(value);
  await page.locator('[data-cart-quote]').click();await page.getByRole('button',{name:'Shipping & tax calculated'}).waitFor();await page.locator('[data-cart-payments]').waitFor({state:'visible'});assert.match(await page.locator('[data-cart-total]').textContent(),/63.95/);
  assert(calls.find(c=>c.action==='quote').body.items.every(i=>i.quantity===1&&i.id.endsWith('-small')));
  await page.getByRole('button',{name:'Pay with credit card'}).click();await page.waitForFunction(()=>document.querySelector('[data-order-tracking]').textContent.includes('In production'));
  assert(calls.some(c=>c.action==='start'&&c.body.orderId===id&&c.body.method==='square'));
  await page.goto(origin+'/paintings/painting-portrait-in-green/');assert.equal(await page.locator('[data-print-options]').count(),1);assert.equal(await page.locator('.print-test-note').count(),0);
  assert.deepEqual(errors,[]);console.log('PASS: edition disclosures, sizes, desktop/mobile layout, normal cart, credit-card checkout and print confirmation; all provider calls mocked.');
}finally{await browser.close();}
