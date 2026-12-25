// HTML for a D1 story, and the pieces merged into the static index, feeds, and sitemap.
import { renderArticle } from '../src/content/blog/shell.mjs';
import { logStyle } from '../src/content/blog/styles.mjs';
import { blogPostingScript, polish } from '../src/content/blog/seo.mjs';
import { IMAGE_ORIGIN } from './blog-images.mjs';
import { hasH1Heading, MODEL_STYLE, MODEL_VIEWER_SCRIPT, TABLE_STYLE, renderMarkdown, storyHasModel, storyHasTable } from './blog-markdown.mjs';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function formatDate(iso) {
  const match = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return '';
  const month = MONTHS[Number(match[2]) - 1];
  if (!month) return '';
  return `${month} ${Number(match[3])}, ${match[1]}`;
}

function bustUrl(key, bust) {
  if (!key) return '';
  return `${IMAGE_ORIGIN}/${key}${bust ? `?v=${encodeURIComponent(bust)}` : ''}`;
}

export function renderStory(post, photos, { noindex = false } = {}) {
  const slug = post.slug;
  const url = `https://tjm.art/blog/${slug}/`;
  const bust = post.updated_at || '';
  const social = bustUrl(post.social_key, bust);
  const day = post.published_on || String(post.updated_at || '').slice(0, 10);
  const modified = String(post.updated_at || '').slice(0, 10);
  const description = post.summary || post.title;
  const body = renderMarkdown(post.body_md, photos, { cacheBust: bust, slug });
  const hasModel = storyHasModel(body);
  const hasTable = storyHasTable(body);
  const head = [
    `<title>${esc(post.title)} | TJ Murphy</title>`,
    `<meta name="description" content="${esc(description)}">`,
    noindex ? '<meta name="robots" content="noindex">' : '',
    `<link rel="canonical" href="${url}">`,
    '<meta property="og:type" content="article">',
    '<meta property="og:site_name" content="TJ Murphy">',
    `<meta property="og:title" content="${esc(post.title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${url}">`,
    social ? `<meta property="og:image" content="${esc(social)}">` : '',
    social ? '<meta property="og:image:width" content="1200">' : '',
    social ? '<meta property="og:image:height" content="630">' : '',
    post.card_alt ? `<meta property="og:image:alt" content="${esc(post.card_alt)}">` : '',
    day ? `<meta property="article:published_time" content="${esc(day)}">` : '',
    modified && modified !== day ? `<meta property="article:modified_time" content="${esc(modified)}">` : '',
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${esc(post.title)}">`,
    `<meta name="twitter:description" content="${esc(description)}">`,
    social ? `<meta name="twitter:image" content="${esc(social)}">` : '',
    '<meta name="theme-color" content="#fff">',
    '<link href="/fonts/fonts.css" rel="stylesheet">',
    hasModel ? MODEL_VIEWER_SCRIPT : '',
  ].filter(Boolean).join('\n  ');
  const between = `\n  <header class="hero">\n    <h1>${esc(post.title)}</h1>\n    <p class="byline">By TJ Murphy · <time datetime="${esc(day)}">${esc(formatDate(day))}</time></p>\n  </header>\n  `;
  const html = renderArticle({
    headMeta: head + '\n  ',
    headRest: '\n',
    between,
    main: `\n    ${body}\n    {{signup}}\n  `,
    afterFooter: '\n',
  }, logStyle + (hasModel ? MODEL_STYLE : '') + (hasTable ? TABLE_STYLE : ''));
  const polished = polish(html);
  const ld = noindex ? '' : blogPostingScript(polished, url);
  return ld ? polished.replace(/<\/head>/i, `${ld}</head>`) : polished;
}

export function publishProblems(post, photos) {
  const problems = [];
  if (!post.title || !String(post.title).trim()) problems.push('A title is required.');
  if (!post.summary || !String(post.summary).trim()) problems.push('A summary is required.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(post.published_on || '')) problems.push('A date is required.');
  if (hasH1Heading(post.body_md)) problems.push('Put the title in the title field, not a # heading in the story.');
  if (!post.card_key) problems.push('Choose a card image.');
  if (!post.social_key) problems.push('The share image is missing. Mark a photo as the card image again.');
  const page = renderStory(post, photos);
  const titles = page.match(/<h1\b/gi) || [];
  if (titles.length !== 1) problems.push('The story needs exactly one title.');
  // A story whose only media is an embedded video counts as having media.
  if (!/<(img|video)\b/i.test(page)) problems.push('Add at least one photo in the story.');
  if (/<img\b[^>]*\salt=""/.test(page)) problems.push('Every photo needs alt text.');
  return problems;
}

export function cardHtml(post) {
  const src = bustUrl(post.card_key, post.updated_at);
  const alt = post.card_alt || post.title;
  return `<article class="journal-entry" data-static-story>
          <header>
            <h2><a href="/blog/${esc(post.slug)}/">${esc(post.title)}</a></h2>
            <time datetime="${esc(post.published_on)}">${esc(formatDate(post.published_on))}</time>
          </header>
          <div class="journal-card-image">
            <img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">
          </div>
          <div class="journal-copy">
            <p>${esc(post.summary)}</p>
            <p class="journal-more">Read the story →</p>
          </div>
        </article>`;
}

const ARTICLE = /<article\b[^>]*\bdata-static-story\b[^>]*>[\s\S]*?<\/article>/g;

function blockDate(html) {
  return html.match(/<time\b[^>]*datetime="([^"]+)"/i)?.[1] || '';
}

