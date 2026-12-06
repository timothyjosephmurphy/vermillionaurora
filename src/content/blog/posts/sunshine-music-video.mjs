export const post = {
  slug: 'sunshine-music-video',
  headMeta: `<title>Sunshine, Painted: A Music Video for Russell Leone&apos;s Song | TJ Murphy</title>
  <meta name="description" content="Russell Leone&apos;s song Sunshine, with me on bass, turned into a music video in my watercolor and pastel palette, with the sound of the song pulsing in the background.">
  <link rel="canonical" href="https://tjm.art/blog/sunshine-music-video/">
  <link rel="preconnect" href="https://img.tjm.art" crossorigin>
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="TJ Murphy">
  <meta property="og:title" content="Sunshine, Painted: A Music Video for Russell Leone&apos;s Song">
  <meta property="og:description" content="Russell Leone&apos;s song Sunshine, with me on bass, turned into a music video in my watercolor and pastel palette, with the sound of the song pulsing in the background.">
  <meta property="og:url" content="https://tjm.art/blog/sunshine-music-video/">
  <meta property="og:image" content="https://img.tjm.art/blog/sunshine-music-video/og-sunshine-music-video.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Russell Leone on acoustic guitar, restyled as a watercolor and pastel painting, from the Sunshine music video">
  <meta property="article:published_time" content="2026-12-04">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="Sunshine, Painted: A Music Video for Russell Leone&apos;s Song">
  <meta name="twitter:description" content="Russell Leone&apos;s song Sunshine, with me on bass, turned into a music video in my watercolor and pastel palette, with the sound of the song pulsing in the background.">
  <meta name="twitter:image" content="https://img.tjm.art/blog/sunshine-music-video/og-sunshine-music-video.jpg">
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
    `,
  headRest: `
  <style>
    html,body{background:#fff}
  </style>
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"BlogPosting","headline":"Sunshine, Painted: A Music Video for Russell Leone's Song","description":"Russell Leone's song Sunshine, with me on bass, turned into a music video in my watercolor and pastel palette, with the sound of the song pulsing in the background.","datePublished":"2026-12-04","image":"https://img.tjm.art/blog/sunshine-music-video/og-sunshine-music-video.jpg","author":{"@type":"Person","name":"TJ Murphy","url":"https://tjm.art/about/"},"publisher":{"@type":"Organization","name":"Vermillion Aurora Productions","url":"https://tjm.art/"},"mainEntityOfPage":{"@type":"WebPage","@id":"https://tjm.art/blog/sunshine-music-video/"}}</script>
`,
  between: `
  <header class="hero">
    <h1>Sunshine, Painted: A Music Video for Russell Leone&apos;s Song</h1>
    <p class="byline">By TJ Murphy · <time datetime="2026-12-04">December 4, 2026</time></p>
  </header>
  `,
  main: `
    <p>I made a music video for &ldquo;Sunshine,&rdquo; a song by my friend Russell Leone. He sings and plays acoustic guitar, I play bass, and everything you see has been pushed toward the way I paint.</p>
    <figure class="photo video">
      <video controls playsinline preload="metadata" width="1920" height="1080" style="width:100%" poster="https://img.tjm.art/video/sunshine/sunshine-cut2-poster.jpg" src="https://img.tjm.art/video/sunshine/sunshine-cut2-1080p.mp4" aria-label="Sunshine, a music video. Russell Leone on acoustic guitar and vocals, TJ Murphy on electric bass, restyled as a watercolor and pastel painting."></video>
      <figcaption>&ldquo;Sunshine,&rdquo; by Russell Leone. Russell on acoustic guitar and vocals, me on electric bass. Video restyled in my watercolor and pastel palette.</figcaption>
    </figure>
    <p>Russell and I have been playing together since we met at Denny Blaine beach in Seattle. He fronts the Buffalo band <a href="https://www.youtube.com/@colorcult3095" target="_blank" rel="noopener">Color Cult</a> on guitar and vocals, and &ldquo;Sunshine&rdquo; is one of his songs. I first wrote about playing it in <a href="/blog/jamming-with-russell-leone/">Gasoline and Sunshine</a>. This is a different take, with a lot more done to it.</p>
    <p>To me it&#x27;s a song about sunshine and coming home. When we play it, it feels like home. That&#x27;s the mood I wanted in the picture: warm, a little romantic, hopeful.</p>
    <h2>Why paint it</h2>
    <p>I paint in watercolor and pastel. Loose washes, pigment blooms, paper showing through, and a lot of dusk colors: coral, teal, sienna. A phone video of two guys playing is honest, but it doesn&#x27;t look like how the song feels. I wanted it to look like one of my paintings that had started to move.</p>
    <h2>How it was made</h2>
    <p>It&#x27;s several tools stacked on one take, so here is what each one did.</p>
    <ol>
      <li><strong>The take.</strong> One performance on my iPhone, one fixed camera. Russell is on the left with the acoustic, I&#x27;m in the right foreground with the bass. The audio is the phone&#x27;s own recording, and everything else in the video follows it.</li>
      <li><strong>A palette filter.</strong> I built a filter from the colors in my paintings. It remaps the video into my palette, turns detail into soft washes, adds paper grain, blooms color along the edges, and lets the hue drift slowly. It keeps skin tones protected so faces still look like faces. My first pass was too subtle, so I pushed it until it was clearly painted.</li>
      <li><strong>Runway on the key moments.</strong> For four stretches, including the bass break, I used Runway&#x27;s video-to-video model with my paintings as style references. It looks the most like real paint, and it costs about ten credits for every second of video, so I couldn&#x27;t do the whole song. The rest of the performance uses my filter, tuned to sit close to the Runway look. If you watch for it, you can see where they hand off.</li>
      <li><strong>Painted interludes.</strong> I made stills in my style with Runway, Gemini and Midjourney, using my landscapes and portraits as references: the sun over a bay, a road toward a lit window, a boat coming into harbor, two people on a shore. Then I animated them with Runway and Gemini. I ran the same prompts through each tool and picked shot by shot. Midjourney looked most like my hand, and Gemini was the most reliable. The Gemini side of the whole experiment cost about two dollars.</li>
      <li><strong>Cymatics from the real song.</strong> A Chladni plate is a metal plate that vibrates at a set pitch, and sand on it settles into patterns that depend on the frequency. I generated those patterns from the song itself. The pitch content, loudness and note attacks of the recording, frame by frame, shape what you see, so the pulse behind us is the actual track. My first version drew them over the video and they covered faces. In this cut, a person-segmentation model cuts Russell and me out, and the patterns sit behind us, faint and soft, on the wall.</li>
      <li><strong>The edit.</strong> Punch-ins on whoever is leading: Russell when he sings, my bass in the break, his guitar when it takes over. Titles, slow fades, and a short crossfade where the Runway look returns to the filter.</li>
    </ol>
    <div class="thumbs">
        <figure class="cell"><img src="https://img.tjm.art/video/sunshine/stills/still-bay-960.webp" srcset="https://img.tjm.art/video/sunshine/stills/still-bay-480.webp 480w, https://img.tjm.art/video/sunshine/stills/still-bay-960.webp 960w" sizes="(max-width: 700px) 50vw, 260px" width="960" height="540" alt="A watercolor of a small lit house on a rocky bay at sunset, in coral, teal and sienna" loading="eager" fetchpriority="high" decoding="async"><figcaption>Runway: the bay at dusk.</figcaption></figure>
        <figure class="cell"><img src="https://img.tjm.art/video/sunshine/stills/still-road-960.webp" srcset="https://img.tjm.art/video/sunshine/stills/still-road-480.webp 480w, https://img.tjm.art/video/sunshine/stills/still-road-960.webp 960w" sizes="(max-width: 700px) 50vw, 260px" width="960" height="540" alt="A watercolor of a winding road leading toward a lit house above a glowing sea" loading="lazy" decoding="async"><figcaption>Gemini: the road home.</figcaption></figure>
        <figure class="cell"><img src="https://img.tjm.art/video/sunshine/stills/still-shore-960.webp" srcset="https://img.tjm.art/video/sunshine/stills/still-shore-480.webp 480w, https://img.tjm.art/video/sunshine/stills/still-shore-960.webp 960w" sizes="(max-width: 700px) 50vw, 260px" width="960" height="540" alt="A watercolor of two people walking hand in hand along a wet beach at sunset, seen from behind" loading="lazy" decoding="async"><figcaption>Midjourney: the shore.</figcaption></figure>
    </div>
    <p>Three of the painted interludes as stills, before they were animated.</p>
    <p>The tools have limits. My take ends before the song does, so the fade-out comes earlier than it should. Cymatics are strongest on the cream walls in the close-ups and quieter in the wide shot of the room. And a few of the painted interludes match my style better than others.</p>
    <p>The playing is still two friends in a room. Everything added is a way to show how it felt to be in there. I would rather have a video that looks like how the song feels than one that looks like how it was filmed. Thanks, Russell, for the song.</p>
    <p>The paintings behind the palette are at <a href="https://tjm.art/gallery/available/">tjm.art</a>, and you can walk through them in the <a href="https://tjm.art/play/">3D gallery</a>.</p>
    <!-- Studio notes signup (studio-tracker #89); same signup form as /about/ -->
    {{signup}}
  `,
  afterFooter: ``,
};
