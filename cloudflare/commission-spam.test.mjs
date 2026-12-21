import test from 'node:test';
import assert from 'node:assert/strict';
import {commissionTextIsSpam} from './commission-spam.mjs';
import {commissionForm} from './commission-form.mjs';

const SAMPLES = ['baiulus', 'tactus', 'deludo', 'arceo', 'xiphias', 'ab', 'sunt', 'deporto', 'certus', 'spoliatio'];

const HUMANS = [
  ['16x20', '16x20 watercolor portrait of my dog'],
  ['24x36', '24x36 Seattle skyline painting'],
  ['small', 'small landscape gift for mom'],
  ['12 × 15 in', 'Hello, I’d like to commission a Portrait 1 face, 12 × 15 in.\n\n'],
  ['7.5 × 12 in', 'Package: Portrait 1 face, 7.5 × 12 in — $100\n\nA small landscape gift for mom, with the dog in the foreground.'],
  ['', 'Hello, I’m interested in purchasing Hope for $1,200.\n\n'],
  ['', 'Hello, I would like a shipping quote. Bitcoin is welcome.'],
  ['18x24', 'Reference photo of my dog: https://photos.example.com/dog.jpg'],
  ['11x14', 'in color, a portrait of my aunt'],
];

test('lorem tokens, copied fields, gibberish and link dumps are spam', () => {
  for (const word of SAMPLES) {
    assert.equal(commissionTextIsSpam({size: word, description: word}), true, word);
    assert.equal(commissionTextIsSpam({size: '16x20', description: word}), true, word);
    assert.equal(commissionTextIsSpam({size: word, description: '16x20 watercolor portrait of my dog'}), true, word);
    assert.equal(commissionTextIsSpam({description: `Package: Custom / other\n\n${word}`}), true, word);
  }
  assert.equal(commissionTextIsSpam({size: 'please paint my dog', description: 'Please paint my dog.'}), true);
  assert.equal(commissionTextIsSpam({description: 'lorem ipsum dolor sit amet'}), true);
  assert.equal(commissionTextIsSpam({description: 'xqzplmnb'}), true);
  assert.equal(commissionTextIsSpam({description: 'asdfasdf qwertyuiop'}), true);
  assert.equal(commissionTextIsSpam({size: 'b7k2m9qx4r', description: 'a portrait of my dog'}), true);
  assert.equal(commissionTextIsSpam({description: 'http://spam.test/a http://spam.test/b http://spam.test/c'}), true);
  assert.equal(commissionTextIsSpam({description: 'click here http://spam.test/a http://spam.test/b'}), true);
});

test('short human commission notes are not spam', () => {
  for (const [size, description] of HUMANS) {
    assert.equal(commissionTextIsSpam({size, description}), false, description);
  }
  assert.equal(commissionTextIsSpam({size: '16x20', description: '16x20'}), false);
  assert.equal(commissionTextIsSpam({size: '12 × 15 in', description: '12 x 15 in'}), false);
  assert.equal(commissionTextIsSpam({size: 'please paint my dog', description: '16x20 watercolor portrait of my dog'}), false);
});

function submission({size = '', description, name = 'Ana Lopez', email = 'patron@example.com', file = false}) {
  const form = new FormData();
  form.set('name', name);
  form.set('email', email);
  form.set('size', size);
  form.set('description', description);
  if (file) form.set('referenceImage', new File(['private bytes'], 'dog.jpg', {type: 'image/jpeg'}));
  return new Request('https://worker.test/', {method: 'POST', headers: {Origin: 'https://tjm.art'}, body: form});
}

function env() {
  const runs = [];
  const uploads = {puts: 0, async put() { this.puts++; }, async delete() {}};
  return {
    runs,
    uploads,
    COMMISSION_AUTOREPLY: 'true',
    GOOGLE_CLIENT_ID: 'id',
    GOOGLE_CLIENT_SECRET: 'secret',
    GOOGLE_REFRESH_TOKEN: 'refresh',
    COMMISSION_UPLOADS: uploads,
    CATALOG_DB: {prepare: sql => ({run: async () => runs.push(sql), bind: (...values) => ({run: async () => runs.push([sql, values])})})},
  };
}

function subject(mime) {
  const encoded = mime.match(/Subject: =\?UTF-8\?B\?([^?]+)\?=/);
  return encoded ? Buffer.from(encoded[1], 'base64').toString('utf8') : '';
}

test('spam samples are dropped with no auto-reply, no inbox mail and no saved inquiry', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(String(url));
    return Response.json({access_token: 'mock', id: 'mock-message'});
  });
  const box = env();
  const dropped = [
    ...SAMPLES.map(word => ({size: word, description: word, name: 'Reese Okuneva'})),
    {size: 'tactus', description: 'tactus', name: 'Otho Ernser'},
    {size: 'please paint my dog', description: 'Please paint my dog.'},
    {size: '', description: 'xqzplmnb qwertyuiop'},
    {size: '', description: 'http://spam.test/a http://spam.test/b http://spam.test/c'},
    {size: 'baiulus', description: 'Package: Custom / other\n\nbaiulus', file: true},
  ];
  for (const fields of dropped) {
    const response = await commissionForm(submission(fields), box);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {success: true});
  }
  assert.equal(calls.length, 0);
  assert.equal(box.runs.length, 0);
  assert.equal(box.uploads.puts, 0);
});

test('short human inquiries still email TJ and send the auto-reply', async t => {
  const sent = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url).includes('/token')) return Response.json({access_token: 'mock'});
    sent.push(Buffer.from(JSON.parse(options.body).raw, 'base64url').toString());
    return Response.json({id: 'mock-message'});
  });
  const inquiries = [
    ['16x20', '16x20 watercolor portrait of my dog', 'Ana Lopez'],
    ['24x36', '24x36 Seattle skyline painting', 'Sam Lee'],
    ['small', 'small landscape gift for mom', 'Reese Okuneva'],
  ];
  for (const [size, description, name] of inquiries) {
    sent.length = 0;
    const response = await commissionForm(submission({size, description, name}), env());
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.match(body.reference, /^TJM-\d{6}-[0-9A-F]{4}$/);
    const note = sent.find(mime => mime.startsWith('From: Vermillion Aurora'));
    const reply = sent.find(mime => /^To: patron@example.com$/m.test(mime));
    assert.ok(note && /New commission request/.test(note), description);
    assert.ok(reply, description);
    assert.match(subject(reply), new RegExp(`^I got your message \\(${body.reference}\\)$`));
    assert.match(reply, new RegExp(body.reference));
    assert.equal(sent.length, 2);
  }
});
