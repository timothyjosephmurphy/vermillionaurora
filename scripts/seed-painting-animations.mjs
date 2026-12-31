#!/usr/bin/env node
// Turns the keepers JSON (one entry per original painting, with a primary animation and a `versions` array)
// into SQL that refreshes the painting_animations rows for those paintings in tjm-catalog D1.
//
//   node scripts/seed-painting-animations.mjs <keepers.json> [--out seed.sql] [--uploads uploads.json] [--map catalog/painting-url-map.json]
//
// Then, after catalog/d1/painting-animations-schema.sql is applied:
//   npx wrangler d1 execute tjm-catalog --remote --file=seed.sql
//
// Accepted shapes (keys are matched loosely):
//   [ {painting}, ... ] | { keepers: [...] } | { paintings: [...] } | { "<slug>": {painting}, ... }
// Only the keepers list is read; other lists in the file (pending_excluded, not_listed_composites) are ignored.
//   painting: { archive_slug | slug | painting_slug, public_slug? | product_slug?, title?, primary: {version} | version fields, versions?: [{version}] }
//   version:  { video_url | video | url | file | path, poster_url | poster, service, model, created | date, prompt, duration_s | duration, width, height, notes | note, version_note, source_ledger, md5 }
// product_slug is the public slug (/paintings/<product_slug>/), mapped from the archive slug with painting-url-map.json.
// Local media paths are rewritten to https://img.tjm.art/animations/<basename>; uploads.json lists the local -> R2 key copies.
import fs from 'node:fs';
import path from 'node:path';

const MEDIA = 'https://img.tjm.art/';
const R2_PREFIX = 'animations/';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const input = args.find((a, i) => !a.startsWith('--') && !(i > 0 && ['--out', '--uploads', '--map'].includes(args[i - 1])));
if (!input) { console.error('usage: seed-painting-animations.mjs <keepers.json> [--out seed.sql] [--uploads uploads.json] [--map painting-url-map.json]'); process.exit(2); }
const outFile = opt('--out', null);
const uploadsFile = opt('--uploads', null);
const mapFile = opt('--map', new URL('../catalog/painting-url-map.json', import.meta.url));

const urlMap = JSON.parse(fs.readFileSync(mapFile, 'utf8'));
const data = JSON.parse(fs.readFileSync(input, 'utf8'));

function entries(d) {
  if (Array.isArray(d)) return d;
  for (const k of ['keepers', 'paintings', 'items', 'rows']) if (Array.isArray(d?.[k])) return d[k];
  if (d && typeof d === 'object') return Object.entries(d).filter(([, v]) => v && typeof v === 'object').map(([k, v]) => ({ slug: k, ...v }));
  return [];
}

const pick = (o, keys) => { for (const k of keys) if (o && o[k] !== undefined && o[k] !== null && o[k] !== '') return o[k]; return null; };

export function publicSlugFor(slug) {
  if (!slug) return null;
  if (urlMap.publicBySlug[slug]) return urlMap.publicBySlug[slug];
  if (urlMap.ownerByPublic[slug]) return slug;
  const owner = Object.entries(urlMap.ownerByPublic).find(([, o]) => o === slug)?.[0];
  return owner || null;
}

