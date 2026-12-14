/**
 * Optional photo and film media (app/media/manifest.json).
 *
 * The tool works without any media: if the manifest is missing or broken,
 * loadManifest() resolves to null and the pages fall back to the SVG shapes.
 *
 * Manifest schema (paths relative to app/media/):
 *   {
 *     intro:   { webm, mp4, posterFirst, posterLast, duration },
 *     strands: { <strandId>: { wide, portrait, alt, sourceUrl } },
 *     results: { wide, portrait, alt, sourceUrl }
 *   }
 * `wide` / `portrait` are either one path ("x.jpg") or formats by type
 * ({ "avif": "x.avif", "webp": "x.webp" }); the browser picks the first
 * format it supports. Portrait is used on narrow screens (<= 640 px).
 */

const MEDIA_BASE = new URL('../media/', import.meta.url);
const TYPES = { avif: 'image/avif', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
const NARROW = '(max-width: 640px)';

/** Absolute URL for a manifest path (null for empty). */
export function mediaUrl(path) {
  return path ? new URL(path, MEDIA_BASE).href : null;
}

/**
 * Normalise an image entry to an ordered list of {type, src} (best format
 * first). Accepts a string path or an object keyed by format.
 */
export function imageSources(entry) {
  if (!entry) return [];
  if (typeof entry === 'string') {
    const ext = entry.split('.').pop().toLowerCase();
    return [{ type: TYPES[ext] || '', src: entry }];
  }
  return ['avif', 'webp', 'jpg', 'jpeg', 'png']
    .filter((k) => typeof entry[k] === 'string' && entry[k])
    .map((k) => ({ type: TYPES[k], src: entry[k] }));
}

/** Keep only well-formed parts of a manifest; null if nothing usable. */
export function normalizeManifest(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const still = (e) => (e && imageSources(e.wide).length ? e : null);
  const intro = raw.intro && (raw.intro.mp4 || raw.intro.webm || raw.intro.posterLast) ? raw.intro : null;
  const strands = {};
  for (const [id, e] of Object.entries(raw.strands || {})) if (still(e)) strands[id] = e;
  const out = { intro, strands, results: still(raw.results) };
  return out.intro || out.results || Object.keys(strands).length ? out : null;
}

/** Fetch the manifest; null when missing or invalid (never throws). */
export async function loadManifest() {
  try {
    const res = await fetch(new URL('manifest.json', MEDIA_BASE), { cache: 'no-cache' });
    if (!res.ok) return null;
    return normalizeManifest(await res.json());
  } catch {
    return null;
  }
}

/**
 * A <picture> for a still: portrait sources on narrow screens, wide
 * otherwise, AVIF before WebP. The <img> falls back to the last wide source.
 */
export function pictureEl(entry, { className = '', eager = false } = {}) {
  const pic = document.createElement('picture');
  if (className) pic.className = className;
  const add = (list, media) => {
    for (const s of list) {
      const source = document.createElement('source');
      source.srcset = mediaUrl(s.src);
      if (s.type) source.type = s.type;
      if (media) source.media = media;
      pic.appendChild(source);
    }
  };
  const wide = imageSources(entry.wide);
  add(imageSources(entry.portrait), NARROW);
  add(wide, null);
  const img = document.createElement('img');
  img.src = mediaUrl(wide[wide.length - 1]?.src);
  img.alt = entry.alt || '';
  img.decoding = 'async';
  img.loading = eager ? 'eager' : 'lazy';
  pic.appendChild(img);
  return pic;
}

/** Resolve once an <img> can be painted (bounded, never rejects). */
export function settled(img) {
  if (!img) return Promise.resolve();
  const loaded = img.complete
    ? Promise.resolve()
    : new Promise((r) => {
        img.addEventListener('load', r, { once: true });
        img.addEventListener('error', r, { once: true });
      });
  const decoded = loaded.then(() => (img.decode ? img.decode().catch(() => {}) : null));
  return Promise.race([decoded, new Promise((r) => setTimeout(r, 1500))]);
}

const warmed = new Set();

/**
 * Fetch and decode a still before it is shown (the next step's photo, the
 * results photo), so a wipe never waits on a decode. A detached <picture>
 * still runs source selection, so the browser warms the format it will use.
 */
export function warmPicture(entry) {
  if (!entry || typeof document === 'undefined') return;
  const key = JSON.stringify([entry.wide, entry.portrait]);
  if (warmed.has(key)) return;
  warmed.add(key);
  const img = pictureEl(entry, { eager: true }).querySelector('img');
  if (img.decode) img.decode().catch(() => {});
}

/** A film element: muted, inline, webm first, then mp4; metadata only up front. */
export function introVideo(intro) {
  const v = document.createElement('video');
  v.className = 'hero-film';
  v.muted = true;
  v.playsInline = true;
  v.setAttribute('muted', '');
  v.setAttribute('playsinline', '');
  v.preload = 'metadata';
  v.disablePictureInPicture = true;
  v.setAttribute('aria-hidden', 'true');
  if (intro.posterFirst) v.poster = mediaUrl(intro.posterFirst);
  if (intro.webm) {
    const s = document.createElement('source');
    s.src = mediaUrl(intro.webm);
    // Bare container, never a codec: the opening film is AV1 and the transition clips VP9, and a declared codec the
    // file does not carry makes the browser pass the source over instead of probing it.
    s.type = 'video/webm';
    v.appendChild(s);
  }
  if (intro.mp4) {
    const s = document.createElement('source');
    s.src = mediaUrl(intro.mp4);
    s.type = 'video/mp4';
    v.appendChild(s);
  }
  return v;
}

/** "Photos: CRAFT-IT4SD", linked to the source when the manifest has one. */
export function creditEl(entry) {
  const p = document.createElement('p');
  p.className = 'media-credit';
  if (entry && entry.sourceUrl) {
    const a = document.createElement('a');
    a.href = entry.sourceUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = 'Photos: CRAFT-IT4SD';
    p.appendChild(a);
  } else {
    p.textContent = 'Photos: CRAFT-IT4SD';
  }
  return p;
}
