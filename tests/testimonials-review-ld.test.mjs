import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {testimonials} from '../src/data/testimonials.mjs';
import {ld, testimonialReviews} from '../src/data/structured-data.mjs';

const CHRIS_POSTER = 'https://img.tjm.art/testimonials/chris-flanders/chris-flanders-portrait-poster.jpg';
const CHRIS_QUOTE = "This beautiful work of art is a portrait TJ painted of me. I love it. It's an excellent likeness and has TJ's unique style and artistic expression, and I love having a one-of-a-kind original in my living room.";

test('testimonials page Review JSON-LD uses Product for itemReviewed', () => {
  const page = readFileSync(new URL('../src/pages/testimonials.astro', import.meta.url), 'utf8');
  assert.match(page, /testimonialReviews\(testimonials\)/);
  assert.match(page, /application\/ld\+json/);
  assert.doesNotMatch(page, /['"]@type['"]\s*:\s*['"]VisualArtwork['"]/);

  const graph = JSON.parse(ld({'@context': 'https://schema.org', '@graph': testimonialReviews(testimonials)}));
  assert.equal(graph['@graph'].length, 1);
  const review = graph['@graph'][0];
  assert.equal(review['@type'], 'Review');
  assert.equal(review.author['@type'], 'Person');
  assert.equal(review.author.name, 'Chris Flanders');
  assert.equal(review.reviewBody, CHRIS_QUOTE);
  assert.equal(review.reviewRating, undefined);
  assert.equal(review.itemReviewed['@type'], 'Product');
  assert.equal(review.itemReviewed.name, 'Portrait commission by TJ Murphy');
  assert.equal(review.itemReviewed.url, 'https://tjm.art/commissions/');
  assert.equal(review.itemReviewed.image, CHRIS_POSTER);
  assert.deepEqual(review.itemReviewed.brand, {'@type': 'Brand', name: 'TJ Murphy'});
  assert.equal(review.itemReviewed.seller['@type'], 'Person');
  assert.equal(review.itemReviewed.seller.name, 'TJ Murphy');
  assert.equal(review.itemReviewed.seller['@id'], 'https://tjm.art/#tj-murphy');
  assert.equal(review.itemReviewed.aggregateRating, undefined);
  assert.equal(review.itemReviewed.offers, undefined);
  assert.doesNotMatch(JSON.stringify(graph), /VisualArtwork|LLC|\bInc\b/);
});

test('later testimonials stay Product and keep their own url, image, author and words', () => {
  const [review] = testimonialReviews([{
    id: '2026-12-ada',
    name: 'Ada Cole',
    quote: 'It hangs by the window.',
    painting: 'Esperanza',
    paintingHref: '/products/esperanza/',
    photo: '/testimonials/images/ada.webp',
    video: {poster: 'https://img.tjm.art/testimonials/ada/poster.jpg'},
  }]);
  assert.equal(review.author.name, 'Ada Cole');
  assert.equal(review.reviewBody, 'It hangs by the window.');
  assert.equal(review.itemReviewed['@type'], 'Product');
  assert.equal(review.itemReviewed.name, 'Esperanza by TJ Murphy');
  assert.equal(review.itemReviewed.url, 'https://tjm.art/products/esperanza/');
  assert.equal(review.itemReviewed.image, 'https://tjm.art/testimonials/images/ada.webp');
  assert.equal(review.itemReviewed.offers, undefined);
  assert.equal(review.itemReviewed.aggregateRating, undefined);

  const [plain] = testimonialReviews([{name: 'A collector', quote: 'Thank you.', painting: ''}]);
  assert.equal(plain.itemReviewed['@type'], 'Product');
  assert.equal(plain.itemReviewed.name, 'Painting by TJ Murphy');
  assert.equal(plain.itemReviewed.url, 'https://tjm.art/testimonials/');
  assert.equal(plain.itemReviewed.image, undefined);

  const [landscape] = testimonialReviews([{name: 'Sam', quote: 'The coast light is right.', painting: 'Landscape commission'}]);
  assert.equal(landscape.itemReviewed['@type'], 'Product');
  assert.equal(landscape.itemReviewed.name, 'Landscape commission by TJ Murphy');
  assert.equal(landscape.itemReviewed.url, 'https://tjm.art/commissions/');
  assert.equal(testimonialReviews([{name: 'Video only', quote: '', painting: 'Portrait commission'}]).length, 0);
});
