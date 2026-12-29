import {chromium, webkit, devices} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname, join} from 'node:path';

const root = new URL('../dist', import.meta.url).pathname;
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.woff2':'font/woff2','.webm':'video/webm','.mp4':'video/mp4'};
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    let path = decodeURIComponent(url.pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = join(root, path);
    if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
    const body = await readFile(file);
    res.writeHead(200, {'content-type': mime[extname(file)] || 'application/octet-stream'});
    res.end(body);
  } catch { res.writeHead(404); res.end('missing'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;


// Homepage hero: cycling animated painting videos, a small card cycling Strawberry Point paintings,
// and the 3D gallery corner link. The painting wall peek is gone, so the page lands on the hero.
const browser = await chromium.launch();
try {
  for (const [name, opts] of [['desktop', {viewport: {width: 1440, height: 900}}], ['mobile', {...devices['iPhone 13']}]]) {
    const ctx = await browser.newContext(opts), page = await ctx.newPage();
    await page.goto(origin + '/', {waitUntil: 'load'});
    const s = await page.evaluate(() => {
      const hero = document.querySelector('.hero');
      const poster = document.querySelector('.hero-poster');
      const videos = [...document.querySelectorAll('.hero-slideshow .hero-video')];
      const clips = JSON.parse(document.querySelector('.hero-slideshow').dataset.heroClips || '[]');
      const box = hero.getBoundingClientRect();
      const media = poster.getBoundingClientRect();
      return {y: scrollY, wall: document.getElementById('painting-wall-peek'), heroTop: box.top, card: document.querySelectorAll('.hero .featured-art').length, sp: [...document.querySelectorAll('.sp-hero-source .product-card')].map(c=>c.dataset.spId),
        overlap: (()=>{const c=document.querySelector('.hero .featured-art').getBoundingClientRect();return [...document.querySelectorAll('.hero-copy h1,.hero-copy .button,.hero-room-link')].some(e=>{const r=e.getBoundingClientRect();return r.left<c.right&&r.right>c.left&&r.top<c.bottom&&r.bottom>c.top;});})(),
        cardHref: document.querySelector('.featured-art .featured-media')?.getAttribute('href'),
        mediaHrefs: [...document.querySelectorAll('.featured-art .featured-media')].map(a => a.getAttribute('href')),
        sized: [...document.querySelectorAll('.featured-art img.featured-painting')].map(img => [img.getAttribute('width'), img.getAttribute('height')]),
        clips: clips.length, clipIds: clips.map(c => c.id), poster: poster?.getAttribute('src'), posterPriority: poster?.getAttribute('fetchpriority'),
        videos: videos.length, muted: videos.every(v => v.muted && v.hasAttribute('muted') && v.hasAttribute('playsinline')),
        sources: videos[0] ? [...videos[0].querySelectorAll('source')].map(s => s.getAttribute('src')) : [],
        room: document.querySelector('.hero-room-link')?.getAttribute('href'), transition: getComputedStyle(videos[0]).transitionProperty,
        cover: getComputedStyle(poster).objectFit, bleed: Math.abs(media.left - box.left) <= 1 && Math.abs(media.right - box.right) <= 1 && Math.abs(media.width - box.width) <= 1};
    });
    assert.equal(s.card, 1, `${name}: hero carousel card`);
    assert.equal(s.sp.length, 15, `${name}: all Strawberry Point paintings`);
    assert(s.sp.every(id => id.startsWith('strawberry-point-')), `${name}: only Strawberry Point paintings`);
    assert(/^\/paintings\/strawberry-point-\d+\/$/.test(new URL(s.cardHref, origin).pathname), `${name}: card links to its painting`);
    assert.equal(s.mediaHrefs.length, 2, `${name}: both featured slides are links`);
    assert(s.mediaHrefs.every(href => /^\/paintings\/strawberry-point-\d+\/$/.test(new URL(href, origin).pathname)), `${name}: every featured slide has a painting href`);
    assert(s.sized.every(([w, h]) => Number(w) > 0 && Number(h) > 0), `${name}: featured paintings declare width and height`);
    assert(!s.overlap, `${name}: card clear of headline/CTA`);
    assert.equal(s.wall, null, `${name}: painting wall peek is gone`);
    assert.equal(s.y, 0, `${name}: lands at the top of the homepage`);
    assert(s.heroTop >= 0 && s.heroTop < 140, `${name}: hero right under the header (${s.heroTop})`);
    assert.equal(s.clips, 9, `${name}: nine animated painting clips`);
    assert.equal(s.clipIds[0], '01-sunrise-el-zonte', `${name}: sunrise poster leads the cycle`);
    const hope = JSON.parse(await page.locator('.hero-slideshow').getAttribute('data-hero-clips'))[6];
    assert.deepEqual(hope, {id:'07-hope-vermillion-aurora', webm:'https://img.tjm.art/hero/v2/07-hope-vermillion-aurora.webm', mp4:'https://img.tjm.art/hero/v2/07-hope-vermillion-aurora.mp4', poster:'https://img.tjm.art/hero/v2/07-hope-vermillion-aurora-poster.webp'}, `${name}: trimmed Hope clip uses hero/v2`);
    const strawberry = JSON.parse(await page.locator('.hero-slideshow').getAttribute('data-hero-clips'))[7];
    assert.deepEqual(strawberry, {id:'08-strawberry-point-1', webm:'https://img.tjm.art/hero/v3/08-strawberry-point-1.webm?v=3', mp4:'https://img.tjm.art/hero/v3/08-strawberry-point-1.mp4?v=3', poster:'https://img.tjm.art/hero/v3/08-strawberry-point-1-poster.webp?v=3'}, `${name}: reanimated Strawberry Point clip uses hero/v3`);
    const closeToTheEdge = JSON.parse(await page.locator('.hero-slideshow').getAttribute('data-hero-clips'))[8];
    assert.deepEqual(closeToTheEdge, {id:'09-close-to-the-edge', webm:'https://img.tjm.art/hero/v1/09-close-to-the-edge.webm', mp4:'https://img.tjm.art/hero/v1/09-close-to-the-edge.mp4', poster:'https://img.tjm.art/hero/v1/09-close-to-the-edge-poster.webp'}, `${name}: Close to the Edge is clip 09 on hero/v1`);
    assert.match(s.poster, /\/hero\/v1\/01-sunrise-el-zonte-poster\.webp$/, `${name}: LCP poster`);
    assert.equal(s.posterPriority, 'high', `${name}: poster fetchpriority`);
    assert.equal(s.videos, 2, `${name}: two video layers`);
    assert(s.muted, `${name}: videos are muted and playsinline`);
    assert(s.sources.some(src => src.endsWith('.webm')) && s.sources.some(src => src.endsWith('.mp4')), `${name}: webm and mp4 sources`);
    assert.equal(s.cover, 'cover', `${name}: full-bleed object-fit cover`);
    assert(s.bleed, `${name}: hero media is edge to edge`);
    assert.equal(s.room, 'https://tjm.art/play/');
    assert.equal(s.transition, 'opacity', `${name}: crossfade is opacity only`);
    const deep = await ctx.newPage(); await deep.goto(origin + '/#gallery', {waitUntil: 'load'});
    // CI runners are slow; give late image layout a few seconds to settle before judging the landing spot.
    const landed = await deep.waitForFunction(() => Math.abs(document.getElementById('gallery').getBoundingClientRect().top) < 200, null, {timeout: 5000}).then(() => true, () => false);
    assert(landed, `${name}: #gallery deep link`);
    await ctx.close();
  }
  const ctx = await browser.newContext({viewport: {width: 1280, height: 800}, reducedMotion: 'reduce'}), page = await ctx.newPage();
  await page.clock?.install?.();
  await page.goto(origin + '/', {waitUntil: 'load'});
  await page.waitForTimeout(500);
  const reduced = await page.evaluate(() => {
    const videos = [...document.querySelectorAll('.hero-video')];
    return {poster: document.querySelector('.hero-poster')?.getAttribute('src'), display: videos.map(v => getComputedStyle(v).display), paused: videos.every(v => v.paused), playing: document.querySelector('.hero-slideshow')?.classList.contains('is-playing')};
  });
  assert.match(reduced.poster, /01-sunrise-el-zonte-poster\.webp$/, 'reduced motion: poster stays');
  assert(reduced.display.every(value => value === 'none'), 'reduced motion: videos stay hidden');
  assert(reduced.paused, 'reduced motion: videos do not play');
  assert.equal(reduced.playing, false, 'reduced motion: poster is not replaced by playback');
  await ctx.close();
  const cycle = await browser.newContext({viewport: {width: 1280, height: 800}}), cyclePage = await cycle.newPage();
  await cyclePage.addInitScript(() => {
    window.__heroFaults = [];
    const watch = () => {
      document.querySelectorAll('.hero-video').forEach((video, layer) => {
        ['ended', 'emptied', 'loadstart', 'seeking'].forEach(type => {
          video.addEventListener(type, () => {
            const opacity = Number(getComputedStyle(video).opacity);
            if (opacity > 0.05) window.__heroFaults.push({type, layer, opacity, clip: video.dataset.clip, currentTime: video.currentTime});
          });
        });
      });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
    else watch();
  });
  await cyclePage.goto(origin + '/', {waitUntil: 'load'});
  await cyclePage.waitForFunction(() => document.querySelector('.hero-slideshow')?.classList.contains('is-playing'), null, {timeout: 15000}).catch(() => {});
  const seen = new Set();
  const started = Date.now();
  while (Date.now() - started < 22000 && seen.size < 3) {
    const clip = await cyclePage.evaluate(() => [...document.querySelectorAll('.hero-video')].find(v => v.classList.contains('is-active'))?.dataset.clip || '');
    if (clip) seen.add(clip);
    await cyclePage.waitForTimeout(200);
  }
  const faults = await cyclePage.evaluate(() => window.__heroFaults || []);
  assert(seen.size >= 2, `hero cycled through multiple clips (${[...seen].join(', ')})`);
  assert.deepEqual(faults, [], `hero layers stayed stable while visible: ${JSON.stringify(faults)}`);
  await cycle.close();
  console.log('home hero ok');
} finally { await browser.close(); server.close(); }
