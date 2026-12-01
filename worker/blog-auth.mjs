// Sign-in for /blog-admin/. The browser password is the Worker secret BLOG_ADMIN_PASSWORD.
// The assistant uses a different secret, BLOG_API_TOKEN, as a Bearer token.
// The cookie is HttpOnly, compares are constant-time, and failed tries are limited.
export const COOKIE = '__Host-blog-admin';
export const LOGIN_FAIL_DELAY_MS = 800;
export const LOGIN_LIMIT = 8;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const enc = new TextEncoder();

export async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data)))].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function same(a, b) {
  const digest = v => crypto.subtle.digest('SHA-256', enc.encode(String(v)));
  const [x, y] = [new Uint8Array(await digest(a)), new Uint8Array(await digest(b))];
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

async function ipHash(ip, scope) {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(scope + ':' + String(ip || 'unknown')));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

export function clientIp(request) {
  return request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0].trim() || 'local';
}

export async function loginAllowed(db, ip, now = Date.now(), scope = 'blog-login') {
  const row = await db.prepare('SELECT fails, window_start FROM blog_login WHERE ip_hash = ?').bind(await ipHash(ip, scope)).first();
  if (!row) return true;
  if (now - Number(row.window_start) > LOGIN_WINDOW_MS) return true;
  return Number(row.fails) < LOGIN_LIMIT;
}

export async function noteLoginFail(db, ip, now = Date.now(), scope = 'blog-login') {
  const hash = await ipHash(ip, scope);
  const row = await db.prepare('SELECT fails, window_start FROM blog_login WHERE ip_hash = ?').bind(hash).first();
  if (!row || now - Number(row.window_start) > LOGIN_WINDOW_MS) {
    await db.prepare(`INSERT INTO blog_login (ip_hash, fails, window_start) VALUES (?, 1, ?)
      ON CONFLICT(ip_hash) DO UPDATE SET fails = 1, window_start = excluded.window_start`).bind(hash, now).run();
    return;
  }
  await db.prepare('UPDATE blog_login SET fails = fails + 1 WHERE ip_hash = ?').bind(hash).run();
}

export async function noteLoginOk(db, ip, scope = 'blog-login') {
  await db.prepare('DELETE FROM blog_login WHERE ip_hash = ?').bind(await ipHash(ip, scope)).run();
}

export function cookieHeader(value, maxAge) {
  return `${COOKIE}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${maxAge}`;
}

export function bearerToken(request) {
  return request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1] || '';
}

// The editor password is cookie-only. A Bearer token is the assistant secret, never the password.
export async function authed(request, env) {
  const secret = env.BLOG_ADMIN_PASSWORD;
  if (!secret) return false;
  const raw = (request.headers.get('Cookie') || '').split(/;\s*/).find(part => part.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  const [exp, sig] = (raw || '').split('.');
  if (!exp || !(Number(exp) > Date.now()) || !sig) return false;
  return same(sig, await hmac(secret, 'blog-admin:' + exp));
}

export async function secretsAreDistinct(env) {
  if (!env.BLOG_API_TOKEN || !env.BLOG_ADMIN_PASSWORD) return true;
  return !await same(env.BLOG_API_TOKEN, env.BLOG_ADMIN_PASSWORD);
}

export async function tokenAuthed(request, env) {
  const token = env.BLOG_API_TOKEN;
  const bearer = bearerToken(request);
  if (!token || !bearer || !await secretsAreDistinct(env)) return false;
  return same(bearer, token);
}

export async function sessionCookie(secret) {
  const exp = Date.now() + 12 * 3600e3;
  return cookieHeader(`${exp}.${await hmac(secret, 'blog-admin:' + exp)}`, 43200);
}
