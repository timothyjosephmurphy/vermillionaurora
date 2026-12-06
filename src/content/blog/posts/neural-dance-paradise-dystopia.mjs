export const post = {
  slug: 'neural-dance-paradise-dystopia',
  headMeta: `<title>Neural Dance at Paradise Dystopia | TJ Murphy</title>
  <meta name="description" content="I brought Neural Dance, a painting that dances to the music in the room, to a Hi/Ed party at Skylight Warehouse in Vancouver. Video, photos, and how it was built.">
  <link rel="canonical" href="https://tjm.art/blog/neural-dance-paradise-dystopia/">
  <link rel="preconnect" href="https://img.tjm.art" crossorigin>
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="TJ Murphy">
  <meta property="og:title" content="Neural Dance at Paradise Dystopia">
  <meta property="og:description" content="I brought Neural Dance, a painting that dances to the music in the room, to a Hi/Ed party at Skylight Warehouse in Vancouver. Video, photos, and how it was built.">
  <meta property="og:url" content="https://tjm.art/blog/neural-dance-paradise-dystopia/">
  <meta property="og:image" content="https://img.tjm.art/blog/neural-dance-paradise-dystopia/og-neural-dance-paradise-dystopia.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="The Neural Dance painting on an easel in a warehouse lounge, with projected dancer figures on it and magenta and teal light on the cinderblock wall">
  <meta property="article:published_time" content="2026-12-06">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="Neural Dance at Paradise Dystopia">
  <meta name="twitter:description" content="I brought Neural Dance, a painting that dances to the music in the room, to a Hi/Ed party at Skylight Warehouse in Vancouver. Video, photos, and how it was built.">
  <meta name="twitter:image" content="https://img.tjm.art/blog/neural-dance-paradise-dystopia/og-neural-dance-paradise-dystopia.jpg">
  <meta name="theme-color" content="#ffffff">
  <link href="/fonts/fonts.css" rel="stylesheet">
  `,
  css: `
    :root{--paper:#fff;--ink:#2c2924;--muted:#6f685e;--red:#9c3e32;--line:#d8cfc2;--gold:#c5a46d}
    *{box-sizing:border-box}
    html{background:#fff}
    body{margin:0;color:var(--ink);font:16px/1.78 Inter,system-ui,sans-serif;background:#fff}
    a{color:inherit}
    .topbar{max-width:1200px;margin:auto;padding:24px clamp(20px,5vw,68px);display:flex;justify-content:space-between;align-items:center;gap:12px;border-bottom:1px solid var(--line);font-size:.77rem;letter-spacing:.12em;text-transform:uppercase}
    .topbar a{text-decoration:none}.brand{font-weight:600;color:var(--red)}
    .hero{max-width:1000px;margin:auto;padding:clamp(56px,9vw,112px) 24px 56px;text-align:center}
    h1,h2{font-family:"Cormorant Garamond",Georgia,serif}
    h1{font-size:clamp(2.5rem,6vw,5rem);font-weight:500;line-height:.98;letter-spacing:-.035em;max-width:900px;margin:0 auto 26px}
    .byline{color:var(--muted);font-size:.78rem;letter-spacing:.09em;text-transform:uppercase;margin:0}
    .article{max-width:808px;padding:0 24px 100px;margin:auto}
    h2{font-size:clamp(2.2rem,5vw,3.4rem);line-height:1;font-weight:500;margin:64px 0 22px;letter-spacing:-.02em}
    p{margin:0 0 1.25em}
    .article p a{color:var(--red);text-underline-offset:3px}
    figure.photo{margin:36px 0;background:#f2f2f2}
    figure.photo img{display:block;width:100%;height:auto}
    figure.photo video{display:block;width:100%;height:auto;aspect-ratio:16/9;background:#000}
    figure.photo.portrait img{width:auto;max-width:100%;max-height:82vh;margin:auto}
    footer{border-top:1px solid var(--line);max-width:1200px;margin:auto;padding:28px 24px 42px;display:flex;justify-content:space-between;gap:16px;color:var(--muted);font-size:.78rem}
    @media(max-width:700px){.topbar{padding:17px 20px}.hero{padding:56px 20px 40px}.article{padding:0 19px 66px}figure.photo{margin:28px -19px}footer{padding:22px 20px;flex-direction:column}}
    figure.single{margin:32px auto;max-width:640px;text-align:center}
    figure.single.small{max-width:480px}
    figure.single img,figure.single video{display:block;margin:auto;max-width:100%;max-height:60vh;width:auto;height:auto;object-fit:contain;background:#f2f2f2;cursor:zoom-in}
    figure.single video{background:#000;cursor:default}
    figure.single.video.small{max-width:400px}
    figcaption{font-size:.82rem;line-height:1.45;color:var(--muted);margin-top:8px;text-align:left}
    .thumbs{display:grid;gap:12px;margin:32px 0;grid-template-columns:repeat(3,1fr)}
    .thumbs.n2{grid-template-columns:repeat(2,minmax(0,240px));justify-content:center}
    .thumbs.n4{grid-template-columns:repeat(4,1fr)}
    .thumbs .cell{margin:0}
    .thumbs img{display:block;width:100%;height:240px;object-position:50% 25%;object-fit:cover;border-radius:4px;cursor:zoom-in;background:#f2f2f2}
    .thumbs figcaption{font-size:.74rem}
    #lb{position:fixed;inset:0;background:rgba(20,18,15,.92);display:none;align-items:center;justify-content:center;flex-direction:column;z-index:99;padding:24px;cursor:zoom-out}
    #lb.on{display:flex}
    #lb img{max-width:92vw;max-height:82vh;object-fit:contain}
    #lb p{color:#eee;font-size:.85rem;max-width:760px;margin:12px 0 0;text-align:center}
    @media(max-width:700px){.thumbs,.thumbs.n4{grid-template-columns:repeat(2,1fr)}.thumbs img{height:200px}figure.single{margin:26px auto}}
    @media print{figure,.thumbs .cell{break-inside:avoid}h2{break-after:avoid}#lb{display:none!important}}
      figure.single.small img{max-width:min(100%,480px)}
    .credit{font-size:.8rem;color:var(--muted);text-align:center;margin:-14px 0 28px}
    .credit a{color:var(--red)}
    blockquote{margin:28px 0;padding:6px 0 6px 22px;border-left:3px solid var(--gold);font-family:"Cormorant Garamond",Georgia,serif;font-size:1.45rem;line-height:1.45}
    figure.side{float:right;width:220px;max-width:40%;margin:6px 0 16px 28px}
    figure.side img{display:block;width:100%;height:auto;max-height:60vh;object-fit:contain;cursor:zoom-in;background:#f2f2f2;border-radius:4px}
    figure.single,.thumbs,h2{clear:both}
    @media(max-width:700px){figure.side{float:none;width:auto;max-width:200px;margin:24px auto}}
        .article ol{padding-left:1.3em;margin:0 0 1.25em}.article li{margin:0 0 1em}.article li strong{font-weight:600}
    .pay{margin:40px 0;padding:20px 24px;border:1px solid var(--gold);border-left:4px solid var(--gold);background:#faf7f1;font-size:1.08rem;line-height:1.5}
    .pay a{color:var(--red);text-underline-offset:3px}.pay strong{font-weight:600;letter-spacing:.01em}
    `,
  headRest: `
  <style>
    html,body{background:#fff}
  </style>
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"BlogPosting","headline":"Neural Dance at Paradise Dystopia","description":"I brought Neural Dance, a painting that dances to the music in the room, to a Hi/Ed party at Skylight Warehouse in Vancouver. Video, photos, and how it was built.","datePublished":"2026-12-06","image":"https://img.tjm.art/blog/neural-dance-paradise-dystopia/og-neural-dance-paradise-dystopia.jpg","author":{"@type":"Person","name":"TJ Murphy","url":"https://tjm.art/about/"},"publisher":{"@type":"Organization","name":"Vermillion Aurora Productions","url":"https://tjm.art/"},"mainEntityOfPage":{"@type":"WebPage","@id":"https://tjm.art/blog/neural-dance-paradise-dystopia/"}}</script>
`,
  between: `
  <header class="hero">
    <h1>Neural Dance at Paradise Dystopia</h1>
    <p class="byline">By TJ Murphy · <time datetime="2026-12-06">December 6, 2026</time></p>
  </header>
  `,
  main: `
    <p>On the night of Friday, November 27, I set up Neural Dance at Paradise Dystopia: FREE STATE, a party put on by <a href="https://www.instagram.com/hi.ed.crew/" target="_blank" rel="noopener">Hi/Ed</a> at Skylight Warehouse in Vancouver. It ran in a lounge off the main floor until after three in the morning.</p>
    <figure class="photo"><img loading="eager" decoding="async" src="https://img.tjm.art/blog/neural-dance-paradise-dystopia/warehouse-setup-960.webp" srcset="https://img.tjm.art/blog/neural-dance-paradise-dystopia/warehouse-setup-480.webp 480w, https://img.tjm.art/blog/neural-dance-paradise-dystopia/warehouse-setup-960.webp 960w, https://img.tjm.art/blog/neural-dance-paradise-dystopia/warehouse-setup-1600.webp 1600w" sizes="(max-width: 800px) 100vw, 760px" width="1600" height="1200" alt="Neural Dance set up in magenta light: a painting on an easel with projected dancer figures on it, a projector mounted on a boom above, plants around the easel"><figcaption>Neural Dance in the lounge at Skylight Warehouse: the painting on an easel, the projector on a boom above it.</figcaption></figure>
    <p>Neural Dance is a painting that dances to the room. A phone listens to the music and splits it into kick, bass, snare, and hi-hat. A projector above the easel puts simulated dancers on the painted floor, and each figure follows a different part of the sound. A sheet of dancer silhouettes hung from the easel.</p>
    <p>I set it against a cinderblock wall, with plants around the easel and a disco ball turning overhead. You could see the dance floor from there. The room stayed in magenta and blue for most of the night.</p>
    <figure class="photo video"><video controls playsinline preload="metadata" width="1920" height="1080" style="width:100%" poster="https://img.tjm.art/blog/neural-dance-paradise-dystopia/warehouse-clip-poster.jpg" src="https://img.tjm.art/blog/neural-dance-paradise-dystopia/warehouse-clip.mp4" aria-label="The Neural Dance painting at the warehouse party: dancer figures moving across the painting while the wall behind it shifts from magenta to green to teal"></video><figcaption>The painting at about 3:25 in the morning. Two clips, 17 seconds, with the sound of the room.</figcaption></figure>
    <p>The figures are packed across the painting, bright against its dark ground, while the wall behind keeps shifting from magenta to green to teal. I filmed this late, after three, and the sound in the clip is the room as it was.</p>
    <p class="pay"><a href="https://tjm.art/gallery/available/">Originals and prints</a> are on tjm.art. <strong>₿ preferred.</strong></p>
    <h2>Where it came from</h2>
    <p>Neural Dance began as a mural at Friends Club in Lillooet, BC. Guests picked a hand-cut dancer sticker and set it on the painted floor, and I wanted that crowd to move. The first working version was a single web page I put together in mid-September. Since then I have rebuilt it into what was on the easel at Paradise Dystopia, directing the code with Grok Bot the way I would direct a painting.</p>
    <figure class="photo"><img loading="lazy" decoding="async" src="https://img.tjm.art/blog/neural-dance-paradise-dystopia/sim-early-rings-960.webp" srcset="https://img.tjm.art/blog/neural-dance-paradise-dystopia/sim-early-rings-480.webp 480w, https://img.tjm.art/blog/neural-dance-paradise-dystopia/sim-early-rings-960.webp 960w, https://img.tjm.art/blog/neural-dance-paradise-dystopia/sim-early-rings-1330.webp 1330w" sizes="(max-width: 800px) 100vw, 760px" width="1330" height="715" alt="A pull-down projector screen showing yellow pulse rings on a white circular grid"><figcaption>An early projector test on November 9: rings and pulses on a pull-down screen.</figcaption></figure>
    <figure class="photo"><img loading="lazy" decoding="async" src="https://img.tjm.art/blog/neural-dance-paradise-dystopia/sim-crowd-24-960.webp" srcset="https://img.tjm.art/blog/neural-dance-paradise-dystopia/sim-crowd-24-480.webp 480w, https://img.tjm.art/blog/neural-dance-paradise-dystopia/sim-crowd-24-960.webp 960w, https://img.tjm.art/blog/neural-dance-paradise-dystopia/sim-crowd-24-1280.webp 1280w" sizes="(max-width: 800px) 100vw, 760px" width="1280" height="720" alt="A ring of twenty-four translucent simulated dancers on a dark floor, with four close-ups labeled kick, bass, mid, and high"><figcaption>A simulation of twenty-four dancers. The four close-ups follow kick, bass, mid, and high.</figcaption></figure>
    <figure class="photo"><img loading="lazy" decoding="async" src="https://img.tjm.art/blog/neural-dance-paradise-dystopia/sim-side-energy-960.webp" srcset="https://img.tjm.art/blog/neural-dance-paradise-dystopia/sim-side-energy-480.webp 480w, https://img.tjm.art/blog/neural-dance-paradise-dystopia/sim-side-energy-960.webp 960w, https://img.tjm.art/blog/neural-dance-paradise-dystopia/sim-side-energy-1280.webp 1280w" sizes="(max-width: 800px) 100vw, 760px" width="1280" height="720" alt="Three side views of a simulated dancer, with a glowing skeleton and colored energy along the body"><figcaption>A side view from the simulator, with energy running through one body.</figcaption></figure>
    <figure class="photo"><img loading="lazy" decoding="async" src="https://img.tjm.art/blog/neural-dance-paradise-dystopia/sim-on-painting-960.webp" srcset="https://img.tjm.art/blog/neural-dance-paradise-dystopia/sim-on-painting-480.webp 480w, https://img.tjm.art/blog/neural-dance-paradise-dystopia/sim-on-painting-960.webp 960w, https://img.tjm.art/blog/neural-dance-paradise-dystopia/sim-on-painting-1280.webp 1280w" sizes="(max-width: 800px) 100vw, 760px" width="1280" height="800" alt="The Paradise Dystopia painting on a studio wall, with glowing simulated dancers on the painting and on the wall around the frame"><figcaption>Simulated dancers projected over the painting in the studio.</figcaption></figure>
    <h2>Open source</h2>
    <p>The engine is open source under the MIT license: <a href="https://github.com/timothyjosephmurphy/neural-dance-engine" target="_blank" rel="noopener">github.com/timothyjosephmurphy/neural-dance-engine</a>. The live version is at <a href="https://tjm.art/neural-dance/">tjm.art/neural-dance</a>.</p>
    <p>The idea behind all of it is simple. I move to the beat, the people next to me pick it up, and they pass it along. It took a mural, a few hundred stickers, and a lot of code to get that onto a wall. Watching it run beside a real dance floor, in a room I did not control, is what I had been building toward.</p>
    <!-- Studio notes signup (studio-tracker #89); same signup form as /about/ -->
    {{signup}}
  `,
  afterFooter: ``,
};
