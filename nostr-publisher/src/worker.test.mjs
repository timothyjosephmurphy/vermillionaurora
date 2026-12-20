import test from 'node:test';
import assert from 'node:assert/strict';
import { SimplePool } from 'nostr-tools/pool';
import { verifyEvent } from 'nostr-tools/pure';
import worker, { NostrSchedule } from './worker.mjs';
import { posts as allPosts, testPost } from './posts.mjs';

const posts = allPosts.filter(post => !post.backfill);
// These tests cover the campaign; the backfill entries are treated as already delivered.
const markBackfillSent = async (storage) => { for (const post of allPosts.filter(p => p.backfill)) await storage.put('nostr:sent:' + post.id, { eventId: 'cd'.repeat(32), acceptedAt: Date.parse('2026-12-15T22:00:00Z') }); };

// Exercise delivery decisions with deterministic transport and a storage double.
// Production storage and relay acceptance are verified by the live test receipt.
function storageDouble() {
  const data = new Map();
  let lock = Promise.resolve();
  const storage = {
    async get(key) { return structuredClone(data.get(key)); },
    async put(key, value) { data.set(key, structuredClone(value)); },
    async delete(key) { data.delete(key); },
    async list({ prefix }) { return new Map([...data].filter(([key]) => key.startsWith(prefix))); },
    transaction(callback) {
      const result = lock.then(() => callback(storage));
      lock = result.catch(() => {});
      return result;
    }
  };
  return storage;
}
const env = { NOSTR_PUBLISH_ENABLED: 'true', NOSTR_NSEC: '01'.repeat(32), NOSTR_RELAYS: 'wss://relay.example' };
const run = (instance, nowMs) => instance.fetch(new Request('https://internal/run', {
  method: 'POST', body: JSON.stringify({ nowMs })
}));

test('failed attempt retries the same signed event, then subsequent runs stay idle', async () => {
  const original = SimplePool.prototype.publish;
  const events = [];
  SimplePool.prototype.publish = function (relays, event) {
    events.push(structuredClone(event));
    return relays.map(() => events.length === 1 ? Promise.reject(new Error('simulated timeout')) : Promise.resolve('accepted'));
  };
  try {
    const state = { storage: storageDouble() };
    await markBackfillSent(state.storage);
    const now = Date.parse('2026-10-03T20:00:00Z');
    const first = new NostrSchedule(state, env);
    assert.equal((await (await run(first, now)).json()).sent, 0);
    const restarted = new NostrSchedule(state, env);
    assert.equal((await (await run(restarted, now + 300000)).json()).sent, 1);
    assert.deepEqual(events[0], events[1]);
    assert.equal(verifyEvent(events[1]), true);
    assert.match(events[1].content, /Warszawska Syrenka/);
    assert.equal((await (await run(restarted, now + 600000)).json()).status, 'idle');
    assert.equal(events.length, 2);
    const status = await (await restarted.fetch(new Request('https://internal/status'))).json();
    assert.equal(status.scheduledPosts, allPosts.length);
    assert.equal(status.test.status, 'published');
    assert.equal(status.test.eventId, events[1].id);
    assert.ok(status.test.noteUrl.startsWith('https://njump.me/note1'));
  } finally { SimplePool.prototype.publish = original; }
});

test('overlapping scheduler calls send one test only', async () => {
  const original = SimplePool.prototype.publish;
  let sent = 0;
  SimplePool.prototype.publish = function (relays) { sent++; return relays.map(() => Promise.resolve('accepted')); };
  try {
    const state = { storage: storageDouble() };
    await markBackfillSent(state.storage);
    const instance = new NostrSchedule(state, env);
    const now = Date.parse('2026-10-03T20:00:00Z');
    await Promise.all([run(instance, now), run(instance, now)]);
    assert.equal(sent, 1);
    assert.ok(await state.storage.get('nostr:sent:' + testPost.id));
  } finally { SimplePool.prototype.publish = original; }
});

test('public blog feed shows only entries with a Nostr delivery receipt', async () => {
  const state = { storage: storageDouble() };
    await markBackfillSent(state.storage);
  const instance = new NostrSchedule(state, env);
  const acceptedAt = Date.parse('2026-10-06T17:00:02Z');
  await state.storage.put(`nostr:sent:${posts[0].id}`, { eventId: 'ab'.repeat(32), acceptedAt, relay: 'wss://relay.example' });
  const response = await instance.fetch(new Request('https://internal/blog'));
  assert.equal(response.headers.get('access-control-allow-origin'), 'https://tjm.art');
  const result = await response.json();
  assert.deepEqual(result.posts.map(post => post.id).filter(id => !id.startsWith('backfill-')), [posts[0].id]);
  assert.equal(result.posts.find(post => post.id === posts[0].id).publishedAt, new Date(acceptedAt).toISOString());
  assert.ok(result.posts[0].noteUrl.startsWith('https://njump.me/note1'));
});

test('pause and missing key prevent delivery; public requests cannot trigger sending', async () => {
  const state = { storage: storageDouble() };
    await markBackfillSent(state.storage);
  assert.equal((await (await run(new NostrSchedule(state, { ...env, NOSTR_PUBLISH_ENABLED: 'false' }), Date.now())).json()).status, 'paused');
  assert.equal((await run(new NostrSchedule(state, { ...env, NOSTR_NSEC: '' }), Date.now())).status, 503);
  const response = await worker.fetch(new Request('https://public/run', { method: 'POST' }), {});
  assert.equal(response.status, 404);
  assert.equal((await state.storage.list({ prefix: 'nostr:sent:' })).size, allPosts.length - posts.length);
});

