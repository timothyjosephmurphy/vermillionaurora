// Private Planet Deltoid routes on the website Worker.
// Matches the existing preview gate: HTTP Basic auth, shared password in
// PREVIEW_PASSWORD, default user "preview". Fails closed when the secret is unset.
// Live tjm.art/deltoid* is also routed to the planet-deltoid-preview Worker;
// this gate keeps the same paths private if they reach this Worker.

export const DELTOID_REALM = 'Planet Deltoid private preview';
export const DELTOID_INTEREST_PATH = '/deltoid/sales/interest';

const ROBOTS = 'noindex, nofollow, noarchive, nosnippet';
const enc = new TextEncoder();

export function isDeltoidPath(pathname) {
  return pathname === '/deltoid' || pathname.startsWith('/deltoid/');
}

function safeEqual(a, b) {
  const x = enc.encode(String(a)), y = enc.encode(String(b));
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

export function deltoidHeaders(extra = {}) {
  return {
    'X-Robots-Tag': ROBOTS,
    'Cache-Control': 'private, no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    ...extra,
  };
}

export function withDeltoidHeaders(response, extra = {}) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(deltoidHeaders(extra))) headers.set(key, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export function deltoidBasicOk(request, env) {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Basic ') || !env.PREVIEW_PASSWORD) return false;
  try {
    const decoded = atob(auth.slice(6));
    const split = decoded.indexOf(':');
    if (split < 0) return false;
    const user = decoded.slice(0, split);
    const password = decoded.slice(split + 1);
    return safeEqual(user, env.PREVIEW_USER || 'preview') && safeEqual(password, env.PREVIEW_PASSWORD);
  } catch {
    return false;
  }
}

function unauthorized() {
  return new Response('Private preview. Sign in required.', {
    status: 401,
    headers: deltoidHeaders({
      'WWW-Authenticate': `Basic realm="${DELTOID_REALM}", charset="UTF-8"`,
      'Content-Type': 'text/plain; charset=utf-8',
    }),
  });
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: deltoidHeaders({ 'Content-Type': 'application/json; charset=utf-8' }),
  });
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INTERESTS = new Set(['book', 'prints', 'songbook', 'world']);

export async function deltoidInterest(request) {
  if (request.method !== 'POST') return json({ ok: false, error: 'Use POST.' }, 405);
  const type = request.headers.get('Content-Type') || '';
  /** @type {{ email?: string, website?: string, interests?: unknown }} */
  let data = {};
  try {
    if (type.includes('application/json')) data = await request.json();
    else {
      const form = await request.formData();
      data = {
        email: String(form.get('email') || ''),
        website: String(form.get('website') || ''),
        interests: form.getAll('interests'),
      };
    }
  } catch {
    return json({ ok: false, error: 'Could not read that form.' }, 400);
  }
  if (String(data.website || '').trim()) return json({ ok: true, prototype: true, stored: false });
  const email = String(data.email || '').trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 200) return json({ ok: false, error: 'Enter a valid email address.' }, 400);
  const rawInterests = Array.isArray(data.interests) ? data.interests : [data.interests];
  const interests = rawInterests
    .map((value) => String(value || '').trim())
    .filter((value) => INTERESTS.has(value));
  if (!interests.length) return json({ ok: false, error: 'Choose at least one interest.' }, 400);
  // Prototype only: no mailing-list write, no payment, no checkout.
  return json({
    ok: true,
    prototype: true,
    stored: false,
    message: 'Thank you. This preview does not open checkout, and no payment was taken.',
  });
}

export async function deltoidResponse(request, env) {
  if (!deltoidBasicOk(request, env)) return unauthorized();
  const url = new URL(request.url);
  if (url.pathname === '/deltoid') {
    return withDeltoidHeaders(Response.redirect(new URL('/deltoid/', url).href, 301));
  }
  if (url.pathname === DELTOID_INTEREST_PATH || url.pathname === `${DELTOID_INTEREST_PATH}/`) {
    return deltoidInterest(request);
  }
  if (!env.ASSETS) {
    return new Response('Not found', { status: 404, headers: deltoidHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }) });
  }
  return withDeltoidHeaders(await env.ASSETS.fetch(request));
}
