// The blog index mixes hand-written stories with notes from the Nostr publisher.
// A note that announces a story already on the index is the same post, so it is
// left off the index. The story card stays.

const FEED_URL = 'https://vermillion-nostr-publisher.timothyjosephmurphy.workers.dev/blog';
const BLOG_HOSTS = new Set(['tjm.art', 'vermillionaurora.com']);
const CAMPAIGN_ID = /^campaign-(.+)-\d{4}-\d{2}-\d{2}$/;

// Single-painting social posts with a short description, left off the blog index
// so the blog keeps the longer stories (TJ, Dec 17, 2026). The notes stay on
// Nostr and X; only this page skips them. Remove an id to show that card again.
export const HIDDEN_PAINTING_CARD_IDS = new Set([
  'backfill-x-2132540740651614255',
  'backfill-x-2132646667815961058',
  'backfill-x-2132902359814595071',
  'backfill-x-2131922618093568394',
  'backfill-x-2132177603972788706',
  'backfill-x-2132285158543757730',
  'backfill-x-2131559537756795170',
  'backfill-x-2131817006512902379',
  'backfill-x-2131091317946003585',
  'backfill-x-2131196627780042904',
  'backfill-x-2131453514832347373',
  'backfill-x-2130729871412269133',
  'backfill-x-2130835558008025190',
  'backfill-x-2130368192899911692',
  'backfill-x-2130473589971333468',
  'backfill-x-2129746565061357730',
  'backfill-x-2130005061736517952',
  'backfill-x-2130111408087912570',
  'backfill-x-2129385072998465922',
  'backfill-x-2129643043930189854',
  'backfill-x-2128933810712596501',
  'backfill-x-2129021615643980032',
  'backfill-x-2129280512438981101',
  'backfill-x-2118041860417475058',
  'backfill-x-2118404503426744764',
  'backfill-x-2118766885680394340',
  'backfill-x-2117317212881010715',
  'backfill-x-2117679478503616782',
  'backfill-x-2116214884044013740',
  'backfill-x-2116576783982043149',
  'backfill-x-2115490161572135136',
  'backfill-x-2115852265227485645',
  'backfill-x-2113677718952759602',
  'backfill-x-2114402302425444621',
  'backfill-x-2112590445922377865',
  'backfill-x-2112953169068044726',
  'backfill-x-2057597914176995781',
  'campaign-berlin-el-salvador-sign-2026-11-07',
  'campaign-sunrise-rainier-eagle-2026-11-03',
  'campaign-maui-sunset-kihei-2026-10-31',
  'campaign-honeybadger-prints-2026-10-27',
  'campaign-moonrise-north-cascades-2026-10-24',
  'campaign-coined-in-watercolor-poster-2026-10-22',
  'campaign-friends-club-mural-2026-10-20',
  'campaign-dorian-nakamoto-2026-10-17',
  'campaign-cormorant-mural-2026-10-15',
  'launch-sunrise-el-zonte-bitcoin-beach-2026-10-08',
  'launch-honeybadger-cub-2026-10-06',
  'launch-warszawska-syrenka-2026-10-03',
]);

export function blogSlugFromUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  let url;
  try {
    url = new URL(raw, 'https://tjm.art');
  } catch {
    return '';
  }
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  if (!BLOG_HOSTS.has(host)) return '';
  const match = url.pathname.match(/^\/blog\/([a-z0-9-]+)\/?$/i);
  return match ? match[1].toLowerCase() : '';
}

function blogSlugsInText(value) {
  const slugs = [];
  const text = String(value || '');
  for (const match of text.matchAll(/https?:\/\/(?:www\.)?(?:tjm\.art|vermillionaurora\.com)\/blog\/([a-z0-9-]+)\/?/gi)) {
    slugs.push(match[1].toLowerCase());
  }
  return slugs;
}

export function campaignSlug(id) {
  const match = String(id || '').match(CAMPAIGN_ID);
  return match ? match[1] : '';
}

function storySlugs(staticStories) {
  const slugs = new Set();
  for (const story of staticStories || []) {
    if (story?.slug) slugs.add(String(story.slug).toLowerCase());
    const hrefs = story?.hrefs || (story?.href ? [story.href] : []);
    for (const href of hrefs) {
      const slug = blogSlugFromUrl(href);
      if (slug) slugs.add(slug);
    }
  }
  return slugs;
}

// A note announces an indexed story when its content or link points at that
// story's tjm.art/blog/<slug> URL, or when its campaign id is campaign-<slug>-date.
export function nostrPostAnnouncesStory(post, slugs) {
  const known = slugs instanceof Set ? slugs : new Set(slugs || []);
  if (!known.size || !post) return false;
  for (const field of [post.productUrl, post.link, post.url]) {
    const slug = blogSlugFromUrl(field);
    if (slug && known.has(slug)) return true;
  }
  for (const field of [post.text, post.xText, post.facebookText, post.instagramText, post.content]) {
    for (const slug of blogSlugsInText(field)) {
      if (known.has(slug)) return true;
    }
  }
  const slug = campaignSlug(post.id);
  return Boolean(slug && known.has(slug));
}

