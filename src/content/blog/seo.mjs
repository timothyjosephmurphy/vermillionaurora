// Favicons, skip link, and BlogPosting JSON-LD shared by the static build and
// the Worker-rendered stories. No Node imports: the website Worker loads this file.
export const text = (value) => String(value || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
export const attr = (tag, name) => tag.match(new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, 'i'))?.[2] ?? '';

const decode = value => text(String(value))
  .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
  .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
  .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

export function blogPostingScript(html, canonical) {
  if (/"@type"\s*:\s*"BlogPosting"/.test(html)) return '';
  const headline = decode(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '');
  const description = decode(attr(html.match(/<meta\b(?=[^>]*\bname=["']description["'])[^>]*>/i)?.[0] || '', 'content'));
  const published = attr(html.match(/<meta\b(?=[^>]*\bproperty=["']article:published_time["'])[^>]*>/i)?.[0] || '', 'content')
    || attr(html.match(/<time\b[^>]*>/i)?.[0] || '', 'datetime');
  const modified = attr(html.match(/<meta\b(?=[^>]*\bproperty=["']article:modified_time["'])[^>]*>/i)?.[0] || '', 'content');
  const image = attr(html.match(/<meta\b(?=[^>]*\bproperty=["']og:image["'])[^>]*>/i)?.[0] || '', 'content');
  if (!headline || !description || !published || !image || !canonical) return '';
  const data = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline,
    description,
    datePublished: published,
    ...(modified ? { dateModified: modified } : {}),
    image,
    author: { '@type': 'Person', name: 'TJ Murphy', url: 'https://tjm.art/about/' },
    publisher: { '@type': 'Organization', name: 'Vermillion Aurora Productions', url: 'https://tjm.art/' },
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
  };
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

const ICON_VERSION = '2';
const ICONS = `<link rel="icon" href="/favicon.ico?v=${ICON_VERSION}" sizes="any"><link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=${ICON_VERSION}"><link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png?v=${ICON_VERSION}"><link rel="apple-touch-icon" href="/apple-touch-icon.png?v=${ICON_VERSION}"><link rel="manifest" href="/site.webmanifest?v=${ICON_VERSION}">`;
const SKIP_STYLE = '<style>.skip-link{position:absolute;left:12px;top:12px;z-index:100;padding:10px 14px;background:#1d1a17;color:#fff;border-radius:8px;text-decoration:none;font-size:.85rem;font-weight:600;transform:translateY(-160%)}.skip-link:focus,.skip-link:focus-visible{transform:translateY(0);outline:3px solid #8c4d39;outline-offset:3px}</style>';

export function polish(html) {
  let next = html;
  const hasIcon = /<link\b[^>]*\brel=["'](?:shortcut )?icon["']/i.test(next);
  const hasManifest = /<link\b[^>]*\brel=["']manifest["']/i.test(next);
  if (!hasIcon) {
    const icons = hasManifest ? ICONS.replace(/<link rel="manifest" href="\/site\.webmanifest\?v=\d+">/, '') : ICONS;
    next = next.replace(/<\/head>/i, `${icons}</head>`);
  }
  if (!/<main\b/i.test(next)) return next;
  const skip = next.match(/<a\b[^>]*class=["'][^"']*\bskip-link\b[^"']*["'][^>]*>/i)?.[0];
  const mainTag = next.match(/<main\b[^>]*>/i)[0];
  const mainId = attr(mainTag, 'id');
  if (!skip) {
    const id = mainId || 'main-content';
    if (!mainId) next = next.replace(mainTag, mainTag.replace(/^<main\b/i, `<main id="${id}" tabindex="-1"`));
    if (!/\/site-header\.css/.test(next)) next = next.replace(/<\/head>/i, `${SKIP_STYLE}</head>`);
    return next.replace(/(<body\b[^>]*>)/i, `$1<a class="skip-link" href="#${id}">Skip to content</a>`);
  }
  const target = (attr(skip, 'href').match(/^#(.+)$/) || [])[1];
  if (!target || new RegExp(`\\bid=["']${target}["']`).test(next)) return next;
  if (mainId) return next.replace(skip, skip.replace(/href=["']#[^"']*["']/, `href="#${mainId}"`));
  return next.replace(mainTag, mainTag.replace(/^<main\b/i, `<main id="${target}" tabindex="-1"`));
}