function blockHref(html) {
  return html.match(/href="(\/blog\/[a-z0-9-]+\/)"/)?.[1] || '';
}

// Keeps the hand-ordered static cards. Inserts each published story by date.
export function mergeIndexHtml(html, posts) {
  const blocks = [...String(html || '').matchAll(ARTICLE)].map(match => ({
    date: blockDate(match[0]),
    href: blockHref(match[0]),
    html: match[0],
  }));
  const known = new Set(blocks.map(block => block.href));
  const extras = (posts || []).filter(post => post.status === 'published' && !known.has(`/blog/${post.slug}/`)).map(post => ({
    date: post.published_on || '',
    href: `/blog/${post.slug}/`,
    html: cardHtml(post),
  }));
  const all = blocks.map(block => ({ ...block }));
  for (const extra of extras) {
    const index = all.findIndex(block => (block.date || '') <= extra.date);
    if (index < 0) all.push(extra);
    else all.splice(index, 0, extra);
  }
  if (!blocks.length) {
    return String(html || '').replace(/(<section id="journal-entries"[^>]*>)/i, `$1\n${all.map(block => block.html).join('\n')}\n`);
  }
  const start = html.indexOf(blocks[0].html);
  const last = blocks[blocks.length - 1].html;
  const end = html.indexOf(last) + last.length;
  return html.slice(0, start) + all.map(block => block.html).join('\n') + html.slice(end);
}

export function storiesFromIndex(html) {
  const stories = [];
  for (const block of String(html || '').split('data-static-story').slice(1)) {
    const href = block.match(/href="(\/blog\/[a-z0-9-]+\/)"/)?.[1];
    const title = block.match(/<h2>\s*<a\b[^>]*>([\s\S]*?)<\/a>/i)?.[1];
    const datetime = block.match(/<time\b[^>]*datetime="([^"]+)"/i)?.[1];
    const summary = block.match(/class="journal-copy"[\s\S]*?<p>([\s\S]*?)<\/p>/i)?.[1];
    if (!href || !title || !datetime) continue;
    stories.push({ href, title: decode(title), summary: decode(summary || title), datetime });
  }
  return stories;
}

const decode = value => String(value || '')
  .replace(/<[^>]+>/g, '')
  .replace(/&rsquo;|&#8217;|&#x2019;/gi, '’')
  .replace(/&ldquo;|&#8220;|&#x201C;/gi, '“')
  .replace(/&rdquo;|&#8221;|&#x201D;/gi, '”')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'")
  .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
  .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
  .replace(/\s+/g, ' ')
  .trim();
const xml = value => decode(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function feedXml(stories, kind) {
  const items = stories || [];
  if (kind === 'atom') {
    const updated = items[0]?.datetime ? `${items[0].datetime}T00:00:00Z` : new Date().toISOString();
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<feed xmlns="http://www.w3.org/2005/Atom">',
      '<title>Stories from the Studio</title>',
      '<link href="https://tjm.art/blog/" rel="alternate"/>',
      '<link href="https://tjm.art/blog/atom.xml" rel="self"/>',
      '<id>https://tjm.art/blog/</id>',
      `<updated>${updated}</updated>`,
      ...items.map(story => [
        '<entry>',
        `<title>${xml(story.title)}</title>`,
        `<link href="https://tjm.art${story.href}"/>`,
        `<id>https://tjm.art${story.href}</id>`,
        `<updated>${story.datetime}T00:00:00Z</updated>`,
        `<summary>${xml(story.summary)}</summary>`,
        '</entry>',
      ].join('')),
      '</feed>',
      '',
    ].join('\n');
  }
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    '<channel>',
    '<title>Stories from the Studio</title>',
    '<link>https://tjm.art/blog/</link>',
    '<description>Notes about the paintings, travels and people behind the work of TJ Murphy.</description>',
    ...items.map(story => [
      '<item>',
      `<title>${xml(story.title)}</title>`,
      `<link>https://tjm.art${story.href}</link>`,
      `<guid>https://tjm.art${story.href}</guid>`,
      `<pubDate>${new Date(`${story.datetime}T00:00:00Z`).toUTCString()}</pubDate>`,
      `<description>${xml(story.summary)}</description>`,
      '</item>',
    ].join('')),
    '</channel>',
    '</rss>',
    '',
  ].join('\n');
}

export function mergeSitemap(xmlText, posts) {
  const have = new Set([...String(xmlText || '').matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]));
  const lines = [];
  for (const post of posts || []) {
    if (post.status && post.status !== 'published') continue;
    const loc = `https://tjm.art/blog/${post.slug}/`;
    if (have.has(loc)) continue;
    const lastmod = String(post.updated_at || post.published_on || '').slice(0, 10);
    lines.push(`  <url><loc>${loc}</loc><lastmod>${lastmod}</lastmod></url>`);
  }
  if (!lines.length || !xmlText.includes('</urlset>')) return xmlText;
  return xmlText.replace('</urlset>', `${lines.join('\n')}\n</urlset>`);
}