export function dedupeNostrAnnouncements(posts, slugs) {
  return (Array.isArray(posts) ? posts : []).filter(post => !nostrPostAnnouncesStory(post, slugs));
}

// Newest first. Static story cards stay; announcing notes and hidden painting cards are omitted.
export function mergeJournalEntries(staticStories, nostrPosts) {
  const stories = staticStories || [];
  const incoming = dedupeNostrAnnouncements(nostrPosts, storySlugs(stories))
    .filter(post => !HIDDEN_PAINTING_CARD_IDS.has(post?.id));
  return [
    ...stories.map(story => ({ story, time: Date.parse(story.datetime || '') || 0 })),
    ...incoming.map(post => ({ post, time: Date.parse(post.publishedAt) || 0 })),
  ].sort((a, b) => b.time - a.time);
}

const NOSTR_HOST = /(^|\.)(?:njump\.me|primal\.net|nostr\.band|snort\.social)$/;

function storyHref(post) {
  for (const field of [post.productUrl, post.link, post.url]) {
    const slug = blogSlugFromUrl(field);
    if (slug) return `/blog/${slug}/`;
  }
  for (const field of [post.text, post.content, post.xText, post.facebookText, post.instagramText]) {
    const slug = blogSlugsInText(field)[0];
    if (slug) return `/blog/${slug}/`;
  }
  return '';
}

// One destination for a feed card: the story when the note points at one,
// otherwise the on-site page. Nostr note URLs are not card links.
export function journalCardHref(post) {
  const story = storyHref(post || {});
  if (story) return story;
  const product = String(post?.productUrl || '').trim();
  if (!product) return '';
  let url;
  try {
    url = new URL(product, 'https://tjm.art');
  } catch {
    return product.startsWith('/') ? product : '';
  }
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  if (url.protocol === 'nostr:' || NOSTR_HOST.test(host)) return '';
  if (product.startsWith('/') || BLOG_HOSTS.has(host)) return `${url.pathname}${url.search}${url.hash}`;
  return '';
}

function makeEntry(post) {
  const article = document.createElement('article');
  article.className = 'journal-entry';
  const header = document.createElement('header');
  const title = document.createElement('h2');
  const href = journalCardHref(post);
  if (href) {
    const titleLink = document.createElement('a');
    titleLink.href = href;
    titleLink.textContent = post.title;
    title.append(titleLink);
  } else {
    title.textContent = post.title;
  }
  const date = document.createElement('time');
  date.dateTime = post.publishedAt;
  date.textContent = new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(new Date(post.publishedAt));
  header.append(title, date);
  const imageWrap = document.createElement('div');
  imageWrap.className = 'journal-card-image';
  const image = document.createElement('img');
  image.src = post.imageUrl;
  image.alt = post.title;
  image.loading = 'lazy';
  image.decoding = 'async';
  imageWrap.append(image);
  const story = document.createElement('div');
  story.className = 'journal-copy';
  const firstParagraph = (String(post.text || '').split(/\n\s*\n/).find(Boolean) || '').trim();
  const summary = document.createElement('p');
  summary.textContent = firstParagraph.length > 180 ? firstParagraph.slice(0, 177).replace(/\s+\S*$/, '') + '…' : firstParagraph;
  story.append(summary);
  article.append(header, imageWrap, story);
  return article;
}

export function startJournalFeed() {
  const statusNode = document.getElementById('journal-status');
  const entriesNode = document.getElementById('journal-entries');
  if (!statusNode || !entriesNode) return;
  fetch(FEED_URL, { headers: { Accept: 'application/json' } })
    .then(response => {
      if (!response.ok) throw new Error('feed unavailable');
      return response.json();
    })
    .then(data => {
      const stories = Array.isArray(data.posts) ? data.posts : [];
      const staticStories = Array.from(entriesNode.querySelectorAll('[data-static-story]')).map(node => ({
        node,
        hrefs: [...node.querySelectorAll('a[href]')].map(anchor => anchor.getAttribute('href')),
        datetime: node.querySelector('time')?.getAttribute('datetime') || '',
      }));
      const merged = mergeJournalEntries(staticStories, stories);
      entriesNode.replaceChildren(...merged.map(entry => entry.story ? entry.story.node : makeEntry(entry.post)));
      statusNode.textContent = stories.length || staticStories.length ? '' : 'New stories are on the way. Please check back soon.';
    })
    .catch(() => {
      statusNode.textContent = entriesNode.querySelector('[data-static-story]') ? '' : 'The story feed is temporarily unavailable. Please check back shortly.';
    });
}
