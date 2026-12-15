import * as nip19 from 'nostr-tools/nip19';
import { SimplePool } from 'nostr-tools/pool';
import { finalizeEvent } from 'nostr-tools/pure';
import { posts, testPost } from './posts.mjs';
import { pendingPosts, eventContent, scheduledSeconds } from './scheduler-core.mjs';

const PUBLISHER_NAME = 'Vermillion Aurora';
// Relays that keep TJ's notes and that Primal reads from. Always included, even if the
// NOSTR_RELAYS dashboard variable (kept across deploys by keep_vars) lists fewer.
export const EXTRA_RELAYS = ['wss://relay.primal.net', 'wss://nostr.mom'];
// A note counts as delivered only once this many relays have said OK (or every relay, if fewer are configured).
export const MIN_RELAY_ACKS = 2;
// At most this many notes go out per cron tick, with a pause between them, so a backfill burst is spaced out.
export const MAX_POSTS_PER_RUN = 3;
export const SPACING_MS = 4000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function relayList(configured) {
  const list = String(configured || '').split(',').map((relay) => relay.trim().replace(/\/+$/, '')).filter(Boolean);
  return [...new Set([...list, ...EXTRA_RELAYS])];
}

// Waits for every relay to answer, then reports which ones accepted the event.
export async function publishAndCount(pool, relays, event) {
  const results = await Promise.allSettled(pool.publish(relays, event));
  return results.map((result, index) => (result.status === 'fulfilled' ? relays[index] : null)).filter(Boolean);
}
// Website origins allowed to read the public blog feed (tjm.art is primary; the legacy domain 301s to it).
export const SITE_ORIGINS = ['https://tjm.art', 'https://vermillionaurora.com'];
export const corsOrigin = (origin) => (SITE_ORIGINS.includes(origin) ? origin : SITE_ORIGINS[0]);

function secretKey(value) {
  const raw = String(value || '').trim();
  if (/^[0-9a-f]{64}$/i.test(raw)) {
    return Uint8Array.from(raw.match(/.{2}/g), (byte) => Number.parseInt(byte, 16));
  }
  const decoded = nip19.decode(raw);
  if (decoded.type !== 'nsec' || !(decoded.data instanceof Uint8Array) || decoded.data.length !== 32) {
    throw new Error('NOSTR_NSEC must contain a valid nsec value or 32-byte hex key');
  }
  return decoded.data;
}

