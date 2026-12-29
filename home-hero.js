// Homepage hero: cycle TJ's animated paintings full-bleed behind the copy.
// Two muted <video> layers crossfade; the next clip preloads shortly before the cut.
// Reads the runtime manifest from /api/hero-manifest (R2 hero/manifest.json) with
// strict client-side validation and falls back seamlessly to data-hero-clips.
// prefers-reduced-motion keeps the static poster and never starts playback.
(() => {
  const box = document.querySelector('.hero-slideshow');
  if (!box) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const MAX_CLIPS = 30;
  const IMAGE_ORIGIN = 'https://img.tjm.art';
  const KIND_EXT = { webm: /\.webm$/i, mp4: /\.mp4$/i, poster: /\.(?:webp|jpe?g|png)$/i };

  function allowedUrl(raw, kind) {
    if (typeof raw !== 'string') return false;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 500 || /[\s\u0000-\u001f\u007f\\]/.test(trimmed)) return false;
    if (trimmed.startsWith('//') || trimmed.includes('..')) return false;
    let parsed;
    const rel = trimmed.startsWith('/');
    try {
      parsed = rel ? new URL(trimmed, location.origin) : new URL(trimmed);
    } catch { return false; }
    if (parsed.username || parsed.password) return false;
    if (rel) {
      if (parsed.origin !== location.origin) return false;
    } else {
      if (parsed.protocol !== 'https:' || parsed.origin !== IMAGE_ORIGIN) return false;
    }
    let decoded = parsed.pathname;
    try { decoded = decodeURIComponent(parsed.pathname); } catch { return false; }
    if (parsed.pathname.includes('..') || decoded.includes('..') || decoded.includes('\\')) return false;
    if (decoded === '/play' || decoded.startsWith('/play/')) return false;
    if (kind && KIND_EXT[kind] && !KIND_EXT[kind].test(parsed.pathname)) return false;
    return true;
  }

  function sanitizeClips(raw) {
    const list = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' && Array.isArray(raw.clips) ? raw.clips : null);
    if (!list) return [];
    const seen = new Set();
    const out = [];
    for (const item of list) {
      if (out.length >= MAX_CLIPS) break;
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const id = typeof item.id === 'string' ? item.id.trim() : '';
      if (!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(id) || seen.has(id)) continue;
      if (item.enabled === false) continue;
      if (item.enabled !== undefined && typeof item.enabled !== 'boolean') continue;
      const poster = typeof item.poster === 'string' ? item.poster.trim() : '';
      if (!allowedUrl(poster, 'poster')) continue;
      const mp4 = typeof item.mp4 === 'string' ? item.mp4.trim() : '';
      const webm = typeof item.webm === 'string' ? item.webm.trim() : '';
      if (mp4 && !allowedUrl(mp4, 'mp4')) continue;
      if (webm && !allowedUrl(webm, 'webm')) continue;
      if (!mp4 && !webm) continue;
      seen.add(id);
      out.push({ id, webm, mp4, poster });
    }
    return out;
  }

  function sameClipList(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (a[i].id !== b[i].id || a[i].webm !== b[i].webm || a[i].mp4 !== b[i].mp4 || a[i].poster !== b[i].poster) return false;
    }
    return true;
  }

  let clips = [];
  try { clips = sanitizeClips(JSON.parse(box.dataset.heroClips || '[]')); } catch {}
  const poster = box.querySelector('.hero-poster');
  const layers = [...box.querySelectorAll('.hero-video')];
  if (clips.length < 1 || layers.length < 2) return;

  const FADE_MS = 1200;
  const FADE_BUFFER_S = 0.5;
  const PRELOAD_REMAINING_S = 3;
  let at = 0, front = 0, fading = false, timer = null, raf = 0;

  const clipAt = i => clips[(i + clips.length) % clips.length];
  const sourcesMatch = (video, clip) => video.dataset.clip === clip.id && video.dataset.mp4 === (clip.mp4 || '') && video.dataset.webm === (clip.webm || '');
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
    if (sourcesMatch(video, clip) && video.querySelector('source')) {
      video.loop = clips.length === 1;
      return;
    }
    // Never swap sources on a visible layer: load() clears the current frame.
    if (Number(getComputedStyle(video).opacity) > 0.02) return;
    video.pause();
    video.removeAttribute('src');
    video.replaceChildren();
    if (clip.webm) {
      const webm = document.createElement('source');
      webm.src = clip.webm;
      webm.type = 'video/webm';
      video.append(webm);
    }
    if (clip.mp4) {
      const mp4 = document.createElement('source');
      mp4.src = clip.mp4;
      mp4.type = 'video/mp4';
      video.append(mp4);
    }
    video.poster = clip.poster;
    video.dataset.clip = clip.id;
    video.dataset.mp4 = clip.mp4 || '';
    video.dataset.webm = clip.webm || '';
    video.loop = clips.length === 1;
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
    if (poster) {
      if (clips[0]?.poster && poster.getAttribute('src') !== clips[0].poster) poster.setAttribute('src', clips[0].poster);
      poster.style.opacity = '';
    }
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
    if (video !== layers[front] || fading || motion.matches || document.hidden || clips.length < 2) return;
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

  function applyRuntimeClips(nextClips) {
    if (!nextClips.length || sameClipList(clips, nextClips)) return;
    const currentId = layers[front]?.dataset.clip || clips[at]?.id;
    clips = nextClips;
    if (poster && clips[0]?.poster) poster.setAttribute('src', clips[0].poster);
    if (motion.matches) return showPosterOnly();
    const found = clips.findIndex(c => c.id === currentId);
    if (found >= 0) {
      at = found;
      layers[front].loop = clips.length === 1;
      preloadNext();
    } else {
      // Current clip was removed or disabled: crossfade smoothly to clips[0] on the hidden layer.
      at = -1;
      if (clips.length === 1) {
        layers[front].loop = false;
        // Crossfade into the single clip and loop it once visible.
        const incoming = layers[1 - front];
        const outgoing = layers[front];
        if (!fading) {
          fading = true;
          setClip(incoming, clips[0]);
          play(incoming);
          whenPainted(incoming, () => {
            if (motion.matches) { fading = false; return showPosterOnly(); }
            incoming.style.zIndex = '2';
            outgoing.style.zIndex = '1';
            incoming.classList.add('is-active');
            front = 1 - front;
            at = 0;
            clearTimeout(timer);
            timer = setTimeout(() => {
              hideOutgoing(outgoing, incoming);
              incoming.loop = true;
              fading = false;
            }, FADE_MS + 80);
          });
        }
      } else {
        preloadNext();
        if (!fading) advance();
      }
    }
  }

  function loadRuntimeManifest() {
    const endpoint = box.dataset.heroManifest;
    if (!endpoint || typeof fetch !== 'function') return;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const abortTimer = controller ? setTimeout(() => controller.abort(), 2500) : 0;
    fetch(endpoint, { signal: controller?.signal })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!data) return;
        const nextClips = sanitizeClips(data);
        if (nextClips.length) applyRuntimeClips(nextClips);
      })
      .catch(() => {})
      .finally(() => { if (abortTimer) clearTimeout(abortTimer); });
  }

  layers.forEach(video => {
    arm(video);
    video.addEventListener('playing', markPlaying);
    video.addEventListener('timeupdate', onTime);
    video.addEventListener('ended', () => {
      if (video !== layers[front] || fading) return;
      if (clips.length === 1) { play(video); return; }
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
  loadRuntimeManifest();
})();
