// Share images: full-bleed web copies on img.tjm.art (scripts/make-social-images.py).
// Most cards are a centered 1200x630 cover crop. Very tall works keep their own aspect.
// Never a print master or a legacy full-resolution file. Share descriptions never carry prices (studio-tracker #98).
import manifest from '../../scripts/social-images.json' with {type: 'json'};
import { IMAGE_ORIGIN } from '../../scripts/lib/image-keys.mjs';

function record(slug) {
  const entry = manifest[slug];
  if (!entry) return null;
  // Older manifests stored a path string for a 1200x630 padded card.
  if (typeof entry === 'string') return {key: entry, width: 1200, height: 630};
  if (!entry.key) return null;
  return {key: entry.key, width: entry.width, height: entry.height};
}

export function socialShare(product) {
  const row = record(product?.slug);
  if (!row) return null;
  return {url: `${IMAGE_ORIGIN}/${row.key}`, width: row.width, height: row.height};
}

export const socialImage = product => socialShare(product)?.url ?? null;
export const withoutPrices = text => String(text || '').replace(/[^.!?]*\$\s?\d[\d,]*(?:\.\d+)?[^.!?]*[.!?]?/g, '').replace(/\s{2,}/g, ' ').trim();