export class NostrSchedule {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }

  async fetch(request) {
    const pathname = new URL(request.url).pathname;
    if (pathname === '/blog' && request.method === 'GET') {
      const entries = [];
      for (const post of posts) {
        const receipt = await this.state.storage.get(`nostr:sent:${post.id}`);
        if (receipt) entries.push({
          ...post,
          publishedAt: new Date(receipt.acceptedAt).toISOString(),
          noteUrl: `https://njump.me/${nip19.noteEncode(receipt.eventId)}`
        });
      }
      entries.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
      return Response.json({ posts: entries }, { headers: {
        'cache-control': 'no-store',
        'access-control-allow-origin': SITE_ORIGINS[0],
        vary: 'Origin'
      } });
    }
    if (pathname === '/status' && request.method === 'GET') {
      const receipt = await this.state.storage.get(`nostr:sent:${testPost.id}`);
      const attempt = await this.state.storage.get(`nostr:attempt:${testPost.id}`);
      return Response.json({
        enabled: this.env.NOSTR_PUBLISH_ENABLED === 'true',
        keyConfigured: Boolean(this.env.NOSTR_NSEC),
        scheduledPosts: posts.length,
        posts: await Promise.all(posts.map(async (post) => {
          const receipt = await this.state.storage.get(`nostr:sent:${post.id}`);
          return {
            id: post.id,
            scheduledAt: post.scheduledAt,
            status: receipt ? 'published' : 'scheduled',
            text: post.text,
            imageUrl: post.imageUrl,
            noteUrl: receipt ? `https://njump.me/${nip19.noteEncode(receipt.eventId)}` : null
          };
        })),
        test: {
          id: testPost.id,
          status: receipt ? 'published' : (attempt?.status || 'pending'),
          ...(receipt || attempt || {}),
          noteUrl: receipt ? `https://njump.me/${nip19.noteEncode(receipt.eventId)}` : null
        }
      }, { headers: { 'cache-control': 'no-store' } });
    }
    if (pathname !== '/run' || request.method !== 'POST') {
      return new Response('Not found', { status: 404 });
    }
    if (this.env.NOSTR_PUBLISH_ENABLED !== 'true') {
      return Response.json({ status: 'paused' });
    }
    if (!this.env.NOSTR_NSEC) {
      console.error('Nostr schedule is enabled but the NOSTR_NSEC secret is missing.');
      return Response.json({ status: 'missing-secret' }, { status: 503 });
    }

    const { nowMs } = await request.json();
    const now = Number.isFinite(nowMs) ? nowMs : Date.now();
    let activatedAt = await this.state.storage.get('nostr:activatedAt');
    if (activatedAt === undefined) {
      activatedAt = now;
      await this.state.storage.put('nostr:activatedAt', activatedAt);
    }

    const sent = new Set(await this.state.storage.list({ prefix: 'nostr:sent:' }).then((entries) =>
      [...entries.keys()].map((key) => key.slice('nostr:sent:'.length))));
    const due = pendingPosts(posts, testPost, now, activatedAt, sent).slice(0, MAX_POSTS_PER_RUN);
    if (!due.length) return Response.json({ status: 'idle', sent: 0 });

    let key;
    try {
      key = secretKey(this.env.NOSTR_NSEC);
    } catch {
      await this.state.storage.put(`nostr:attempt:${testPost.id}`, { status: 'invalid-key', attemptedAt: now });
      return Response.json({ status: 'invalid-key' }, { status: 503 });
    }
    const relays = relayList(this.env.NOSTR_RELAYS);
    if (!relays.length) throw new Error('No Nostr relays are configured');

    const pool = new SimplePool();
    let published = 0;
    try {
      for (const [index, post] of due.entries()) {
        if (index > 0) await sleep(SPACING_MS);
        const sentKey = `nostr:sent:${post.id}`;
        const leaseKey = `nostr:lease:${post.id}`;
        const acquired = await this.state.storage.transaction(async (txn) => {
          if (await txn.get(sentKey)) return false;
          const leaseUntil = await txn.get(leaseKey);
          if (leaseUntil && leaseUntil > now) return false;
          await txn.put(leaseKey, now + 5 * 60_000);
          return true;
        });
        if (!acquired) continue;

        try {
          const eventKey = `nostr:event:${post.id}`;
          // Persist the signed event before any network I/O. Retries and restarts
          // reuse its timestamp and ID even if a relay accepted it before a crash.
          let event = await this.state.storage.get(eventKey);
          if (!event) {
            event = finalizeEvent({
              kind: 1,
              created_at: post.scheduledAt ? scheduledSeconds(post) : Math.floor(now / 1000),
              tags: [],
              content: eventContent(post)
            }, key);
            await this.state.storage.put(eventKey, event);
          }
          await this.state.storage.put(`nostr:attempt:${post.id}`, { status: 'sending', attemptedAt: now });
          const accepted = await publishAndCount(pool, relays, event);
          const needed = Math.min(MIN_RELAY_ACKS, relays.length);
          if (accepted.length < needed) {
            throw new Error(`only ${accepted.length} of ${relays.length} relays accepted the note (need ${needed})`);
          }
          await this.state.storage.put(sentKey, { eventId: event.id, acceptedAt: now, relay: accepted[0], relays: accepted, publisher: PUBLISHER_NAME });
          published += 1;
          console.log(JSON.stringify({ eventId: event.id, postId: post.id, status: 'published' }));
        } catch (error) {
          await this.state.storage.put(`nostr:attempt:${post.id}`, { status: 'retry-pending', attemptedAt: now });
          console.error(JSON.stringify({ postId: post.id, status: 'publish-failed', message: String(error?.message || error) }));
        } finally {
          await this.state.storage.delete(leaseKey);
        }
      }
    } finally {
      pool.close(relays);
    }
    return Response.json({ status: 'complete', sent: published });
  }
}

export default {
  async fetch(request, env) {
    const pathname = new URL(request.url).pathname;
    if ((pathname === '/status' || pathname === '/blog') && request.method === 'GET') {
      const id = env.NOSTR_SCHEDULE.idFromName('vermillion-aurora');
      const response = await env.NOSTR_SCHEDULE.get(id).fetch(`https://nostr-scheduler.internal${pathname}`);
      if (pathname !== '/blog') return response;
      // Answer CORS with the caller's site origin when it is one of ours.
      const headers = new Headers(response.headers);
      headers.set('access-control-allow-origin', corsOrigin(request.headers.get('Origin')));
      headers.set('vary', 'Origin');
      return new Response(response.body, { status: response.status, headers });
    }
    return new Response('Nostr publisher is schedule-only.', { status: 404 });
  },

  async scheduled(event, env, ctx) {
    if (env.NOSTR_PUBLISH_ENABLED !== 'true') return;
    const id = env.NOSTR_SCHEDULE.idFromName('vermillion-aurora');
    const stub = env.NOSTR_SCHEDULE.get(id);
    ctx.waitUntil(stub.fetch('https://nostr-scheduler.internal/run', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ nowMs: event.scheduledTime })
    }));
  }
};
