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
  const PRELOAD_REMAINING_S = 2.4;
  let at = 0, front = 0, fading = false, timer = null;

  const clipAt = i => clips[(i + clips.length) % clips.length];
  const sourcesMatch = (video, clip) => video.dataset.clip === clip.id;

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
    fading = false;
    box.classList.remove('is-playing');
    layers.forEach(video => {
      video.pause();
      video.removeAttribute('autoplay');
      video.classList.remove('is-active');
      video.style.zIndex = '';
    });
    if (poster) poster.style.opacity = '';
  }

  function markPlaying() {
    if (!motion.matches) box.classList.add('is-playing');
  }

  function preloadNext() {
    if (motion.matches || clips.length < 2) return;
    setClip(layers[1 - front], clipAt(at + 1));
  }

  function whenReady(video, done) {
    if (video.readyState >= 2) return done();
    const ready = () => { video.removeEventListener('canplay', ready); video.removeEventListener('loadeddata', ready); done(); };
    video.addEventListener('canplay', ready);
    video.addEventListener('loadeddata', ready);
  }

  function advance() {
    if (fading || motion.matches || document.hidden || clips.length < 2) return;
    fading = true;
    const next = (at + 1) % clips.length;
    const incoming = layers[1 - front];
    const outgoing = layers[front];
    setClip(incoming, clipAt(next));
    whenReady(incoming, () => {
      if (motion.matches) { fading = false; return showPosterOnly(); }
      play(incoming);
      incoming.style.zIndex = '2';
      outgoing.style.zIndex = '1';
      incoming.classList.add('is-active');
      front = 1 - front;
      at = next;
      clearTimeout(timer);
      timer = setTimeout(() => {
        outgoing.classList.remove('is-active');
        outgoing.pause();
        outgoing.style.zIndex = '';
        incoming.style.zIndex = '';
        try { outgoing.currentTime = 0; } catch {}
        fading = false;
        preloadNext();
      }, FADE_MS);
    });
  }

  function onTime(event) {
    const video = event.currentTarget;
    if (video !== layers[front] || fading || motion.matches || document.hidden) return;
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;
    const remaining = duration - video.currentTime;
    if (remaining <= PRELOAD_REMAINING_S) preloadNext();
    if (remaining <= FADE_MS / 1000 + 0.08) advance();
  }

  function start() {
    if (motion.matches) return showPosterOnly();
    const active = layers[front];
    setClip(active, clipAt(at));
    active.classList.add('is-active');
    play(active);
    preloadNext();
  }

  layers.forEach(video => {
    arm(video);
    video.addEventListener('playing', markPlaying);
    video.addEventListener('timeupdate', onTime);
    video.addEventListener('ended', () => { if (video === layers[front]) advance(); });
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
