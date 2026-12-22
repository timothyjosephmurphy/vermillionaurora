// Homepage hero: cycle TJ's animated paintings full-bleed behind the copy.
// Two muted <video> layers crossfade; the next clip preloads shortly before the cut.
// prefers-reduced-motion keeps the static poster and never starts playback.
(() => {
  const box = document.querySelector('.hero-slideshow');
  if (!box) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let clips = [];
  try { clips = JSON.parse(box.dataset.heroClips || '[]'); } catch {}
  const poster = box.querySelector('.hero-poster');
  const layers = [...box.querySelectorAll('.hero-video')];
  if (clips.length < 1 || layers.length < 2) return;

  const FADE_MS = 1200;
  const FADE_BUFFER_S = 0.5;
  const PRELOAD_REMAINING_S = 3;
  let at = 0, front = 0, fading = false, timer = null, raf = 0;

  const clipAt = i => clips[(i + clips.length) % clips.length];
  const sourcesMatch = (video, clip) => video.dataset.clip === clip.id;
  const fadeLeadS = () => FADE_MS / 1000 + FADE_BUFFER_S;

  function arm(video) {
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
  }

  function setClip(video, clip) {
    if (sourcesMatch(video, clip) && video.querySelector('source')) return;
    // Never swap sources on a visible layer: load() clears the current frame.
    if (Number(getComputedStyle(video).opacity) > 0.02) return;
    video.pause();
    video.removeAttribute('src');
    video.replaceChildren();
    const webm = document.createElement('source');
    webm.src = clip.webm;
    webm.type = 'video/webm';
    const mp4 = document.createElement('source');
    mp4.src = clip.mp4;
    mp4.type = 'video/mp4';
    video.append(webm, mp4);
    video.poster = clip.poster;
    video.dataset.clip = clip.id;
    video.preload = 'auto';
    video.load();
  }

  function play(video) {
    arm(video);
    const attempt = video.play();
    if (attempt && typeof attempt.catch === 'function') attempt.catch(() => {});
  }

  function showPosterOnly() {
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    fading = false;
    box.classList.remove('is-playing');
    layers.forEach(video => {
      video.pause();
      video.removeAttribute('autoplay');
      video.classList.remove('is-active');
      video.style.zIndex = '';
      video.style.transition = '';
    });
    if (poster) poster.style.opacity = '';
  }

  function markPlaying() {
    if (!motion.matches) box.classList.add('is-playing');
  }

  function preloadNext() {
    if (motion.matches || clips.length < 2 || fading) return;
    setClip(layers[1 - front], clipAt(at + 1));
  }

  function whenPainted(video, done) {
    let finished = false;
    const finish = () => { if (finished) return; finished = true; done(); };
    const afterPlaying = () => {
      if (typeof video.requestVideoFrameCallback === 'function') {
        video.requestVideoFrameCallback(() => finish());
        setTimeout(finish, 280);
      } else {
        finish();
      }
    };
    if (!video.paused && video.readyState >= 2) return afterPlaying();
    video.addEventListener('playing', afterPlaying, {once: true});
    setTimeout(() => { if (!finished && video.readyState >= 2) afterPlaying(); }, 900);
  }

  function hideOutgoing(outgoing, incoming) {
    outgoing.style.transition = 'none';
    outgoing.classList.remove('is-active');
    outgoing.pause();
    outgoing.style.zIndex = '1';
    incoming.style.zIndex = '2';
    outgoing.offsetWidth;
    outgoing.style.transition = '';
  }

  function advance() {
    if (fading || motion.matches || document.hidden || clips.length < 2) return;
    fading = true;
    const next = (at + 1) % clips.length;
    const incoming = layers[1 - front];
    const outgoing = layers[front];
    setClip(incoming, clipAt(next));
    play(incoming);
    whenPainted(incoming, () => {
      if (motion.matches) { fading = false; return showPosterOnly(); }
      incoming.style.zIndex = '2';
      outgoing.style.zIndex = '1';
      incoming.classList.add('is-active');
      front = 1 - front;
      at = next;
      clearTimeout(timer);
      let settled = false;
      const settle = () => {
        if (settled) return;
        settled = true;
        incoming.removeEventListener('transitionend', onFadeEnd);
        hideOutgoing(outgoing, incoming);
        fading = false;
        preloadNext();
      };
      const onFadeEnd = event => {
        if (event.target !== incoming || (event.propertyName && event.propertyName !== 'opacity')) return;
        settle();
      };
      incoming.addEventListener('transitionend', onFadeEnd);
      timer = setTimeout(settle, FADE_MS + 80);
    });
  }

  function maybeAdvance(video) {
    if (video !== layers[front] || fading || motion.matches || document.hidden) return;
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;
    const remaining = duration - video.currentTime;
    if (remaining <= PRELOAD_REMAINING_S) preloadNext();
    if (remaining <= fadeLeadS()) advance();
  }

  function onTime(event) { maybeAdvance(event.currentTarget); }

  function tick() {
    maybeAdvance(layers[front]);
    raf = requestAnimationFrame(tick);
  }

  function start() {
    if (motion.matches) return showPosterOnly();
    const active = layers[front];
    setClip(active, clipAt(at));
    active.classList.add('is-active');
    play(active);
    preloadNext();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  }

  layers.forEach(video => {
    arm(video);
    video.addEventListener('playing', markPlaying);
    video.addEventListener('timeupdate', onTime);
    video.addEventListener('ended', () => {
      if (video !== layers[front] || fading) return;
      advance();
    });
    video.addEventListener('error', () => {
      if (video !== layers[front] || clips.length < 2) return;
      clips.splice(at, 1);
      if (!clips.length) return showPosterOnly();
      at %= clips.length;
      fading = false;
      start();
    });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) layers.forEach(video => video.pause());
    else if (!motion.matches) play(layers[front]);
  });
  motion.addEventListener?.('change', () => { if (motion.matches) showPosterOnly(); else start(); });

  if (motion.matches) showPosterOnly();
  else start();
})();
