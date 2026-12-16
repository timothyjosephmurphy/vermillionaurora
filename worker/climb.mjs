// /climb is the climbing crew: an upcoming list, one-tap "I'm in", a light log,
// and a share page whose first HTML byte carries the preview tags.
import { withSiteSecurityHeaders } from './security-headers.mjs';
import { climbDocument, publicOrigin } from './climb-page.mjs';
import {
  ClimbError, QUOTAS, adminLists, createLog, createPlan, ensureClimb, isDevice, isPlanId, joinPlan, leavePlan,
  openClimbDb, pacificDay, readBoard, readPlan, removeLog, removePlan, takeLimit,
} from './climb-store.mjs';

export function isClimbPath(pathname) {
  return pathname === '/climb' || pathname === '/climb/' || pathname.startsWith('/climb/p/') || pathname.startsWith('/climb/api/');
}

function json(data, status = 200) {
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  };
  if (status === 429) headers['retry-after'] = '3600';
  return new Response(JSON.stringify(data), { status, headers });
}

function html(body, status = 200) {
  const response = new Response(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
    },
  });
  return withSiteSecurityHeaders(response);
}

function originOk(request, url) {
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) return false;
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') return false;
  return true;
}

function honeypot(body) {
  const value = body?.website;
  return !(value == null || value === '');
}

async function readBody(request) {
  const claimed = Number(request.headers.get('content-length') || 0);
  if (claimed > 8000) throw new ClimbError('That was too long.');
  const text = await request.text();
  if (text.length > 8000) throw new ClimbError('That was too long.');
  if (!text) return {};
  try {
    const body = JSON.parse(text);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('shape');
    return body;
  } catch {
    throw new ClimbError('That could not be read.');
  }
}

function deviceOf(request, required) {
  const id = request.headers.get('x-climb-device') || '';
  if (!id && !required) return '';
  if (!isDevice(id)) throw new ClimbError('Reload the page and try again.');
  return id;
}

function adminRequest(request, env) {
  const secret = typeof env.CLIMB_ADMIN_SECRET === 'string' ? env.CLIMB_ADMIN_SECRET : '';
  const given = request.headers.get('x-climb-admin') || '';
  if (!secret) return { configured: false, ok: false };
  if (given.length === 0 || given.length > 200) return { configured: true, ok: false };
  return { configured: true, ok: safeEqual(secret, given) };
}

function safeEqual(a, b) {
  const length = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function clientKey(request) {
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`climb-v1|${ip}`));
  return [...new Uint8Array(digest)].slice(0, 8).map(byte => byte.toString(16).padStart(2, '0')).join('');
}

async function limit(db, request, kind) {
  const key = await clientKey(request);
  const write = kind === 'write';
  const ok = await takeLimit(db, `${write ? 'w' : 'r'}:${key}`, write ? QUOTAS.writesPerHour : QUOTAS.readsPerHour, 60 * 60 * 1000);
  if (!ok) throw new ClimbError(write ? 'Too many updates from this network. Try again in a little while.' : 'Too many refreshes. Try again in a little while.', 429);
}

function withShare(plan, origin) {
  if (!plan) return plan;
  const { shareText, ...rest } = plan;
  return { ...rest, share: { text: shareText, url: `${origin}/climb/p/${plan.id}` } };
}

function requireDb(env) {
  const db = openClimbDb(env);
  if (!db) throw new ClimbError('Climbing storage is not configured on this copy of the site.', 503);
  return db;
}

