// Send a story to /blog-admin/ for TJ to review.
// Resizes photos with Sharp, uploads them, and leaves the story as a draft
// unless --publish is passed. The token is the BLOG_API_TOKEN environment variable.
//
//   BLOG_API_TOKEN=... node scripts/blog-post.mjs story.md --photos ./photos
//   BLOG_API_TOKEN=... node scripts/blog-post.mjs story.md --photos ./photos --publish
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { variantHeight, variantWidths } from '../worker/blog-images.mjs';

const SHARE_W = 1200;
const SHARE_H = 630;
const SHARE_BG = { r: 244, g: 239, b: 232 };

export function parseStory(markdown) {
  const text = String(markdown || '').replace(/\r\n/g, '\n');
  if (!text.startsWith('---\n')) throw Error('Start the file with front matter between --- lines.');
  const end = text.indexOf('\n---\n', 4);
  if (end < 0) throw Error('Close the front matter with a --- line.');
  const raw = text.slice(4, end);
  const body = text.slice(end + 5).replace(/^\n/, '');
  const data = { photos: [] };
  let photo = null;
  for (const line of raw.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#') || line.trim() === 'photos:') continue;
    const item = line.match(/^  - file:\s*(.+?)\s*$/);
    if (item) {
      photo = { file: item[1] };
      data.photos.push(photo);
      continue;
    }
    const nested = line.match(/^    (alt|card):\s*(.*?)\s*$/);
    if (nested) {
      if (!photo) throw Error('A photo field is outside its file entry.');
      photo[nested[1]] = nested[2];
      continue;
    }
    const field = line.match(/^(title|slug|date|description|notArt):\s*(.*?)\s*$/);
    if (!field) throw Error('Unknown front matter line: ' + line.trim());
    data[field[1]] = field[2];
    photo = null;
  }
  if (!data.title) throw Error('Front matter needs a title.');
  if (!data.slug) throw Error('Front matter needs a slug.');
  if (!data.date) throw Error('Front matter needs a date.');
  if (!data.description) throw Error('Front matter needs a description.');
  for (const item of data.photos) if (!item.alt) throw Error('Each photo needs an alt line.');
  return {
    title: data.title,
    slug: data.slug,
    date: data.date,
    description: data.description,
    notArt: data.notArt === 'true',
    photos: data.photos.map(item => ({ file: item.file, alt: item.alt, card: item.card === 'true' })),
    body,
  };
}

export function rewritePhotoRefs(body, photos) {
  let next = String(body || '');
  for (const photo of photos) {
    const name = photo.file.split('/').pop();
    if (!next.includes(photo.file) && !next.includes(name) && !next.includes(`photo:${photo.id}`)) {
      next += `${next.endsWith('\n') ? '\n' : '\n\n'}![${photo.alt}](${name})`;
    }
  }
  return next.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (all, alt, href) => {
    const name = href.split('/').pop();
    const photo = photos.find(item => item.file === href || item.file.split('/').pop() === name);
    if (!photo) return all;
    return `![${alt || photo.alt}](photo:${photo.id})`;
  });
}

export async function resizeOriginal(bytes) {
  const turned = sharp(bytes).rotate();
  const meta = await turned.metadata();
  const width = meta.width || 0;
  const height = meta.height || 0;
  const widths = variantWidths(width);
  if (!widths.length || !height) throw Error('That photo has no usable size.');
  const variants = [];
  for (const variantWidth of widths) {
    const variantH = variantHeight(width, height, variantWidth);
    const data = await sharp(bytes).rotate().resize({ width: variantWidth, height: variantH, fit: 'fill' }).webp({ quality: 80 }).toBuffer();
    variants.push({ width: variantWidth, height: variantH, bytes: data });
  }
  const fitted = await sharp(bytes).rotate().resize({ width: SHARE_W - 60, height: SHARE_H - 40, fit: 'inside', withoutEnlargement: true }).toBuffer();
  const fittedMeta = await sharp(fitted).metadata();
  const left = Math.floor((SHARE_W - fittedMeta.width) / 2);
  const top = Math.floor((SHARE_H - fittedMeta.height) / 2);
  const share = await sharp({ create: { width: SHARE_W, height: SHARE_H, channels: 3, background: SHARE_BG } })
    .composite([{ input: fitted, left, top }])
    .jpeg({ quality: 84 })
    .toBuffer();
  return { width, height, variants, share };
}

function hash10(bytes) {
  return createHash('sha256').update(bytes).digest('hex').slice(0, 10);
}

