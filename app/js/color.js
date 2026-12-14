/**
 * Colour contrast (WCAG 2.x), for text on strand colours. Pure.
 */

const INK = '#1D1D1B';
const WHITE = '#FFFFFF';

function channel(c) {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

/** Relative luminance of a #RRGGBB colour. */
export function luminance(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** Contrast ratio between two #RRGGBB colours (1..21). */
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Ink or white, whichever reads better on `bg`. */
export function textOn(bg) {
  return contrast(bg, INK) >= contrast(bg, WHITE) ? INK : WHITE;
}