async function api(request, env, url) {
  if (!originOk(request, url)) throw new ClimbError('That request was refused.', 403);
  const parts = url.pathname.slice('/climb/api/'.length).split('/').filter(Boolean);
  const method = request.method;
  const db = requireDb(env);
  const origin = publicOrigin(url);
  const today = pacificDay();

  if (method === 'GET' && parts.length === 1 && parts[0] === 'board') {
    await limit(db, request, 'read');
    const board = await readBoard(db, deviceOf(request, false), today);
    return json({ ...board, plans: board.plans.map(plan => withShare(plan, origin)) });
  }

  if (method === 'GET' && parts.length === 1 && parts[0] === 'admin') {
    await limit(db, request, 'read');
    const admin = adminRequest(request, env);
    if (!admin.configured) return json({ configured: false, plans: [], logs: [] });
    if (!admin.ok) return json({ error: 'That passphrase did not match.', configured: true }, 401);
    return json({ configured: true, ...(await adminLists(db)) });
  }

  if (method === 'GET' && parts[0] === 'plans' && parts.length === 2) {
    await limit(db, request, 'read');
    if (!isPlanId(parts[1])) return json({ error: 'That session is already gone.' }, 404);
    const plan = await readPlan(db, parts[1], deviceOf(request, false), today);
    if (!plan) return json({ error: 'That session is already gone.' }, 404);
    return json(withShare(plan, origin));
  }

  if (method === 'POST' || method === 'DELETE') {
    await limit(db, request, 'write');
    const admin = adminRequest(request, env);
    const body = method === 'POST' ? await readBody(request) : {};
    if (method === 'POST' && honeypot(body)) throw new ClimbError('Leave the extra field blank.');
    const device = deviceOf(request, !(method === 'DELETE' && admin.ok));

    if (method === 'POST' && parts.length === 1 && parts[0] === 'plans') {
      const result = await createPlan(db, { ...body, device }, today);
      return json({ ...withShare(result.plan, origin), joined: result.joined }, result.joined ? 200 : 201);
    }
    if (method === 'POST' && parts[0] === 'plans' && parts.length === 3 && parts[2] === 'in') {
      if (!isPlanId(parts[1])) throw new ClimbError('That session is already gone.', 404);
      return json(withShare(await joinPlan(db, parts[1], { ...body, device }, today), origin));
    }
    if (method === 'POST' && parts[0] === 'plans' && parts.length === 3 && parts[2] === 'out') {
      if (!isPlanId(parts[1])) throw new ClimbError('That session is already gone.', 404);
      return json(withShare(await leavePlan(db, parts[1], device, today), origin));
    }
    if (method === 'DELETE' && parts[0] === 'plans' && parts.length === 2) {
      if (!isPlanId(parts[1])) throw new ClimbError('That session is already gone.', 404);
      await removePlan(db, parts[1], device, admin.ok);
      return json({ ok: true });
    }
    if (method === 'POST' && parts.length === 1 && parts[0] === 'logs') {
      const id = await createLog(db, { ...body, device }, today);
      return json({ ok: true, id }, 201);
    }
    if (method === 'DELETE' && parts[0] === 'logs' && parts.length === 2) {
      if (!isPlanId(parts[1])) throw new ClimbError('That climb is already gone.', 404);
      await removeLog(db, parts[1], device, admin.ok);
      return json({ ok: true });
    }
  }

  return json({ error: 'Not found.' }, 404);
}

async function page(request, env, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'Not found.' }, 405);
  const origin = publicOrigin(url);
  const planMatch = url.pathname.match(/^\/climb\/p\/([^/]+)\/?$/);
  if (url.pathname === '/climb/') {
    const body = climbDocument({ origin });
    return request.method === 'HEAD' ? new Response(null, { status: 200, headers: html(body).headers }) : html(body);
  }
  if (!planMatch) return html(climbDocument({ origin, missing: true }), 404);
  const id = planMatch[1];
  if (!isPlanId(id)) return html(climbDocument({ origin, missing: true }), 404);
  let plan = null;
  let unavailable = false;
  const db = openClimbDb(env);
  if (!db) unavailable = true;
  else {
    try {
      await ensureClimb(db);
      plan = await readPlan(db, id, '', pacificDay());
    } catch {
      unavailable = true;
    }
  }
  if (unavailable) return html(climbDocument({ origin, unavailable: true }), 503);
  if (!plan) return html(climbDocument({ origin, missing: true }), 404);
  const body = climbDocument({ origin, plan });
  return request.method === 'HEAD' ? new Response(null, { status: 200, headers: html(body).headers }) : html(body);
}

export async function climbResponse(request, env) {
  const url = new URL(request.url);
  if (!isClimbPath(url.pathname)) return new Response('Not found', { status: 404 });
  if (url.pathname === '/climb') {
    return new Response(null, {
      status: 301,
      headers: { Location: new URL(`/climb/${url.search}`, url).href, 'Cache-Control': 'public, max-age=3600' },
    });
  }
  try {
    if (url.pathname.startsWith('/climb/api/')) return await api(request, env, url);
    return await page(request, env, url);
  } catch (err) {
    if (err instanceof ClimbError) {
      if (url.pathname.startsWith('/climb/api/')) return json({ error: err.message }, err.status || 400);
    }
    console.error('climb failed', String(err && err.message || err).slice(0, 300));
    if (url.pathname.startsWith('/climb/api/')) return json({ error: 'The crew list is unavailable right now.' }, 503);
    return html(climbDocument({ origin: publicOrigin(url), unavailable: true }), 503);
  }
}
