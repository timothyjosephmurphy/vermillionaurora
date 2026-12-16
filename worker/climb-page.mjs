// HTML shell for /climb/ and for a shared plan. Crawlers read the tags here;
// the phone UI is /climb/app.js, which is a static asset.
import { shareSentence } from './climb-store.mjs';

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

export function publicOrigin(url) {
  const host = url.hostname.toLowerCase();
  if (host === 'tjm.art' || host === 'www.tjm.art') return 'https://tjm.art';
  if (host === 'localhost' || host === '127.0.0.1') return url.origin;
  if (/^[a-z0-9.-]+\.workers\.dev$/.test(host)) return url.origin;
  return 'https://tjm.art';
}

function peopleBlurb(plan) {
  const names = (plan.people || []).map(person => person.name).filter(Boolean);
  if (names.length === 0) return "Who's in?";
  if (names.length === 1) return `${names[0]} is in.`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are in.`;
  return `${names.slice(0, -1).join(', ')}, and ${names.at(-1)} are in.`;
}

export function climbDocument({ origin, plan = null, missing = false, unavailable = false }) {
  const share = plan?.shareText || (plan ? shareSentence(plan.people?.[0]?.name || 'Someone', plan.place, plan.day, plan.time) : '');
  const title = plan ? `${share} | TJ Murphy` : unavailable ? 'Climbing crew is unavailable | TJ Murphy' : missing ? 'This climb was removed | TJ Murphy' : 'Climbing crew | TJ Murphy';
  const heading = plan ? share : unavailable ? 'The crew list is unavailable right now' : missing ? 'This climb was removed' : 'Climbing crew';
  const description = plan ? peopleBlurb(plan) : unavailable ? 'Try again in a minute.' : "Who's going, and a light log of what the crew climbed.";
  const pageUrl = plan ? `${origin}/climb/p/${plan.id}` : `${origin}/climb/`;
  const image = 'https://tjm.art/brand/tj-murphy-share.jpg';
  const planAttr = plan ? ` data-plan="${escapeHtml(plan.id)}"` : missing ? ' data-missing="1"' : '';
  const e = escapeHtml;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${e(title)}</title>
<meta name="description" content="${e(description)}">
<link rel="canonical" href="${e(pageUrl)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="TJ Murphy">
<meta property="og:title" content="${e(plan ? share : 'Climbing crew')}">
<meta property="og:description" content="${e(description)}">
<meta property="og:url" content="${e(pageUrl)}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="630">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="TJ Murphy">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${e(plan ? share : 'Climbing crew')}">
<meta name="twitter:description" content="${e(description)}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="TJ Murphy">
<link rel="icon" href="/favicon.ico">
<link href="/fonts/fonts.css" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">
<link rel="stylesheet" href="/site-header.css">
<link rel="stylesheet" href="/climb/climb.css">
</head>
<body class="climb-page">
<a class="skip-link" href="#main-content">Skip to content</a>
<div class="page-shell">
<header class="site-header">
  <div class="container header-inner">
    <a href="/" class="brand" aria-label="TJ Murphy — Vermillion Aurora Productions home">
      <img class="brand-mark" src="/brand/tj-murphy-logo-52.webp" srcset="/brand/tj-murphy-logo-104.webp 2x" width="52" height="60" alt="">
      <span>TJ Murphy<br><small>Vermillion Aurora Productions</small></span>
    </a>
    <a class="climb-paintings" href="/">Paintings</a>
  </div>
</header>
<main id="main-content" class="climb">
  <div id="climb-root"${planAttr}>
    <p class="eyebrow dark">Climbing crew</p>
    <h1>${e(heading)}</h1>
    <p class="climb-lede">${e(description)}</p>
    <p>Loading the crew…</p>
  </div>
</main>
<footer class="site-footer">
  <div class="container footer-inner climb-foot">
    <p class="footer-brand">TJ Murphy</p>
    <a href="/">Vermillion Aurora</a>
  </div>
</footer>
</div>
<noscript><p class="climb-noscript">Joining a session or logging a climb needs JavaScript. The plan above is still the one that was shared.</p></noscript>
<script src="/climb/app.js" defer></script>
</body>
</html>`;
}
