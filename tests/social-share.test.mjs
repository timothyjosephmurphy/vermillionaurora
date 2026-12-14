import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import manifest from '../scripts/social-images.json' with {type: 'json'};
import {socialShare} from '../src/data/social-image.mjs';
import {products} from '../catalog/catalog.mjs';

function jpegSize(buf) {
  assert.equal(buf[0], 0xff);
  assert.equal(buf[1], 0xd8);
  let i = 2;
  while (i + 8 < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    if (marker === 0xd8 || marker === 0x01) { i += 2; continue; }
    if (marker === 0xd9) break;
    const len = buf.readUInt16BE(i + 2);
    // SOF0–SOF3, SOF9–SOF11, SOF13–SOF15. Skip DHT (c4) and DAC (cc).
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return {height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7)};
    }
    i += 2 + len;
  }
  throw new Error('JPEG has no size marker');
}

test('product share cards are full-bleed files with accurate og sizes', () => {
  let cover = 0, native = 0;
  for (const [slug, entry] of Object.entries(manifest)) {
    assert.equal(typeof entry, 'object', `${slug} is still a path string`);
    assert.match(entry.key, /^social\/[a-z0-9-]+-[0-9a-f]{10}\.jpg$/, slug);
    const file = `static/${entry.key}`;
    assert.equal(fs.existsSync(file), true, file);
    const size = jpegSize(fs.readFileSync(file));
    assert.equal(size.width, entry.width, slug);
    assert.equal(size.height, entry.height, slug);
    assert.ok(entry.width >= 300 && entry.height >= 200, `${slug} ${entry.width}x${entry.height}`);
    if (entry.width === 1200 && entry.height === 630) cover++;
    else native++;
  }
  assert.ok(cover > 200, `expected most cards to be 1200x630, got ${cover}`);
  assert.ok(native > 20, `expected very tall works to keep their aspect, got ${native}`);
  const syrenka = products.find(p => p.slug === 'warszawska-syrenka');
  const share = socialShare(syrenka);
  assert.match(share.url, /^https:\/\/img\.tjm\.art\/social\/warszawska-syrenka-[0-9a-f]{10}\.jpg$/);
  assert.doesNotMatch(share.url, /a39cdc33fa/, 'old padded filename must not be reused');
  assert.equal(share.width, manifest['warszawska-syrenka'].width);
  assert.equal(share.height, manifest['warszawska-syrenka'].height);
  const camps = socialShare(products.find(p => p.slug === 'book-art-56e40e02275a8767a802'));
  assert.equal(camps.width, 1200);
  assert.equal(camps.height, 630);
  assert.doesNotMatch(camps.url, /18b34905b5/);
});
