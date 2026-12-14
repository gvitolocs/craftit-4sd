/**
 * Embedding support. When the page is loaded inside an iframe with
 * `?embed=1` in the URL, hold the stage at a
 * fixed height. Only the report asks the parent to resize.
 */

export const isEmbed = () => {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('embed') === '1';
};

/**
 * Mark embed mode and capture a stage height that stays fixed when the report opens.
 * Safe to call multiple times.
 */
export function applyEmbed() {
  if (typeof document === 'undefined') return;
  if (!isEmbed()) return;
  document.documentElement.classList.add('embed');
  if (document.body.classList.contains('assessment')) {
    const fit = () => {
      if (!document.body.classList.contains('has-report')) document.documentElement.style.setProperty('--embed-stage-h', `${innerWidth <= 760 ? innerHeight : Math.min(760, innerHeight)}px`);
    };
    fit();
    window.addEventListener('resize', fit);
  }
}

/**
 * Post the current document height to the parent window so an embedding
 * iframe can resize itself. Safe to call from any context; it is a no-op
 * outside an iframe.
 */
export function postHeight() {
  if (typeof window === 'undefined' || typeof parent === 'undefined') return;
  if (!window.parent || window.parent === window) return;
  // The body's own height, not the document's: inside an iframe the
  // document is at least as tall as the iframe, so it would never shrink.
  if (!document.body) return;
  if (document.body.classList.contains('assessment') && !document.body.classList.contains('has-report')) return;
  const height = Math.ceil(document.body.getBoundingClientRect().height);
  try {
    window.parent.postMessage({ type: 'craftit:height', height }, '*');
  } catch {
    /* cross-origin parent we cannot reach — ignore */
  }
}

/**
 * Observe the report for font and content changes. Resource embeds may also
 * resize while filtering. No-op outside an iframe.
 */
let heightObserver;
export function watchHeight() {
  if (typeof window === 'undefined' || window.parent === window) return;
  if (!('ResizeObserver' in window) || !document.body) return;
  if (heightObserver) return;
  heightObserver = new ResizeObserver(() => postHeight());
  heightObserver.observe(document.body);
}
