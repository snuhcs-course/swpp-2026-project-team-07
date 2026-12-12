// Claude (Anthropic), 2026-12-05: the Motion Lab's "Water drop" style, ported from outloud-motion-lab.html line by line
// (RENDER.water, stepSpring, springAt, stagger, depth, and the drag and release rules). Each function keeps the lab's
// name and numbers so the two can be compared side by side; nothing here is re-tuned. Plain TypeScript worklets, so the
// shell, overlays and tests share one copy. Presentation only.

/** The lab's Water drop defaults: bounce (damping ratio) 0.55, speed (response) 620 ms; stagger and step-back on. */
export const WATER = { zeta: 0.55, resp: 0.62 } as const;
/** Points on the rippling edge. */
export const WATER_POINTS = 84;

const clamp = (x: number, a: number, b: number) => { 'worklet'; return Math.min(b, Math.max(a, x)); };
const c01 = (x: number) => { 'worklet'; return Math.min(1, Math.max(0, x)); };

/** Closing is stiffer and quicker than opening: bounce + 0.22 (at most 1) and 82% of the response. */
export function closingParams(zeta: number, resp: number) {
  'worklet';
  return { zeta: Math.min(1, zeta + 0.22), resp: resp * 0.82 };
}

/** The lab's spring step: semi-implicit Euler in sub-steps of at most 1/240 s, unit mass. */
export function stepSpring(p: number, v: number, target: number, zeta: number, resp: number, dt: number) {
  'worklet';
  const k = (2 * Math.PI / resp) ** 2, c = 4 * Math.PI * zeta / resp, n = Math.max(1, Math.ceil(dt / (1 / 240))), h = dt / n;
  let x = p, s = v;
  for (let i = 0; i < n; i++) { const a = -k * (x - target) - c * s; s += a * h; x += s * h; }
  return { p: x, v: s };
}

/** The lab's closed-form spring from rest (0 → 1), used for the content stagger. */
export function springAt(t: number, zeta: number, resp: number) {
  'worklet';
  if (t <= 0) return 0;
  const w0 = 2 * Math.PI / resp;
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + (zeta * w0 / wd) * Math.sin(wd * t));
  }
  return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
}

/** A spring has settled at `target`. */
export function settled(p: number, v: number, target: number) {
  'worklet';
  return Math.abs(p - target) < 0.0008 && Math.abs(v) < 0.012;
}

/** Distance from the origin to the farthest corner of a w×h box (the lab's Rmax). */
export function farthestCorner(ox: number, oy: number, w: number, h: number) {
  return Math.max(Math.hypot(ox, oy), Math.hypot(w - ox, oy), Math.hypot(ox, h - oy), Math.hypot(w - ox, h - oy));
}

/** Mean radius and ripple amplitude of the edge at progress p and speed v (progress per second). */
export function waterEdge(p: number, v: number, rmax: number) {
  'worklet';
  const g = c01(p), r = rmax * Math.max(0, p) * 1.05;
  const amp = r < 1 ? 0 : (5 + 30 * c01(Math.abs(v) / 3)) * (1 - 0.75 * g) * c01(r / 40);
  return { r, amp };
}
/** Edge radius at angle t; `ph` is 7 × seconds since the motion started. */
export function waterRadiusAt(r: number, amp: number, t: number, ph: number) {
  'worklet';
  return Math.max(0, r + amp * (0.62 * Math.sin(6 * t + ph) + 0.38 * Math.sin(3 * t - ph * 1.4)));
}
/** The rippling edge as an SVG path around (ox, oy). */
export function waterPath(ox: number, oy: number, r: number, amp: number, ph: number) {
  'worklet';
  let d = '';
  for (let i = 0; i < WATER_POINTS; i++) {
    const t = i / WATER_POINTS * Math.PI * 2, rr = waterRadiusAt(r, amp, t, ph);
    d += (i ? ' L ' : 'M ') + (ox + rr * Math.cos(t)).toFixed(1) + ' ' + (oy + rr * Math.sin(t)).toFixed(1);
  }
  return d + ' Z';
}
/** Whether the page colour under the content is hidden: the content is fully shown and its circle (inside the edge's
 * troughs) reaches past every corner of the box. */
