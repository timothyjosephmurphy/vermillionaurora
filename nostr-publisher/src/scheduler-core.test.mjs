import test from 'node:test';
import assert from 'node:assert/strict';
import { posts as allPosts, testPost } from './posts.mjs';

const posts = allPosts.filter(post => !post.backfill);
const backfill = allPosts.filter(post => post.backfill);
import { duePosts, pendingPosts, eventContent, scheduledSeconds } from './scheduler-core.mjs';

const fixture = [
  { id: 'early', scheduledAt: '2026-10-06T10:00:00-07:00' },
  { id: 'due', scheduledAt: '2026-10-08T18:00:00-07:00' },
  { id: 'future', scheduledAt: '2026-10-11T10:00:00-07:00' }
];

const PUBLISHED = ['launch-warszawska-syrenka-2026-10-03', 'launch-honeybadger-cub-2026-10-06'];
const EL_ZONTE = 'launch-sunrise-el-zonte-bitcoin-beach-2026-10-08';
// Pacific wall-clock slots matching the Buffer schedule (Sun Oct 11, then Tue 7 AM / Thu 6 PM / Sat 10 AM, plus the Fri Oct 16 noon testimonial request, Tue Oct 27 10 AM Layers of Sound, and the Wed Nov 4 7:05 PM 3D gallery).
const SLOTS = ['2026-10-03 23:00', '2026-10-06 07:00', '2026-10-11 10:00', '2026-10-13 07:00', '2026-10-15 18:00', '2026-10-16 12:00', '2026-10-17 10:00',
  '2026-10-20 07:00', '2026-10-22 18:00', '2026-10-24 10:00', '2026-10-27 07:00', '2026-10-27 10:00', '2026-10-29 18:00', '2026-10-31 10:00',
  '2026-11-03 07:00', '2026-11-05 18:00', '2026-11-07 10:00', '2026-11-04 19:05', '2026-11-11 19:15'];
const pacific = (ms) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(ms)).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
};

test('campaign queue follows the Buffer schedule in Pacific time, with DST-correct offsets', () => {
  assert.equal(posts.length, SLOTS.length);
  assert.deepEqual(posts.map(post => pacific(Date.parse(post.scheduledAt))), SLOTS);
  for (const post of posts) {
    const expected = Date.parse(post.scheduledAt) < Date.parse('2026-11-01T09:00:00Z') ? '-07:00' : '-08:00';
    assert.ok(post.scheduledAt.endsWith(expected), `${post.id} offset`);
  }
  assert.equal(new Set(posts.map(post => post.id)).size, posts.length);
  assert.deepEqual(posts.slice(0, 2).map(post => post.id), PUBLISHED);
  assert.deepEqual(posts.slice(0, 2).map(post => post.scheduledAt), ['2026-10-03T23:00:00-07:00', '2026-10-06T07:00:00-07:00']);
  assert.equal(duePosts(posts, Date.parse('2026-10-04T05:00:00Z'), Date.parse('2026-10-03T20:00:00Z')).length, 0);
});

test('El Zonte keeps its id (at most one El Zonte note) and moved from Oct 8, 11 PM to Sun Oct 11, 10 AM', () => {
  const elZonte = posts.find(post => post.id === EL_ZONTE);
  assert.equal(elZonte.scheduledAt, '2026-10-11T10:00:00-07:00');
  assert.equal(elZonte.title, 'El Zonte at Dawn');
  assert.equal(elZonte.imageUrl, 'https://tjm.art/gallery-images/el-zonte-at-dawn-2026.jpg');
  assert.match(elZonte.text, /^Before dawn at the Punta El Zonte hostel/);
  assert.ok(elZonte.text.endsWith('original and prints:'));
  assert.equal(elZonte.productUrl, '/paintings/painting-shoreline-at-dusk/');
  assert.ok(!posts.some(post => post.scheduledAt.startsWith('2026-10-08')));
});

