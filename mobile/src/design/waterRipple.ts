// Claude (Anthropic), 2026-12-05: the language and theme switches as water. The language switch sends slow rings out of
// the language icon across the screen (the Motion Lab's "Water drop" language sweep, slowed down as JJ asked); the theme
// switch floods the screen with the new theme's colour out of the theme icon, swaps the theme under it and fades.
// Plain worklets, shared by the drawing and the tests.
import { waterEdge, waterPath } from './waterDrop';

const c01 = (x: number) => { 'worklet'; return Math.min(1, Math.max(0, x)); };

/** How long the language rings take to reach the far corner. */
export const LANGUAGE_RIPPLE_MS = 1400;
/** The rings: each leaves the icon `lag` seconds after the one before, fainter, like rings on water. */
export const LANGUAGE_RINGS = [{ lag: 0, opacity: 1 }, { lag: 0.14, opacity: 0.5 }, { lag: 0.28, opacity: 0.25 }] as const;
/** Seconds until the last ring has faded. */
export const LANGUAGE_RIPPLE_END = LANGUAGE_RIPPLE_MS / 1000 + LANGUAGE_RINGS[LANGUAGE_RINGS.length - 1].lag;
export const RING_POINTS = 64;

/** Progress of the rings `t` seconds in: fast out of the icon, slowing towards the corner (an ease-out). Speed in
 * progress per second. */
// No default parameter may read a constant in these worklets: on the phone's UI thread a default value is evaluated
// before the worklet's captured constants exist, so it throws and the app closes (JJ, 2026-12-05). Read them in the body.
export function languageRipple(t: number, seconds?: number) {
  'worklet';
  const duration = seconds ?? LANGUAGE_RIPPLE_MS / 1000;
  const x = c01(t / duration), rest = 1 - x;
  return { p: 1 - rest * rest * rest, v: x >= 1 ? 0 : 3 * rest * rest / duration };
}
/** Ripple height of a ring of radius `r`: the lab's language sweep, high while the ring is fast, calmer as it spreads;
 * a small ring right out of the icon ripples less, so it reads as a ring, not a star. */
export function ringAmplitude(p: number, v: number, r: number) {
  'worklet';
  return (4 + 22 * c01(Math.abs(v) / 2.5)) * (1 - 0.6 * c01(p)) * c01(r / 80);
}
/** A ring fades out over the last quarter of its way. */
export function ringFade(p: number) {
  'worklet';
  return 1 - c01((p - 0.75) / 0.25);
}
/** One ring around (cx, cy) as an open SVG path (closed back to its start); `clock` in seconds. */
export function ringPath(cx: number, cy: number, r: number, amp: number, clock: number, count?: number) {
  'worklet';
  const points = count ?? RING_POINTS;
  let d = '';
  for (let i = 0; i <= points; i++) {
    const t = i / points * Math.PI * 2;
    const rr = Math.max(0, r + amp * (0.6 * Math.sin(7 * t + clock * 8) + 0.4 * Math.sin(3 * t - clock * 5)));
    d += (i ? ' L ' : 'M ') + (cx + rr * Math.cos(t)).toFixed(1) + ' ' + (cy + rr * Math.sin(t)).toFixed(1);
  }
  return d;
}
/** How far the rings travel: just past the farthest corner from the icon. */
export function ringReach(cx: number, cy: number, width: number, height: number) {
  return Math.max(Math.hypot(cx, cy), Math.hypot(width - cx, cy), Math.hypot(cx, height - cy), Math.hypot(width - cx, height - cy)) * 1.04;
}

/** The theme flood covers the whole screen once its spring reaches 1 (the edge is then past every corner). */
export function floodCovers(p: number) {
  'worklet';
  return p >= 1;
}
/** The flood's edge: the page Water drop edge. */
export function floodPath(cx: number, cy: number, p: number, v: number, rmax: number, clock: number) {
  'worklet';
  const e = waterEdge(p, v, rmax);
  return waterPath(cx, cy, e.r, e.amp, clock * 7);
}
/** After the theme has changed under the flood, it fades out over this long. */
export const FLOOD_FADE_MS = 320;