export function edgeHidden(r: number, amp: number, rmax: number, content: number) {
  'worklet';
  return content >= 1 && r - amp >= rmax + 1;
}
/** Squash along the motion: the page scales (1 + w, 1 − w) about the origin. */
export function waterSquash(v: number) {
  'worklet';
  return clamp(v * 0.018, -0.05, 0.05);
}
/** The page's content fades in between 20% and 65% of the way. */
export function waterContent(p: number) {
  'worklet';
  return c01((c01(p) - 0.2) / 0.45);
}
/** The control's colour covers the page at first and fades out between 4% and 49%. */
export function waterGhost(p: number) {
  'worklet';
  return 1 - c01((c01(p) - 0.04) / 0.45);
}

/** The page behind steps back: it shrinks (less under a sheet or card) and darkens. */
export function underScale(p: number, partial = false) {
  'worklet';
  return 1 - (partial ? 0.035 : 0.06) * clamp(p, 0, 1.15);
}
export function underShade(p: number, partial = false) {
  'worklet';
  return (partial ? 0.6 : 0.45) * c01(p);
}

/** One staggered item: it rises 26 pt and grows from 94% while it fades in, 30 ms after the one before. */
export function staggerFrame(clock: number, index: number, zeta: number, resp: number) {
  'worklet';
  const q = springAt(clock - 0.05 - index * 0.03, zeta, resp * 0.85);
  return { translateY: (1 - q) * 26, scale: 0.94 + 0.06 * q, opacity: c01(q * 1.6) };
}
/** How long an opening keeps running so `count` staggered items can land. */
export function staggerEnd(count: number, resp: number) {
  'worklet';
  return 0.05 + count * 0.03 + resp * 2.6;
}
/** A page staggers its content only when a tap opens it from rest. */
export function staggers(p: number, v0: number) {
  'worklet';
  return Math.abs(v0) < 0.01 && p < 0.05;
}

/** How far a back drag runs: 70% of the screen for a page, the sheet's height for sheets and for pages raised from the
 * bottom (Audience Q&A). */
export function backLength(height: number, fromBottom = false, sheetHeight?: number) {
  return sheetHeight ?? (fromBottom ? height : height * 0.7);
}
/** Progress while a back drag of `along` points pulls a page that was at `p0`. */
export function dragProgress(p0: number, along: number, len: number) {
  'worklet';
  let p = p0 - along / len;
  if (p > 1) p = 1 + (p - 1) * 0.22;
  return Math.max(-0.02, p);
}
/** Whether letting go closes the page: not dragged back far enough and not flicked up, or flicked down hard. */
export function releaseCloses(p: number, vp: number) {
  'worklet';
  return (p < 0.72 && vp < 0.9) || vp < -1.7;
}
/** A back drag of `distance` points (downward, ≥ 0) and finger speed `vy` (points per second, + is down) closes. */
export function backReleaseCloses(distance: number, vy: number, len: number) {
  return releaseCloses(dragProgress(1, Math.max(0, distance), len), -vy / len);
}
/** A PanResponder speed (pixels per millisecond, + is down) as progress per second along a back drag of `len` design
 * points (+ is toward open); 0 when the gesture reports none. */
export function releaseSpeed(vy: number | undefined, scale: number, len: number) {
  return typeof vy === 'number' && Number.isFinite(vy) ? -vy * 1000 / Math.max(0.01, scale) / len : 0;
}
/** Progress while an upward pull of `dy` points (negative is up) raises Audience Q&A; it runs over 80% of the screen. */
export function pullProgress(dy: number, height: number) {
  'worklet';
  let p = -dy / (height * 0.8);
  if (p > 1) p = 1 + (p - 1) * 0.25;
  return Math.max(0, p);
}
/** Whether a pull update `dy` may still hold the page under the finger: not once the finger has let go (NaN) and not
 * once the page runs its own spring (`anim`) or closes. A finger update can reach the UI thread after the release has
 * started the spring; without this it would stop the page half-way. */
export function pullHolds(dy: number, anim: number, closing: number) {
  'worklet';
  return !Number.isNaN(dy) && !anim && !closing;
}
/** Whether letting go of the pull opens Q&A. */
export function pullOpens(p: number, vp: number) {
  'worklet';
  return p > 0.28 || vp > 1.1;
}
/** Where a page opens from when nothing was touched: just above the bottom hint row, as in the lab. */
export function fallbackOrigin(height: number, width = 390) {
  return { x: width / 2, y: height - 48 };
}
