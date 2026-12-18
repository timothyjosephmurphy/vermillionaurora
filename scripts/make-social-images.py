#!/usr/bin/env python3
"""Full-bleed social share JPEGs for every product page.

Each card is the painting's own pixels, edge to edge. Nothing is padded, matted,
or letterboxed onto a ground. Works at or under 1.35 times as tall as they are
wide are cover-cropped to 1200x630 (about 1.91:1) and centered, which keeps the
subject that sits in the middle of the picture. Taller works keep their own
aspect (scaled so the long side is at most 2400px) because a wide crop of a
full-length painting keeps only a thin slice. Pages advertise either shape with
twitter:card summary_large_image, and og:image:width/height match the file.

Sources: local display derivatives from scripts/social-sources.mjs; anything else
is fetched once and downscaled here (print masters are only read, never published).
Output: static/social/<slug>-<hash10>.jpg and scripts/social-images.json
(uploaded to R2 by scripts/sync-images-r2.mjs, served from img.tjm.art).
The hash includes a version salt so a framing change gets a new filename.
Previous files are left on disk and in the bucket so existing URLs keep working.
"""
import hashlib, io, json, math, os, subprocess, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageOps

os.makedirs('static/social', exist_ok=True)
CARD_W, CARD_H = 1200, 630
# Taller than this, a 1.91:1 cover keeps under about 39% of the height.
TALL = 1.35
MAX_LONG, MIN_SHORT, MAX_DIM = 2400, 480, 4096
# Busts caches that stored the old padded filenames. Bump when the framing changes.
VERSION = b'fullbleed-v1-center-tall135'
CREAM = (244, 239, 232)

data = json.loads(subprocess.check_output(['node', 'scripts/social-sources.mjs']))
srcs = dict(data['out'])
for line in data['missing']:
    slug, url = line.split(' ', 1)
    srcs[slug] = url
manifest_path = 'scripts/social-images.json'
manifest = json.load(open(manifest_path)) if os.path.exists(manifest_path) else {}
# Pages that rotate their source image on screen (Arizona Slot Cave): degrees counter-clockwise.
ROTATE = {'paul-murphy-painting-8': 90}

def manifest_key(entry):
    if isinstance(entry, str):
        return entry
    if isinstance(entry, dict):
        return entry.get('key')
    return None

def fetch(url):
    # Keep already-encoded characters (a %20 in the source must not become %2520).
    quoted = urllib.parse.quote(url, safe=':/?&=%#')
    req = urllib.request.Request(quoted, headers={'User-Agent': 'tjm-social-build'})
    last = None
    for attempt in range(4):
        try:
            return urllib.request.urlopen(req, timeout=90).read()
        except Exception as e:
            last = e
            time.sleep(1.2 * (attempt + 1))
    raise last

def read_source(src):
    if src.startswith('http'):
        return fetch(src)
    return open(src, 'rb').read()

def flatten(raw):
    im = ImageOps.exif_transpose(Image.open(io.BytesIO(raw)))
    if im.mode == 'P' and 'transparency' in im.info:
        im = im.convert('RGBA')
    if im.mode in ('RGBA', 'LA'):
        rgba = im.convert('RGBA')
        alpha = rgba.getchannel('A')
        if alpha.getextrema()[0] < 250:
            mask = alpha.point(lambda p: 255 if p > 16 else 0)
            bbox = mask.getbbox()
            if bbox:
                rgba = rgba.crop(bbox)
            bg = Image.new('RGB', rgba.size, (255, 255, 255))
            bg.paste(rgba, mask=rgba.getchannel('A'))
            return bg
        return rgba.convert('RGB')
    return im.convert('RGB')

