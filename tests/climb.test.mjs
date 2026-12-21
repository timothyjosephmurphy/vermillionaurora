import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../worker/site.mjs';
import { CLIMB_SCHEMA } from '../worker/climb-schema.mjs';
import { openLocalClimbDb } from '../scripts/climb-sqlite.mjs';
import {
  ClimbError, QUOTAS, addDays, cleanPersonName, cleanPlaceName, clockLabel, createLog, createPlan, gradeRank,
  joinPlan, leavePlan, openClimbDb, pacificDay, readBoard, readPlan, removeLog, removePlan, shareSentence,
  summarize, takeLimit, weekStreak,
} from '../worker/climb-store.mjs';

const TRAVIS = 'a'.repeat(32);
const ALEX = 'b'.repeat(32);
const SAM = 'c'.repeat(32);

function memory() {
  const { sqlite, d1 } = openLocalClimbDb();
  const env = {
    CATALOG_DB: d1,
    PRIMARY_HOST: 'tjm.art',
    LEGACY_REDIRECT: 'true',
    ASSETS: { fetch: request => new Response('asset:' + new URL(request.url).pathname, { status: 200, headers: { 'content-type': 'text/plain' } }) },
  };
  return { sqlite, env, db: openClimbDb(env) };
}

function request(url, { method = 'GET', device = TRAVIS, json, headers = {}, secret } = {}) {
  const init = { method, headers: { origin: new URL(url).origin, 'sec-fetch-site': 'same-origin', 'x-climb-device': device, ...headers } };
  if (secret) init.headers['x-climb-admin'] = secret;
  if (json) {
    init.headers['content-type'] = 'application/json';
    init.body = JSON.stringify(json);
  }
  return new Request(url, init);
}

test('a missing optional binding does not block the catalog database', async () => {
  const { d1 } = openLocalClimbDb();
  const env = {
    get CLIMB_DB() { throw new Error('binding missing'); },
    CATALOG_DB: d1,
  };
  const db = openClimbDb(env);
  const today = '2026-12-16';
  const created = await createPlan(db, { name: 'Travis', device: TRAVIS, day: '2026-12-17', time: '18:00', place: 'Vertical World', kind: 'gym' }, today);
  assert.equal(created.plan.place, 'Vertical World');
});