test('public blog feed answers CORS for tjm.art and the legacy domain only', async () => {
  const state = { storage: storageDouble() };
    await markBackfillSent(state.storage);
  const instance = new NostrSchedule(state, env);
  const binding = { idFromName: () => 'id', get: () => ({ fetch: (url) => instance.fetch(new Request(url)) }) };
  const origin = async (value) => (await worker.fetch(new Request('https://public/blog', { headers: value ? { Origin: value } : {} }), { NOSTR_SCHEDULE: binding })).headers;
  assert.equal((await origin('https://tjm.art')).get('access-control-allow-origin'), 'https://tjm.art');
  assert.equal((await origin('https://vermillionaurora.com')).get('access-control-allow-origin'), 'https://vermillionaurora.com');
  assert.equal((await origin('https://evil.example')).get('access-control-allow-origin'), 'https://tjm.art');
  assert.equal((await origin('https://tjm.art')).get('vary'), 'Origin');
});

test('deploying with existing receipts stays idle on Oct 8 and sends El Zonte once on Oct 11 at 10 AM PT', async () => {
  const original = SimplePool.prototype.publish;
  const events = [];
  SimplePool.prototype.publish = function (relays, event) { events.push(event); return relays.map(() => Promise.resolve('accepted')); };
  try {
    const state = { storage: storageDouble() };
    await markBackfillSent(state.storage);
    await state.storage.put('nostr:activatedAt', Date.parse('2026-10-03T20:00:00Z'));
    for (const id of [testPost.id, posts[0].id, posts[1].id])
      await state.storage.put(`nostr:sent:${id}`, { eventId: 'ab'.repeat(32), acceptedAt: Date.parse('2026-10-06T14:00:37Z'), relay: 'wss://relay.example' });
    const instance = new NostrSchedule(state, env);
    for (const now of ['2026-10-08T23:00:00-07:00', '2026-10-08T23:05:00-07:00', '2026-10-11T09:55:00-07:00'])
      assert.equal((await (await run(instance, Date.parse(now))).json()).status, 'idle', now);
    assert.equal((await (await run(instance, Date.parse('2026-10-11T10:00:00-07:00'))).json()).sent, 1);
    assert.equal((await (await run(instance, Date.parse('2026-10-11T10:05:00-07:00'))).json()).status, 'idle');
    assert.equal(events.length, 1);
    assert.match(events[0].content, /^Before dawn at the Punta El Zonte hostel/);
    assert.ok(events[0].content.includes('https://tjm.art/paintings/painting-shoreline-at-dusk/'));
    assert.ok(events[0].content.endsWith('https://tjm.art/gallery-images/el-zonte-at-dawn-2026.jpg'));
    assert.equal(events[0].created_at, Date.parse('2026-10-11T10:00:00-07:00') / 1000);
    assert.ok(await state.storage.get('nostr:sent:launch-sunrise-el-zonte-bitcoin-beach-2026-10-08'));
  } finally { SimplePool.prototype.publish = original; }
});

test('relay list always adds Primal and nostr.mom, and publishAndCount reports only relays that said OK', async () => {
  const { relayList, publishAndCount } = await import('./worker.mjs');
  assert.deepEqual(relayList('wss://relay.damus.io,wss://nos.lol,wss://nostr.bitcoiner.social'),
    ['wss://relay.damus.io', 'wss://nos.lol', 'wss://nostr.bitcoiner.social', 'wss://relay.primal.net', 'wss://nostr.mom']);
  assert.deepEqual(await publishAndCount({ publish: (relays) => relays.map((r, i) => i === 0 ? Promise.resolve('ok') : Promise.reject(new Error('no'))) }, ['a', 'b', 'c']), ['a']);
});

test('a single relay OK leaves the note retry-pending instead of marking it sent', async () => {
  const original = SimplePool.prototype.publish;
  SimplePool.prototype.publish = function (relays) { return relays.map((r, i) => i === 0 ? Promise.resolve('ok') : Promise.reject(new Error('rejected'))); };
  try {
    const state = { storage: storageDouble() };
    const instance = new NostrSchedule(state, env);
    assert.equal((await (await run(instance, Date.parse('2026-10-03T20:00:00Z'))).json()).sent, 0);
    assert.equal(await state.storage.get('nostr:sent:' + testPost.id), undefined);
  } finally { SimplePool.prototype.publish = original; }
});

test('a backfill burst sends at most three notes per tick, oldest first', async () => {
  const original = SimplePool.prototype.publish;
  const events = [];
  SimplePool.prototype.publish = function (relays, event) { events.push(event); return relays.map(() => Promise.resolve('ok')); };
  try {
    const state = { storage: storageDouble() };
    await state.storage.put('nostr:activatedAt', Date.parse('2026-10-03T20:00:00Z'));
    for (const post of posts) await state.storage.put('nostr:sent:' + post.id, { eventId: 'ab'.repeat(32) });
    await state.storage.put('nostr:sent:' + testPost.id, { eventId: 'ab'.repeat(32) });
    const instance = new NostrSchedule(state, env);
    const now = Date.parse('2026-12-16T00:00:00Z');
    assert.equal((await (await run(instance, now)).json()).sent, 3);
    assert.equal((await (await run(instance, now + 300000)).json()).sent, 3);
    assert.equal(events.length, 6);
    for (let i = 1; i < events.length; i++) assert.ok(events[i].created_at >= events[i - 1].created_at);
    assert.equal(events[0].created_at, Date.parse('2026-03-13T14:03:33-07:00') / 1000);
  } finally { SimplePool.prototype.publish = original; }
});