def cover_card(im):
    w, h = im.size
    scale = max(CARD_W / w, CARD_H / h)
    rw = max(CARD_W, math.ceil(w * scale - 1e-9))
    rh = max(CARD_H, math.ceil(h * scale - 1e-9))
    resized = im.resize((rw, rh), Image.LANCZOS)
    left = max(0, (resized.width - CARD_W) // 2)
    top = max(0, (resized.height - CARD_H) // 2)
    return resized.crop((left, top, left + CARD_W, top + CARD_H))

def native_card(im):
    w, h = im.size
    scale = 1.0
    if max(w, h) > MAX_LONG:
        scale = MAX_LONG / max(w, h)
    if min(w, h) * scale < MIN_SHORT:
        scale = MIN_SHORT / min(w, h)
    if max(w, h) * scale > MAX_DIM:
        scale = MAX_DIM / max(w, h)
    nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
    if (nw, nh) != (w, h):
        im = im.resize((nw, nh), Image.LANCZOS)
    return im

def near_cream(c):
    return abs(c[0] - CREAM[0]) <= 8 and abs(c[1] - CREAM[1]) <= 8 and abs(c[2] - CREAM[2]) <= 8 and max(c) - min(c) <= 14

def cream_bar(im, band=8):
    """True when a solid cream strip runs along an edge (the old mat)."""
    px = im.load()
    w, h = im.size
    step_x = max(1, w // 48)
    step_y = max(1, h // 48)
    def row(y):
        return all(near_cream(px[x, y]) for x in range(0, w, step_x))
    def col(x):
        return all(near_cream(px[x, y]) for y in range(0, h, step_y))
    return (all(row(y) for y in range(min(band, h))) or all(row(h - 1 - y) for y in range(min(band, h)))
            or all(col(x) for x in range(min(band, w))) or all(col(w - 1 - x) for x in range(min(band, w))))

def trim_mat(im):
    """Cut off the old cream mat. Leaves the picture alone when the edge is not that mat."""
    px = im.load()
    w, h = im.size
    step_x = max(1, w // 80)
    step_y = max(1, h // 40)
    def frac(samples):
        return sum(1 for c in samples if near_cream(c)) / len(samples)
    def row_frac(y):
        return frac([px[x, y] for x in range(0, w, step_x)])
    def col_frac(x):
        return frac([px[x, y] for y in range(0, h, step_y)])
    top = 0
    while top < h - 2 and row_frac(top) > 0.92:
        top += 1
    bot = h - 1
    while bot > top and row_frac(bot) > 0.92:
        bot -= 1
    left = 0
    while left < w - 2 and col_frac(left) > 0.92:
        left += 1
    right = w - 1
    while right > left and col_frac(right) > 0.92:
        right -= 1
    if right - left < 32 or bot - top < 32:
        return im
    if left < 4 and top < 4 and w - 1 - right < 4 and h - 1 - bot < 4:
        return im
    return im.crop((left, top, right + 1, bot + 1))

def trim_light_margin(im, max_frac=0.12):
    """Drop a photographed paper margin. Only used when the source was an old padded card.
    Stops before it can eat a pale painting: at most max_frac of either side."""
    w, h = im.size
    px = im.load()
    step = max(1, min(w, h) // 200)
    def is_margin(c):
        return max(c) >= 228 and max(c) - min(c) <= 22
    def row_content(y):
        xs = range(0, w, step)
        return sum(1 for x in xs if not is_margin(px[x, y])) / len(list(xs))
    def col_content(x):
        n = tot = 0
        for y in range(0, h, step):
            tot += 1
            if not is_margin(px[x, y]):
                n += 1
        return n / tot if tot else 1
    top = 0
    while top < h * max_frac and top < h - 2 and row_content(top) < 0.08:
        top += 1
    bot = h - 1
    while h - 1 - bot < h * max_frac and bot > top and row_content(bot) < 0.08:
        bot -= 1
    left = 0
    while left < w * max_frac and left < w - 2 and col_content(left) < 0.08:
        left += 1
    right = w - 1
    while w - 1 - right < w * max_frac and right > left and col_content(right) < 0.08:
        right -= 1
    if right - left < 32 or bot - top < 32:
        return im
    return im.crop((left, top, right + 1, bot + 1))

def load_one(item):
    slug, src = item
    try:
        return slug, read_source(src), None
    except Exception as e:
        return slug, None, e

def done_entry(slug):
    entry = manifest.get(slug)
    if isinstance(entry, dict) and entry.get('key') and entry.get('width') and os.path.exists('static/' + entry['key']):
        return entry
    return None

pending = {}
cover_n = native_n = 0
for slug in sorted(srcs):
    entry = done_entry(slug)
    if not entry:
        pending[slug] = srcs[slug]
        continue
    if entry['width'] == CARD_W and entry['height'] == CARD_H:
        cover_n += 1
    else:
        native_n += 1
print(f'loading {len(pending)} sources ({len(srcs) - len(pending)} already framed)', flush=True)
loaded = {}
fallbacks = set()
errors = []
with ThreadPoolExecutor(max_workers=8) as pool:
    for slug, raw, err in pool.map(load_one, sorted(pending.items())):
        if not err:
            loaded[slug] = (raw, False)
            continue
        prev = manifest_key(manifest.get(slug))
        prev_path = 'static/' + prev if prev else ''
        if prev_path and os.path.exists(prev_path):
            # The public print master is gone. The previous card still holds the picture, inside the cream mat.
            loaded[slug] = (open(prev_path, 'rb').read(), True)
            fallbacks.add(slug)
        else:
            errors.append((slug, srcs[slug], err))

bars = []
for slug, (raw, fallback) in sorted(loaded.items()):
    try:
        salt = VERSION + (b'\0unpad' if fallback else b'')
        digest = hashlib.sha256(raw + b'\0' + str(ROTATE.get(slug, 0)).encode() + b'\0' + salt).hexdigest()[:10]
        key = f'social/{slug}-{digest}.jpg'
        prev = manifest_key(manifest.get(slug))
        path = 'static/' + key
        if prev == key and os.path.exists(path):
            im = Image.open(path)
            manifest[slug] = {'key': key, 'width': im.width, 'height': im.height}
            if im.size == (CARD_W, CARD_H):
                cover_n += 1
            else:
                native_n += 1
            continue
        im = flatten(raw)
        if fallback:
            im = trim_light_margin(trim_mat(im))
        if ROTATE.get(slug):
            im = im.rotate(ROTATE[slug], expand=True)
        if im.height / im.width >= TALL:
            im = native_card(im)
            native_n += 1
        else:
            im = cover_card(im)
            cover_n += 1
        im.save(path, 'JPEG', quality=84, optimize=True, progressive=True)
        saved = Image.open(path)
        manifest[slug] = {'key': key, 'width': saved.width, 'height': saved.height}
        if cream_bar(saved):
            bars.append(slug)
    except Exception as e:
        errors.append((slug, srcs[slug], e))

with open(manifest_path, 'w') as fh:
    json.dump(dict(sorted(manifest.items(), key=lambda kv: kv[0])), fh, indent=0)
    fh.write('\n')
print(f'{len(manifest)} social images ({cover_n} cover {CARD_W}x{CARD_H}, {native_n} native aspect, {len(fallbacks)} recovered from the previous card)')
if bars:
    print('CREAM BORDER', len(bars), ' '.join(bars[:40]), file=sys.stderr)
for slug, src, err in errors:
    print('FAILED', slug, src, err, file=sys.stderr)