function baseName(file) {
  return path.basename(file, path.extname(file)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'photo';
}

async function api(fetchImpl, origin, token, pathname, { method = 'GET', json, body, type } = {}) {
  const headers = { Authorization: `Bearer ${token}` };
  if (json) headers['Content-Type'] = 'application/json';
  if (type) headers['Content-Type'] = type;
  const response = await fetchImpl(origin + pathname, { method, headers, body: json ? JSON.stringify(json) : body });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!response.ok) throw Error(data?.error || `${pathname} returned ${response.status}`);
  return data;
}

export async function runBlogPost({ markdown, photoDir, publish = false, replace = false, token, origin = 'https://tjm.art', fetchImpl = fetch }) {
  if (!token) throw Error('Set BLOG_API_TOKEN in the environment. Do not pass the token on the command line.');
  const story = parseStory(markdown);
  const files = photoDir ? await readdir(photoDir) : [];
  const prepared = [];
  for (const photo of story.photos) {
    if (!files.includes(path.basename(photo.file))) throw Error('Missing photo file: ' + photo.file);
    const bytes = await readFile(path.join(photoDir, photo.file));
    const id = hash10(bytes);
    const base = baseName(photo.file);
    const sized = await resizeOriginal(bytes);
    prepared.push({ ...photo, id, base, ...sized });
  }
  const card = prepared.find(photo => photo.card) || prepared[0] || null;
  const body = rewritePhotoRefs(story.body, prepared);
  const saved = await api(fetchImpl, origin, token, '/blog-admin/api/save', {
    method: 'POST',
    json: { slug: story.slug, title: story.title, summary: story.description, date: story.date, body, bitcoinOverride: story.notArt, publish: false },
  });
  const replaceQuery = replace ? '&replace=1' : '';
  for (const photo of prepared) {
    for (const variant of photo.variants) {
      const query = `slug=${encodeURIComponent(story.slug)}&id=${photo.id}&base=${encodeURIComponent(photo.base)}&width=${variant.width}&sw=${photo.width}&sh=${photo.height}${replaceQuery}`;
      await api(fetchImpl, origin, token, `/blog-admin/api/photo?${query}`, { method: 'PUT', body: variant.bytes, type: 'image/webp' });
    }
    await api(fetchImpl, origin, token, '/blog-admin/api/photo/done', {
      method: 'POST',
      json: { slug: story.slug, id: photo.id, base: photo.base, alt: photo.alt, width: photo.width, height: photo.height, card: card?.id === photo.id },
    });
  }
  if (card) {
    await api(fetchImpl, origin, token, `/blog-admin/api/social?slug=${encodeURIComponent(story.slug)}${replace ? '&replace=1' : ''}`, { method: 'PUT', body: card.share, type: 'image/jpeg' });
    await api(fetchImpl, origin, token, '/blog-admin/api/save', {
      method: 'POST',
      json: { slug: story.slug, title: story.title, summary: story.description, date: story.date, body, bitcoinOverride: story.notArt, heroId: card.id, publish: false },
    });
  }
  let status = saved.status || 'draft';
  let url = `/blog/${story.slug}/`;
  if (publish) {
    const published = await api(fetchImpl, origin, token, '/blog-admin/api/publish', {
      method: 'POST',
      json: { slug: story.slug, publish: true, bitcoinOverride: story.notArt },
    });
    status = published.status;
    url = published.url || url;
  }
  const preview = `${origin}/blog/${story.slug}/?preview=1`;
  return { slug: story.slug, status, url: `${origin}${url}`, preview };
}

function argValue(argv, name) {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : '';
}

async function main() {
  const argv = process.argv.slice(2);
  const file = argv.find(arg => !arg.startsWith('--'));
  if (!file) {
    console.error('Usage: node scripts/blog-post.mjs story.md --photos <folder> [--publish] [--replace]');
    process.exit(1);
  }
  const photoDir = argValue(argv, '--photos');
  const markdown = await readFile(file, 'utf8');
  const result = await runBlogPost({
    markdown,
    photoDir: photoDir ? path.resolve(photoDir) : '',
    publish: argv.includes('--publish'),
    replace: argv.includes('--replace'),
    token: process.env.BLOG_API_TOKEN || '',
    origin: (process.env.BLOG_API_URL || 'https://tjm.art').replace(/\/$/, ''),
  });
  console.log(`${result.status} ${result.url}`);
  console.log(`preview ${result.preview}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error.message || error);
    process.exit(1);
  });
}