const uploads = new Map();
function mediaUrl(v, kind) {
  if (!v || typeof v !== 'string') return null;
  if (v.startsWith(MEDIA)) return v;
  if (/^https?:\/\//.test(v)) return null; // only img.tjm.art media is allowed
  const base = path.basename(v);
  const key = R2_PREFIX + base;
  uploads.set(key, { local: v, key, kind, exists: fs.existsSync(v) });
  return MEDIA + key;
}

const sqlStr = v => v === null || v === undefined ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`;
const sqlNum = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v))) ? 'NULL' : String(Number(v));

function versionRow(v, painting) {
  if (typeof v === 'string') v = { video: v };
  if (!v || typeof v !== 'object') return null;
  const video = mediaUrl(pick(v, ['video_url', 'videoUrl', 'video', 'url', 'r2_url', 'mp4', 'file', 'path', 'output']), 'video');
  if (!video) return null;
  return {
    video_url: video,
    poster_url: mediaUrl(pick(v, ['poster_url', 'posterUrl', 'poster', 'poster_path', 'thumbnail']), 'poster'),
    service: pick(v, ['service', 'provider']) ?? pick(painting, ['service', 'provider']),
    model: pick(v, ['model']) ?? pick(painting, ['model']),
    created: pick(v, ['created', 'created_at', 'date']) ?? pick(painting, ['created', 'created_at', 'date']),
    prompt: pick(v, ['prompt', 'motion_prompt']) ?? pick(painting, ['prompt', 'motion_prompt']),
    duration_s: pick(v, ['duration_s', 'duration', 'durationSeconds', 'seconds']),
    width: pick(v, ['width', 'w']),
    height: pick(v, ['height', 'h']),
    notes: [
      pick(v, ['notes', 'note']),
      pick(v, ['version_note']),
      pick(v, ['source_ledger']) ? 'source_ledger: ' + String(typeof v.source_ledger === 'object' ? JSON.stringify(v.source_ledger) : v.source_ledger).replace(/^.*\/painting-animations\//, '') : null,
      pick(v, ['md5']) ? 'md5: ' + v.md5 : null,
    ].filter(Boolean).join(' | ') || null,
    title: pick(v, ['title']) ?? pick(painting, ['title']),
  };
}

const COLS = ['product_slug', 'archive_slug', 'title', 'video_url', 'poster_url', 'service', 'model', 'created', 'prompt', 'duration_s', 'width', 'height', 'notes', 'is_primary', 'sort_order'];
const sql = [];
const unmapped = [], skipped = [];
let paintings = 0, rows = 0, multi = 0;

for (const p of entries(data)) {
  const archive = pick(p, ['archive_slug', 'archiveSlug', 'catalog_id', 'catalogId', 'slug', 'painting_slug', 'id']);
  const explicit = pick(p, ['product_slug', 'productSlug', 'public_slug', 'publicSlug']);
  const product = (explicit && publicSlugFor(explicit)) || publicSlugFor(archive) || publicSlugFor(explicit);
  if (!product) { unmapped.push(archive || explicit || JSON.stringify(p).slice(0, 80)); continue; }
  const primarySrc = pick(p, ['primary', 'keeper', 'main']);
  const primary = primarySrc ? versionRow(primarySrc, p) : versionRow(p, p);
  const rest = (Array.isArray(p.versions) ? p.versions : Array.isArray(p.alternates) ? p.alternates : [])
    .map(v => versionRow(v, p)).filter(Boolean);
  const list = [];
  if (primary) list.push({ ...primary, is_primary: 1 });
  for (const v of rest) if (!list.some(x => x.video_url === v.video_url)) list.push({ ...v, is_primary: list.length ? 0 : 1 });
  if (!list.length) { skipped.push(product); continue; }
  paintings++; rows += list.length; if (list.length > 1) multi++;
  sql.push(`DELETE FROM painting_animations WHERE product_slug = ${sqlStr(product)};`);
  list.forEach((v, i) => {
    const vals = [product, archive, v.title, v.video_url, v.poster_url, v.service, v.model, v.created, v.prompt].map(sqlStr)
      .concat([sqlNum(v.duration_s), sqlNum(v.width), sqlNum(v.height)], [sqlStr(v.notes), String(v.is_primary), String(i)]);
    sql.push(`INSERT INTO painting_animations (${COLS.join(', ')}) VALUES (${vals.join(', ')});`);
  });
}

const text = sql.join('\n') + '\n';
if (outFile) fs.writeFileSync(outFile, text); else process.stdout.write(text);
if (uploadsFile) fs.writeFileSync(uploadsFile, JSON.stringify([...uploads.values()], null, 2) + '\n');
console.error(JSON.stringify({ paintings, rows, paintingsWithSeveralVersions: multi, unmapped, skippedNoVideo: skipped, localMediaToUpload: uploads.size, localMediaMissing: [...uploads.values()].filter(u => !u.exists).length }));
