import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { byId, urlFor } from '../catalog/catalog.mjs';
import { relocatedPath } from '../worker/product-renames.mjs';
import worker from '../worker/site.mjs';

test('painting pages are /paintings/<slug> and other products stay at /products/', () => {
  const waterfall = byId['book-art-502372c530af5261540c'];
  assert.equal(waterfall.type, 'painting');
  assert.equal(waterfall.title, 'Waterfall in Olympic Peninsula');
  assert.equal(urlFor(waterfall), '/paintings/book-art-502372c530af5261540c/');
  assert.equal(urlFor(byId['warszawska-syrenka']), '/paintings/warszawska-syrenka/');
  assert.equal(urlFor(byId['book-art-bab6791e6223d24b9fbd']), '/paintings/meditating-at-denny-blaine-on-solstice-2015/');
  assert.equal(urlFor(byId['watercolor-landscapes']), '/products/watercolor-landscapes/');
  assert.equal(urlFor(byId['reflections-on-time']), '/products/reflections-on-time/');
  assert.equal(urlFor(byId['single-portrait']), '/products/single-portrait/');
});

test('old painting URLs 301 to /paintings/ and books do not', async () => {
  assert.equal(relocatedPath('/products/warszawska-syrenka/'), '/paintings/warszawska-syrenka/');
  assert.equal(relocatedPath('/products/warszawska-syrenka'), '/paintings/warszawska-syrenka/');
  assert.equal(relocatedPath('/products/book-art-1be48d404e2dbf547794/'), '/paintings/painting-shoreline-at-dusk/');
  assert.equal(relocatedPath('/paintings/book-art-1be48d404e2dbf547794/'), '/paintings/painting-shoreline-at-dusk/');
  assert.equal(relocatedPath('/products/watercolor-landscapes/'), null);
  assert.equal(relocatedPath('/products/single-portrait/'), null);
  assert.equal(relocatedPath('/paintings/warszawska-syrenka/'), null);
  const moved = await worker.fetch(new Request('https://tjm.art/products/book-art-502372c530af5261540c/?ref=ig'));
  assert.equal(moved.status, 301);
  assert.equal(moved.headers.get('Location'), 'https://tjm.art/paintings/book-art-502372c530af5261540c/?ref=ig');
});

test('static/_redirects matches the painting catalog', () => {
  const check = spawnSync(process.execPath, ['scripts/sync-painting-redirects.mjs', '--check'], { encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr || check.stdout);
});