test('schema is only climb tables and does not touch catalog or blog', () => {
  assert.match(CLIMB_SCHEMA, /climb_plans/);
  const flat = CLIMB_SCHEMA.split(';').map(sql => sql.trim().replace(/\s+/g, ' ')).filter(Boolean);
  assert.equal(flat.some(sql => sql.includes('\n')), false);
  assert.match(flat[0], /^CREATE TABLE IF NOT EXISTS climb_crews \( id TEXT PRIMARY KEY/);
  assert.doesNotMatch(CLIMB_SCHEMA, /\bdrop\b|blog_|product|catalog/i);
  const { sqlite, db } = memory();
  return db.exec(CLIMB_SCHEMA).then(async () => {
    const names = sqlite.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all().map(row => row.name);
    assert.ok(names.includes('climb_plans') && names.includes('climb_logs') && names.includes('climb_crews'));
    assert.ok(names.every(name => name.startsWith('climb_') || name === 'sqlite_sequence'));
  });
});

test('pacific day, clock, and share sentence', () => {
  assert.equal(pacificDay(new Date('2026-12-17T07:30:00Z')), '2026-12-16');
  assert.equal(pacificDay(new Date('2026-12-17T08:30:00Z')), '2026-12-17');
  assert.equal(clockLabel('18:00'), '6pm');
  assert.equal(clockLabel('18:30'), '6:30pm');
  assert.equal(clockLabel('00:00'), '12am');
  assert.equal(clockLabel('12:00'), '12pm');
  assert.equal(shareSentence('Travis', 'Vertical World', '2026-12-17', '18:00'), "Travis is climbing at Vertical World on Thursday 6pm, who's in?");
  assert.equal(weekStreak(['2026-12-14', '2026-12-07', '2026-11-30'], '2026-12-16'), 3);
  assert.equal(weekStreak(['2026-12-07'], '2026-12-16'), 1);
  assert.equal(weekStreak(['2026-11-30'], '2026-12-16'), 0);
  assert.equal(weekStreak(['2026-12-14'], '2026-12-16'), 1);
  assert.equal(gradeRank('boulder', 'V4'), 5);
  assert.ok(gradeRank('lead', '5.11a') > gradeRank('toprope', '5.10d'));
  assert.equal(gradeRank('boulder', '5.10a'), null);
  assert.equal(cleanPersonName("  O'Brien "), "O'Brien");
  assert.equal(cleanPersonName('<script>'), null);
  assert.equal(cleanPersonName('A'.repeat(41)), null);
  assert.equal(cleanPlaceName('Smith & Rock'), 'Smith & Rock');
  assert.equal(cleanPlaceName('A'), null);
});

test('a plan, a second tap, a log, and the board', async () => {
  const { db } = memory();
  const today = '2026-12-16';
  const thursday = '2026-12-17';
  const created = await createPlan(db, { name: 'Travis', device: TRAVIS, day: thursday, time: '18:00', place: 'Vertical World', kind: 'gym' }, today);
  assert.equal(created.joined, false);
  assert.equal(created.plan.shareText, "Travis is climbing at Vertical World on Thursday 6pm, who's in?");
  const again = await createPlan(db, { name: 'Alex', device: ALEX, day: thursday, time: '18:00', place: 'vertical   world', kind: 'gym' }, today);
  assert.equal(again.joined, true);
  assert.equal(again.plan.id, created.plan.id);
  assert.deepEqual(again.plan.people.map(person => person.name).sort(), ['Alex', 'Travis']);
  await joinPlan(db, created.plan.id, { name: 'Sam', device: SAM }, today);
  const board = await readBoard(db, TRAVIS, today);
  assert.equal(board.plans.length, 1);
  assert.equal(board.plans[0].you, true);
  assert.ok(board.plans[0].people.some(person => person.name === 'Sam'));
  assert.equal(board.places[0].name, 'Vertical World');
  await createLog(db, { name: 'Travis', device: TRAVIS, place: 'Vertical World', kind: 'gym', day: '2026-12-14', type: 'boulder', grade: 'V5', outcome: 'send' }, today);
  await createLog(db, { name: 'Travis', device: TRAVIS, place: 'Exit 38', kind: 'crag', day: '2026-12-07', type: 'lead', grade: '5.11a', outcome: 'send' }, today);
  await createLog(db, { name: 'Travis', device: TRAVIS, place: 'Exit 38', kind: 'crag', day: '2026-11-30', type: 'boulder', grade: 'V8', outcome: 'project' }, today);
  await createLog(db, { name: 'Alex', device: ALEX, place: 'Stone Gardens', kind: 'gym', day: '2026-12-10', type: 'boulder', grade: 'V6', outcome: 'send' }, today);
  await createLog(db, { name: 'Alex', device: ALEX, place: 'Stone Gardens', kind: 'gym', day: '2026-12-10', type: 'boulder', grade: 'V3', outcome: 'send' }, today);
  await createLog(db, { name: 'Alex', device: ALEX, place: 'Stone Gardens', kind: 'gym', day: '2026-12-11', type: 'boulder', grade: 'V2', outcome: 'send' }, today);
  const mine = await readBoard(db, TRAVIS, today);
  assert.equal(mine.you.streak, 3);
  assert.equal(mine.you.sessions, 2);
  assert.deepEqual(mine.you.hardest.map(send => send.label), ['V5 boulder', '5.11a lead']);
  assert.equal(mine.you.history[0].place, 'Vertical World');
  assert.equal(mine.leaderboard[0].name, 'Alex');
  assert.equal(mine.leaderboard[0].sends, 3);
  assert.equal(mine.leaderboard.find(row => row.you).name, 'Travis');
  assert.equal(summarize([{ climbed_on: '2026-12-01', outcome: 'project', climb_type: 'boulder', grade_rank: 9 }], '2026-12-16').hardest.length, 0);
  await leavePlan(db, created.plan.id, ALEX, today);
  const left = await readPlan(db, created.plan.id, ALEX, today);
  assert.equal(left.people.some(person => person.name === 'Alex'), false);
  await assert.rejects(() => removePlan(db, created.plan.id, ALEX, false), error => error instanceof ClimbError && error.status === 403);
  await removePlan(db, created.plan.id, TRAVIS, false);
  assert.equal(await readPlan(db, created.plan.id, TRAVIS, today), null);
});

test('the phone API, share tags, limits, and the rest of the site', async () => {
  const { env } = memory();
  const today = pacificDay();
  const day = addDays(today, 1);
  const missing = await worker.fetch(request('https://tjm.art/about/'), env);
  assert.equal(await missing.text(), 'asset:/about/');
  assert.equal(await (await worker.fetch(request('https://tjm.art/cart/'), env)).text(), 'asset:/cart/');
  assert.equal(await (await worker.fetch(request('https://tjm.art/climb/app.js'), env)).text(), 'asset:/climb/app.js');
  const moved = await worker.fetch(request('https://tjm.art/climb'), env);
  assert.equal(moved.status, 301);
  assert.equal(new URL(moved.headers.get('Location')).pathname, '/climb/');
  const home = await worker.fetch(request('https://tjm.art/climb/'), env);
  const homeHtml = await home.text();
  assert.equal(home.status, 200);
  assert.match(homeHtml, /property="og:title" content="Climbing crew"/);
  assert.match(homeHtml, /name="twitter:card" content="summary"/);
  assert.match(homeHtml, /noindex/);
  assert.match(home.headers.get('content-security-policy-report-only') || '', /default-src/);

  const created = await worker.fetch(request('https://tjm.art/climb/api/plans', {
    method: 'POST', json: { name: "O'Brien", day, time: '18:00', place: 'Smith & Rock', kind: 'crag', website: '' },
  }), env);
  assert.equal(created.status, 201);
  const plan = await created.json();
  assert.match(plan.share.text, /O'Brien is climbing at Smith & Rock on .+ 6pm, who's in\?/);
  assert.equal(plan.share.url, `https://tjm.art/climb/p/${plan.id}`);

  const page = await worker.fetch(request(plan.share.url), env);
  const html = await page.text();
  assert.equal(page.status, 200);
  assert.match(html, /property="og:title" content="O&#39;Brien is climbing at Smith &amp; Rock on [^"]+ 6pm, who&#39;s in\?"/);
  assert.match(html, /name="twitter:description"/);
  assert.match(html, /og:image" content="https:\/\/tjm.art\/brand\/tj-murphy-share.jpg"/);
  assert.match(html, new RegExp(`data-plan="${plan.id}"`));
  assert.doesNotMatch(html, /<script>/);

  const joined = await worker.fetch(request(`https://tjm.art/climb/api/plans/${plan.id}/in`, {
    method: 'POST', device: ALEX, json: { name: 'Alex', website: '' },
  }), env);
  assert.equal(joined.status, 200);
  assert.deepEqual((await joined.json()).people.map(person => person.name).sort(), ["Alex", "O'Brien"]);

  const trapped = await worker.fetch(request('https://tjm.art/climb/api/plans', {
    method: 'POST', json: { name: 'Bot', day, time: '19:00', place: 'Nowhere Gym', kind: 'gym', website: 'filled' },
  }), env);
  assert.equal(trapped.status, 400);
  const foreign = await worker.fetch(request('https://tjm.art/climb/api/plans', {
    method: 'POST', headers: { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
    json: { name: 'Bot', day, time: '19:00', place: 'Nowhere Gym', kind: 'gym' },
  }), env);
  assert.equal(foreign.status, 403);
  const gone = await worker.fetch(request('https://tjm.art/climb/p/zzzzzzzz'), env);
  assert.equal(gone.status, 404);

  const logged = await worker.fetch(request('https://tjm.art/climb/api/logs', {
    method: 'POST', json: { name: "O'Brien", day: today, place: 'Smith & Rock', kind: 'crag', type: 'boulder', grade: 'V4', outcome: 'send', website: '' },
  }), env);
  assert.equal(logged.status, 201);
  const board = await (await worker.fetch(request('https://tjm.art/climb/api/board'), env)).json();
  assert.equal(board.you.history[0].grade, 'V4');
  assert.equal(board.storage, undefined);
  assert.ok(board.grades.boulder.includes('V4'));
  assert.equal(board.crew.id, 'default');

  env.CLIMB_ADMIN_SECRET = 'correct horse';
  const wrong = await worker.fetch(request('https://tjm.art/climb/api/admin', { secret: 'nope' }), env);
  assert.equal(wrong.status, 401);
  assert.equal((await wrong.json()).plans, undefined);
  const tidy = await worker.fetch(request('https://tjm.art/climb/api/admin', { secret: 'correct horse' }), env);
  const listed = await tidy.json();
  assert.equal(listed.configured, true);
  assert.equal(listed.plans.length, 1);
  const denied = await worker.fetch(request(`https://tjm.art/climb/api/plans/${plan.id}`, { method: 'DELETE', device: SAM, secret: 'nope' }), env);
  assert.equal(denied.status, 403);
  const removed = await worker.fetch(request(`https://tjm.art/climb/api/logs/${(await logged.json()).id}`, { method: 'DELETE', device: SAM, secret: 'correct horse' }), env);
  assert.equal(removed.status, 200);

  const preview = await worker.fetch(request('https://branch.workers.dev/climb/api/plans', {
    method: 'POST', headers: { origin: 'https://branch.workers.dev' },
    json: { name: 'Travis', day, time: '10:00', place: 'Exit 38', kind: 'crag', website: '' },
  }), env);
  assert.equal((await preview.json()).share.url.startsWith('https://branch.workers.dev/climb/p/'), true);
});

test('per-phone and per-network limits', async () => {
  const { db, env } = memory();
  const today = '2026-12-16';
  for (let i = 0; i < QUOTAS.plansPerDay; i++) {
    await createPlan(db, { name: 'Travis', device: TRAVIS, day: addDays(today, i), time: '09:00', place: `Gym ${i}`, kind: 'gym' }, today);
  }
  await assert.rejects(
    () => createPlan(db, { name: 'Travis', device: TRAVIS, day: addDays(today, 20), time: '09:00', place: 'One more', kind: 'gym' }, today),
    error => error instanceof ClimbError && /enough new sessions/.test(error.message),
  );
  assert.equal(await takeLimit(db, 'unit', 2, 1000, 1_000), true);
  assert.equal(await takeLimit(db, 'unit', 2, 1000, 1_000), true);
  assert.equal(await takeLimit(db, 'unit', 2, 1000, 1_000), false);
  assert.equal(await takeLimit(db, 'unit', 2, 1000, 2_000), true);

  for (let i = 0; i < QUOTAS.writesPerHour; i++) {
    const response = await worker.fetch(request('https://tjm.art/climb/api/plans', { method: 'POST', json: {} }), env);
    assert.equal(response.status, 400, String(i));
  }
  const limited = await worker.fetch(request('https://tjm.art/climb/api/plans', { method: 'POST', json: {} }), env);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '3600');
});

test('the footer link is quiet and the script does not inject HTML', () => {
  const footer = fs.readFileSync('src/components/SiteFooter.astro', 'utf8');
  const header = fs.readFileSync('src/components/SiteHeader.astro', 'utf8');
  assert.match(footer, /class="footer-climb" href="\/climb\/" rel="nofollow"/);
  assert.match(footer, /\.footer-links a\.footer-climb \{[^}]*color: var\(--muted\)/);
  assert.doesNotMatch(footer, /\.footer-links a\.footer-climb \{[^}]*opacity:\s*0\.55/);
  const links = footer.match(/<div class="footer-links">([\s\S]*?)<\/div>/)[1];
  const anchors = [...links.matchAll(/<a\b([^>]*)>/g)];
  assert.match(anchors.at(-1)[1], /href="\/health\/"/);
  assert.doesNotMatch(header, /\/climb\//);
  assert.doesNotMatch(fs.readFileSync('robots.txt', 'utf8'), /climb/i);
  const app = fs.readFileSync('static/climb/app.js', 'utf8');
  assert.match(app, /I'm in/);
  assert.match(app, /facebook\.com\/sharer/);
  assert.match(app, /wa\.me/);
  assert.match(app, /twitter\.com\/intent/);
  assert.doesNotMatch(app, /innerHTML|insertAdjacentHTML|document\.write/);
});

test('removeLog refuses someone else and past plans stay off the upcoming list', async () => {
  const { db } = memory();
  const today = '2026-12-16';
  await createPlan(db, { name: 'Travis', device: TRAVIS, day: '2026-12-15', time: '18:00', place: 'Vertical World', kind: 'gym' }, '2026-12-15');
  const board = await readBoard(db, TRAVIS, today);
  assert.equal(board.plans.length, 0);
  const id = await createLog(db, { name: 'Alex', device: ALEX, place: 'Vertical World', kind: 'gym', day: today, type: 'toprope', grade: '5.10a', outcome: 'send' }, today);
  await assert.rejects(() => removeLog(db, id, TRAVIS, false), error => error.status === 403);
  await removeLog(db, id, TRAVIS, true);
  const after = await readBoard(db, ALEX, today);
  assert.equal(after.you.history.length, 0);
});