test('Moonrise Over the Cascades keeps its id and Oct 24 slot, with the renamed text, new image and one product link', () => {
  const moonrise = posts.find(post => post.id === 'campaign-moonrise-north-cascades-2026-10-24');
  assert.equal(moonrise.scheduledAt, '2026-10-24T10:00:00-07:00');
  assert.equal(moonrise.text, 'Moonrise Over the Cascades. Dark firs, a mountain lake, and a road of moonlight across the water. Watercolor pastel, 12 × 23 in. The original is available, $500, and prints start at $35: https://tjm.art/paintings/painting-moonlit-water/');
  assert.equal(moonrise.imageUrl, 'https://tjm.art/gallery-images/moonrise-over-the-cascades.jpg');
  assert.equal(eventContent(moonrise), `${moonrise.text}\n\n${moonrise.imageUrl}`);
});

test('testimonial request goes out Fri Oct 16 at noon PT with the exact copy, the three-El-Zonte room photo and its link once', () => {
  const post = posts.find(entry => entry.id === 'campaign-testimonial-request-2026-10-16');
  assert.equal(post.scheduledAt, '2026-10-16T12:00:00-07:00');
  assert.equal(pacific(Date.parse(post.scheduledAt)), '2026-10-16 12:00');
  assert.equal(post.text, "Have one of my paintings at home? I'd love to hear about it. Share a testimonial with photos, or a short selfie video of you in front of your painting talking about it. If I approve it, I'll thank you with a personal code for a print of mine at cost: https://tjm.art/testimonials/#share");
  assert.equal(post.imageUrl, 'https://tjm.art/product-media/el-zonte/room-1-1600.jpg');
  assert.equal(post.productUrl, '/testimonials/');
  const content = eventContent(post);
  assert.equal(content, `${post.text}\n\n${post.imageUrl}`);
  assert.equal(content.match(/https:\/\/tjm\.art\/testimonials\//g).length, 1);
});

test('after deploy: published entries never repeat and nothing publishes before its slot', () => {
  const activatedAt = Date.parse('2026-10-03T20:00:00Z');
  const delivered = new Set([...PUBLISHED, testPost.id]);
  for (const now of ['2026-10-08T12:00:00-07:00', '2026-10-08T23:05:00-07:00', '2026-10-11T09:59:59-07:00'])
    assert.deepEqual(pendingPosts(posts, testPost, Date.parse(now), activatedAt, delivered), [], now);
  for (const post of posts.slice(2)) {
    const at = Date.parse(post.scheduledAt);
    const sent = new Set([...delivered, ...posts.slice(2).filter(entry => Date.parse(entry.scheduledAt) < at).map(entry => entry.id)]);
    assert.deepEqual(duePosts(posts, at - 1, activatedAt, sent), [], `${post.id} early`);
    assert.deepEqual(duePosts(posts, at, activatedAt, sent).map(entry => entry.id), [post.id]);
  }
});

test('Layers of Sound goes out Tue Oct 27 at 10 AM PT with the poster, and Honeybadger prints stay at 7 AM', () => {
  const post = posts.find(entry => entry.id === 'campaign-layers-of-sound-live-looping-2026-10-27');
  assert.equal(post.scheduledAt, '2026-10-27T10:00:00-07:00');
  assert.equal(pacific(Date.parse(post.scheduledAt)), '2026-10-27 10:00');
  assert.equal(post.title, 'Layers of Sound: My Live Looping Guitar Setup');
  assert.equal(post.text, "Most of my days go to watercolor. Lately I've been building layers the same way on guitar: live looping with a Ditto X4, an HX Stomp XL, and an EV-30.\n\nWrote up the setup, the sound, and a lesson with my teacher Chris Flanders.");
  assert.equal(post.imageUrl, 'https://img.tjm.art/blog/live-looping-guitar/live-looping-guitar-poster.jpg');
  assert.equal(post.productUrl, '/blog/live-looping-guitar/');
  assert.equal(post.xText, `${post.text} https://tjm.art/blog/live-looping-guitar/`);
  const content = eventContent(post);
  assert.equal(content, `${post.text}\n\nhttps://tjm.art/blog/live-looping-guitar/\n\n${post.imageUrl}`);
  assert.equal(content.match(/https:\/\/tjm\.art\/blog\/live-looping-guitar\//g).length, 1);
  const honeybadger = posts.find(entry => entry.id === 'campaign-honeybadger-prints-2026-10-27');
  assert.equal(honeybadger.scheduledAt, '2026-10-27T07:00:00-07:00');
  assert.equal(honeybadger.imageUrl, 'https://tjm.art/gallery-images/honeybadger-and-cub.jpeg');
});

test('Walk My 206 Paintings in 3D goes out Wed Nov 4 at 7:05 PM PT with the hex wall and one blog link', () => {
  const post = posts.find(entry => entry.id === 'campaign-walk-my-paintings-3d-gallery-2026-11-04');
  assert.equal(post.scheduledAt, '2026-11-04T19:05:00-08:00');
  assert.equal(pacific(Date.parse(post.scheduledAt)), '2026-11-04 19:05');
  assert.equal(post.title, 'Walk My 206 Paintings in 3D');
  assert.equal(post.text, "I set up a 3D gallery where you walk all 206 of my current paintings, hung at true size in lit rooms.\n\nCourtyards. Murals. Dad's side gallery. Buy Scanner, soup thermos, gravity gun, glitter cannon. Pillar of light to check out. Pay with Bitcoin.\n\nAlso https://tjm.art/play");
  assert.equal(post.imageUrl, 'https://img.tjm.art/social/gallery-3d-nov-4-2026/02-hex-wall.png');
  assert.equal(post.productUrl, '/blog/walk-my-paintings-3d-gallery/');
  assert.equal(post.xText, "I set up a 3D gallery where you walk all 206 of my current paintings, hung at true size in lit rooms.\n\nCourtyards. Murals. Dad's side gallery. Buy Scanner, soup thermos, gravity gun, glitter cannon. Pillar of light to check out. Pay with Bitcoin.\n\nhttps://tjm.art/blog/walk-my-paintings-3d-gallery/");
  const content = eventContent(post);
  assert.equal(content, `${post.text}\n\nhttps://tjm.art/blog/walk-my-paintings-3d-gallery/\n\n${post.imageUrl}`);
  assert.equal(content.match(/https:\/\/tjm\.art\/blog\/walk-my-paintings-3d-gallery\//g).length, 1);
  assert.equal(content.match(/https:\/\/tjm\.art\/play/g).length, 1);
});

test('Doc Holliday goes out Wed Nov 11 at 7:15 PM PT with one blog link', () => {
  const post = posts.find(entry => entry.id === 'campaign-halloween-doc-holliday-2026-11-11');
  assert.equal(post.scheduledAt, '2026-11-11T19:15:00-08:00');
  assert.equal(pacific(Date.parse(post.scheduledAt)), '2026-11-11 19:15');
  assert.equal(post.title, 'I Shaved My Beard to Be Doc Holliday');
  assert.equal(post.imageUrl, 'https://tjm.art/blog/halloween-doc-holliday/media/doc-holliday-tin-cup-closeup.jpg');
  assert.equal(post.productUrl, '/blog/halloween-doc-holliday/');
  assert.equal(post.xText.endsWith('https://tjm.art/blog/halloween-doc-holliday/'), true);
  const content = eventContent(post);
  assert.equal(content, `${post.text}\n\nhttps://tjm.art/blog/halloween-doc-holliday/\n\n${post.imageUrl}`);
  const link = 'https://tjm.art/blog/halloween-doc-holliday/';
  assert.equal(content.split(/\s+/).filter(word => word.replace(/[.,:;)]+$/, '') === link).length, 1);
});

test('notes use tjm.art links and images, no X handles, and no duplicated link', () => {
  for (const post of posts) {
    assert.match(post.imageUrl, /^https:\/\/(?:img\.)?tjm\.art\/[^\s]+\.(jpe?g|webp|png)$/);
    assert.match(post.productUrl, /^\/[a-z0-9/-]+\/$/);
    const content = eventContent(post);
    assert.ok(!/vermillionaurora\.com/.test(content), post.id);
    assert.ok(!/(^|\s)@\w/.test(post.text), `${post.id} has an X handle`);
    const link = `https://tjm.art${post.productUrl}`;
    assert.equal(content.split(/\s+/).filter(word => { const bare = word.replace(/[.,:;)]+$/, ''); return bare === link || bare.startsWith(`${link}#`); }).length, 1, `${post.id} link once`);
    assert.ok(content.endsWith(post.imageUrl));
  }
});

test('only due, not-yet-sent posts after activation are selected', () => {
  const selected = duePosts(fixture, Date.parse('2026-10-09T12:00:00Z'), Date.parse('2026-10-03'), new Set(['early']));
  assert.deepEqual(selected.map(post => post.id), ['due']);
});

test('activation skips campaign items whose scheduled time has passed', () => {
  const activation = Date.parse('2026-10-10');
  assert.deepEqual(duePosts(fixture, activation, activation), []);
});

test('single test is independent of campaign dates and stops after its receipt', () => {
  const now = Date.parse('2026-10-03T20:00:00Z');
  assert.deepEqual(pendingPosts(posts, testPost, now, now).map(post => post.id), [testPost.id]);
  assert.deepEqual(pendingPosts(posts, testPost, now + 300000, now, new Set([testPost.id])), []);
});

test('campaign event content includes its product link and image after the story', () => {
  const content = eventContent(posts[0]);
  assert.ok(content.includes('https://tjm.art/paintings/warszawska-syrenka/'));
  assert.ok(content.endsWith(posts[0].imageUrl));
});

test('test note includes painting link, Nostr attribution and image', () => {
  const content = eventContent(testPost);
  assert.match(content, /test post/);
  assert.ok(content.includes('/paintings/warszawska-syrenka/'));
  assert.match(content, /utm_source=nostr/);
  assert.ok(content.endsWith(testPost.imageUrl));
  assert.equal(scheduledSeconds(fixture[0]), Math.floor(Date.parse(fixture[0].scheduledAt) / 1000));
});

test('backfill: 63 missing X posts plus Guitar Sketch II, Guitar Sketch III, Travel Guitar Sketch, The Patterns That Pattern Us and the Travel Guitar Sketch updated cut, oldest first, ids unique', () => {
  assert.equal(backfill.length, 68);
  assert.equal(new Set(allPosts.map(post => post.id)).size, allPosts.length);
  assert.ok(backfill.every(post => post.id.startsWith('backfill-')));
  const times = backfill.map(post => Date.parse(post.scheduledAt));
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
  const gs = backfill.at(-5);
  assert.equal(gs.id, 'backfill-guitar-sketch-ii-2026-12-15');
  assert.equal(gs.text, "Guitar Sketch II. That's me on guitar, with my paintings coming alive between the shots: a flamenco guitarist, Bell Rock in Sedona, a Mayan Warrior, and a sunset over the Twelve Apostles. Watercolor, a little psychedelia, and the music. More of my paintings at tjm.art/paintings/\n\nhttps://img.tjm.art/video/guitar-sketch-ii/guitar-sketch-ii-1080p.mp4");
  const gs3 = backfill.at(-4);
  assert.equal(gs3.id, 'backfill-guitar-sketch-iii-2026-12-16');
  assert.equal(gs3.text, "Guitar Sketch III. A short improvisation, and my painting Sunrise in El Zonte coming to life on the wall behind me.\n\nhttps://tjm.art/paintings/sunrise-in-el-zonte-large/\n\n₿ preferred\n\nhttps://img.tjm.art/video/guitar-sketch-iii/guitar-sketch-iii-v3-1080p.mp4");
  const tgs = backfill.at(-3);
  assert.equal(tgs.id, 'backfill-travel-guitar-sketch-2026-12-21');
  assert.equal(tgs.text, "Travel Guitar Sketch. A short painting sketch on my road rig, my tiny Washburn Backpacker travel guitar, with my painting Hope, the Vermillion Aurora coming alive on the wall behind me.\n\nhttps://tjm.art/blog/travel-guitar-sketch/\n\n₿ preferred\n\nhttps://img.tjm.art/video/travel-guitar-sketch/travel-guitar-sketch-16x9.mp4");
  const ptpu = backfill.at(-2);
  assert.equal(ptpu.id, 'backfill-patterns-that-pattern-us-2026-12-21');
  assert.equal(ptpu.text, "\"The Patterns That Pattern Us\": a 4-ft steel double helix of laser-cut ambigrams, designed in 2008.\n\nBodies are made of genes, and patterned by them. Our souls are patterned by our memes. MEME or SOUL from one side; GENE or BODY from the other, like DNA base pairs.\n\nAnother layer: read three rungs at a time, in triplet codons like DNA, the ambigrams spell the formula of a helix: xt=cost,yt=sint,zt=t. A helix built from a message spelling the equation of a helix.\n\nThe full story, with an interactive 3D viewer you can turn yourself to watch one word become another:\n\nhttps://tjm.art/blog/the-patterns-that-pattern-us/\n\n₿ preferred");
  assert.equal(ptpu.imageUrl, 'https://img.tjm.art/blog/the-patterns-that-pattern-us/social.jpg');
  const v2 = backfill.at(-1);
  assert.equal(v2.id, 'backfill-travel-guitar-sketch-v2-2026-12-22');
  assert.equal(v2.text, "Updated cut of Travel Guitar Sketch, with cleaner smoke-mask transitions and a softer, steadier cymatic background. Played on my tiny Washburn Backpacker travel guitar, with my painting Hope, the Vermillion Aurora coming alive on the wall behind me. https://tjm.art/blog/travel-guitar-sketch/\n\nhttps://img.tjm.art/blog/travel-guitar-sketch/travel_guitar_sketch_smoke_mask_v2.mp4");
});

test('backfill: entries dated before activation are due, older campaign entries are not, and delivered ones never repeat', () => {
  const activatedAt = Date.parse('2026-10-03T20:00:00Z');
  const now = Date.parse('2026-12-16T00:00:00Z');
  const due = duePosts(allPosts, now, activatedAt, new Set(posts.map(post => post.id)));
  assert.equal(due.length, 64);
  assert.equal(due[0].id, backfill[0].id);
  assert.equal(duePosts(allPosts, now, activatedAt, new Set(allPosts.map(post => post.id))).length, 0);
  assert.deepEqual(duePosts([{ id: 'campaign-old', scheduledAt: '2026-03-13T14:03:33-07:00' }], now, activatedAt), []);
});

test('backfill: no X handles or t.co links, links are https, and music posts carry no Bitcoin line', () => {
  for (const post of backfill) {
    const content = eventContent(post);
    assert.ok(!/(^|\s)@\w/.test(content), post.id + ' handle');
    assert.ok(!/t\.co\//.test(content), post.id + ' t.co');
    assert.ok(!/Brekkie \(Brekkie\)/.test(content), post.id);
    assert.ok(content.trim().length > 0, post.id);
    for (const url of content.match(/https?:\/\/\S+/g) || []) assert.ok(/^https:\/\//.test(url) || /^http:\/\/(www\.)?tjm\.art/.test(url), post.id + ' ' + url);
  }
  const music = backfill.filter(post => /blues|Irish|Wild Rover|Molly Malone|loop|dubstep|sound:|Sunshine|Guitar Sketch|open mic|Russell Leone|fifths|Psychedelic|vibes/i.test(post.title));
  assert.ok(music.length >= 8, String(music.length));
  for (const post of music) assert.ok(!/₿|Bitcoin/.test(post.text) || /painting/i.test(post.text), post.id + ' music bitcoin line');
});
