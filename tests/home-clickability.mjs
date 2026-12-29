// Homepage clickability check (studio-tracker #1049).
// PR #885 left .hero-room-link ("Take me to the 3D gallery") and .hero .hero-grid both at
// z-index 4, so the grid, later in the DOM, sat on top and swallowed clicks below 1440px (#889).
// Loads the built homepage (dist/) at phone, tablet and desktop widths and, for the 3D gallery
// link, the hero buttons and the visible header buttons and nav links, samples points across each
// element's box and checks that document.elementFromPoint returns the element or a descendant.
// The release gate runs this only when "Classify changed paths" sets clickability=true.
import {chromium, webkit, firefox} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve('dist'), origin = 'https://tjm.art';
assert(fs.existsSync(path.join(root, 'index.html')), 'Run npm run build first');

const widths = [
  {width: 390, height: 844, label: 'phone'},
  {width: 768, height: 1024, label: 'tablet'},
  {width: 1024, height: 900, label: 'tablet'},
  {width: 1280, height: 900, label: 'desktop'},
  {width: 1440, height: 900, label: 'desktop'},
];

// Candidate targets. Only the ones visible at a given width are checked.
const targets = [
  {selector: 'a.hero-room-link', name: '3D gallery link (a.hero-room-link)', required: true},
  {selector: '.hero .hero-actions a, .hero .hero-actions button', name: 'hero button'},
  {selector: '.site-header a.brand', name: 'header brand link'},
  {selector: '.site-header .main-nav a', name: 'header nav link'},
  {selector: '.site-header .header-actions a', name: 'header button'},
  {selector: '.site-header .nav-toggle', name: 'header menu button'},
];

const engines = {chromium, webkit, firefox};
const engineName = process.env.PW_ENGINE || 'chromium';
const engine = engines[engineName];
assert(engine, `Unknown PW_ENGINE: ${engineName}`);

const types = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.txt': 'text/plain', '.xml': 'application/xml'};

// Runs in the page. Returns one result per visible target element.
function probe(targets) {
  const describe = el => {
    if (!el) return 'nothing';
    const one = n => {
      const cls = typeof n.className === 'string' && n.className.trim() ? '.' + n.className.trim().split(/\s+/).join('.') : '';
      return n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + cls;
    };
    const parent = el.parentElement && el.parentElement !== document.body ? one(el.parentElement) + ' > ' : '';
    const text = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    return parent + one(el) + (text ? ' "' + text + '"' : '');
  };
  const visible = el => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false;
    }
    return true;
  };
  const results = [];
  for (const t of targets) {
    const els = [...document.querySelectorAll(t.selector)];
    let shown = 0;
    els.forEach((el, i) => {
      if (!visible(el)) return;
      shown++;
      el.scrollIntoView({block: 'center', inline: 'nearest', behavior: 'instant'});
      const r = el.getBoundingClientRect();
      // Center plus points a quarter of the way in from each corner and edge midpoint.
      const fx = [0.5, 0.25, 0.75, 0.25, 0.75, 0.5, 0.5, 0.15, 0.85];
      const fy = [0.5, 0.25, 0.25, 0.75, 0.75, 0.2, 0.8, 0.5, 0.5];
      const name = `${t.name} ${describe(el)}${els.length > 1 ? ` #${i + 1}` : ''}`;
      const misses = [];
      let checked = 0;
      for (let k = 0; k < fx.length; k++) {
        const x = r.left + r.width * fx[k], y = r.top + r.height * fy[k];
        if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
        checked++;
        const hit = document.elementFromPoint(x, y);
        if (hit && (hit === el || el.contains(hit))) continue;
        misses.push(`(${Math.round(x)}, ${Math.round(y)}) hit ${describe(hit)}`);
      }
      results.push({name, required: !!t.required, checked, misses, box: [r.left, r.top, r.width, r.height].map(Math.round)});
    });
    if (!shown) results.push({name: t.name, selector: t.selector, required: !!t.required, hidden: true});
  }
  return results;
}

const browser = await engine.launch({headless: true});
const failures = [];
const summary = [];
try {
  for (const vp of widths) {
    const page = await browser.newPage({viewport: {width: vp.width, height: vp.height}, reducedMotion: 'reduce'});
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (['tjm.art', 'vermillionaurora.com', 'www.vermillionaurora.com'].includes(url.hostname)) {
        let file = path.join(root, decodeURIComponent(url.pathname));
        if (file.endsWith(path.sep) || url.pathname.endsWith('/')) file = path.join(file, 'index.html');
        else if (!path.extname(file) && fs.existsSync(file + '/index.html')) file += '/index.html';
        if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({status: 404, body: 'not found'});
        return route.fulfill({status: 200, headers: {'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream'}, body: fs.readFileSync(file)});
      }
      // Off-site assets (hero clips, R2 images) are not needed for hit testing.
      return route.abort();
    });
    const response = await page.goto(origin + '/', {waitUntil: 'load'});
    assert.equal(response.status(), 200, `homepage HTTP ${response.status()} at ${vp.width}px`);
    await page.waitForTimeout(500);
    await page.evaluate(() => window.scrollTo(0, 0));
    const results = await page.evaluate(probe, targets);
    const where = `${vp.width}px (${vp.label})`;
    let checkedTargets = 0;
    for (const res of results) {
      if (res.hidden) {
        if (res.required) failures.push(`${where}: ${res.name} (${res.selector}) is missing or not visible`);
        continue;
      }
      checkedTargets++;
      if (!res.checked) failures.push(`${where}: ${res.name} is outside the viewport (box ${res.box.join(',')})`);
      else if (res.misses.length) failures.push(`${where}: ${res.name} is covered at ${res.misses.length} of ${res.checked} sampled points: ${res.misses.join('; ')}`);
    }
    if (!results.some(r => r.required && !r.hidden)) failures.push(`${where}: a.hero-room-link was not checked`);
    summary.push(`${where}: ${checkedTargets} visible target(s)`);
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(summary.join('\n'));
if (failures.length) {
  console.error(`FAIL homepage clickability (${engineName}):\n` + failures.join('\n'));
  process.exit(1);
}
console.log(`PASS homepage clickability (${engineName}): hero 3D gallery link, hero buttons and header controls receive clicks at ${widths.map(w => w.width).join(', ')}px`);
