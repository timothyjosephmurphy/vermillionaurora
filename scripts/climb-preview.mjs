// Phone preview for /climb without the full site build.
//   node scripts/climb-preview.mjs
//   node scripts/climb-preview.mjs --seed
//   node scripts/climb-preview.mjs --persist
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { climbResponse, isClimbPath } from '../worker/climb.mjs';
import { addDays, createLog, createPlan, joinPlan, openClimbDb, pacificDay, weekMonday } from '../worker/climb-store.mjs';
import { openLocalClimbDb } from './climb-sqlite.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

export const SAMPLE = {
  travis: 'a'.repeat(32),
  alex: 'b'.repeat(32),
  sam: 'c'.repeat(32),
  jordan: 'd'.repeat(32),
};

function fileFor(pathname) {
  const fixed = {
    '/styles.css': 'styles.css',
    '/site-header.css': 'site-header.css',
    '/site-header.js': 'site-header.js',
    '/climb/app.js': 'static/climb/app.js',
    '/climb/climb.css': 'static/climb/climb.css',
    '/favicon.ico': 'static/favicon.ico',
  };
  let rel = fixed[pathname];
  if (!rel && pathname.startsWith('/fonts/')) rel = path.join('static/fonts', pathname.slice('/fonts/'.length));
  if (!rel && pathname.startsWith('/brand/')) rel = path.join('static/brand', pathname.slice('/brand/'.length));
  if (!rel) return null;
  const full = path.resolve(root, rel);
  if (!full.startsWith(root) || !fs.existsSync(full) || !fs.statSync(full).isFile()) return null;
  return full;
}

function onWeekday(today, target) {
  const [year, month, day] = today.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  return addDays(today, (target - date.getUTCDay() + 7) % 7);
}

export async function seedCrew(db) {
  const today = pacificDay();
  const thursday = onWeekday(today, 4);
  const saturday = onWeekday(today, 6);
  const thursdayPlan = await createPlan(db, { name: 'Travis', device: SAMPLE.travis, day: thursday, time: '18:00', place: 'Vertical World', kind: 'gym' }, today);
  await joinPlan(db, thursdayPlan.plan.id, { name: 'Alex', device: SAMPLE.alex }, today);
  await joinPlan(db, thursdayPlan.plan.id, { name: 'Sam', device: SAMPLE.sam }, today);
  const saturdayPlan = await createPlan(db, { name: 'Travis', device: SAMPLE.travis, day: saturday, time: '10:00', place: 'Exit 38', kind: 'crag' }, today);
  await joinPlan(db, saturdayPlan.plan.id, { name: 'Jordan', device: SAMPLE.jordan }, today);
  const monday = weekMonday(today);
  for (let week = 0; week < 4; week++) {
    const day = addDays(monday, -7 * week);
    if (day > today) continue;
    const lead = week === 1;
    await createLog(db, {
      name: 'Travis', device: SAMPLE.travis, place: lead ? 'Exit 38' : 'Vertical World', kind: lead ? 'crag' : 'gym',
      day, type: lead ? 'lead' : 'boulder', grade: lead ? '5.11a' : 'V5', outcome: week === 3 ? 'project' : 'send',
    }, today);
  }
  const recent = [0, -2, -5].map(offset => addDays(today, offset)).filter(day => day.startsWith(today.slice(0, 7)));
  for (const [index, day] of recent.entries()) {
    await createLog(db, { name: 'Alex', device: SAMPLE.alex, place: 'Stone Gardens', kind: 'gym', day, type: 'boulder', grade: index === 0 ? 'V6' : 'V4', outcome: 'send' }, today);
  }
  if (recent[0]) await createLog(db, { name: 'Sam', device: SAMPLE.sam, place: 'Vertical World', kind: 'gym', day: recent[0], type: 'toprope', grade: '5.10b', outcome: 'project' }, today);
  return { planId: thursdayPlan.plan.id, today, thursday, saturday };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export async function startClimbPreview({ port = 8788, seed = false, persist = false } = {}) {
  const file = persist ? '/tmp/tjm-climb.sqlite' : ':memory:';
  const { d1 } = openLocalClimbDb(file);
  const env = { CATALOG_DB: d1, CLIMB_ADMIN_SECRET: 'preview-only', PRIMARY_HOST: 'tjm.art', LEGACY_REDIRECT: 'false' };
  const db = openClimbDb(env);
  const sample = seed ? await seedCrew(db) : null;
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      const filePath = fileFor(url.pathname);
      if (filePath) {
        const type = TYPES[path.extname(filePath)] || 'application/octet-stream';
        res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
        fs.createReadStream(filePath).pipe(res);
        return;
      }
      if (!isClimbPath(url.pathname)) {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (value == null || key === 'transfer-encoding') continue;
        headers.set(key, Array.isArray(value) ? value.join(', ') : value);
      }
      const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await readBody(req);
      const response = await climbResponse(new Request(`http://${headers.get('host') || '127.0.0.1'}${req.url}`, { method: req.method, headers, body }), env);
      const bytes = Buffer.from(await response.arrayBuffer());
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(req.method === 'HEAD' ? undefined : bytes);
    } catch (error) {
      res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Preview failed');
      console.error(error);
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return {
    url: `http://127.0.0.1:${port}`,
    sample,
    close: () => new Promise(resolve => server.close(resolve)),
  };
}

const invoked = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invoked) {
  const preview = await startClimbPreview({
    port: Number(process.env.PORT || 8788),
    seed: process.argv.includes('--seed'),
    persist: process.argv.includes('--persist'),
  });
  console.log(preview.url + '/climb/');
  if (preview.sample) console.log('sample plan', preview.url + '/climb/p/' + preview.sample.planId);
}
