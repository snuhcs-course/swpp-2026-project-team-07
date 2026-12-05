// Claude (Anthropic), 2026-12-04: where each touch starts, how it moves and how fast it ends, shared by page openings
// (design/pageMotion.tsx) and closings (design/pageClosing.ts). Plain TypeScript so screens and tests can use it without
// loading any components. Presentation only.
import { FRAME_H, FRAME_W } from './tokens';

/** The Motion Lab's "Edges and corners" spring: bounce 0.60, 500 ms (stiffness and damping for unit mass). */
const RESPONSE = 0.5, DAMPING_RATIO = 0.6;
export const PAGE_SPRING = { mass: 1, stiffness: (2 * Math.PI / RESPONSE) ** 2, damping: 4 * Math.PI * DAMPING_RATIO / RESPONSE };

export type EntryDir = 'left' | 'right' | 'bottom' | 'corner-bl' | 'corner-br' | 'center';
/** Where a page comes from, in design points, and the progress speed (per second) a swipe hands it.
 * `f` is how much faster than usual the page moves after a fast flick (1 to 2). */
export type PageOrigin = { x: number; y: number; dir: EntryDir; v: number; f?: number; motionScale?: number; push?: boolean; initialProgress?: number; color?: string; radius?: number; ripple?: boolean;
  /** Claude (Anthropic), 2026-12-05: the page opens and closes with the Motion Lab's Water drop (see design/WaterLayer.tsx);
   * `pull` while a finger is still raising it. */
  water?: boolean; pull?: boolean;
  /** Claude (Anthropic), 2026-12-05: the flick speed-up for the opening sound, which the page plays when its motion starts. */
  sound?: number };

// Claude (Anthropic), 2026-12-04: a faster flick moves the page faster, up to twice the usual speed, and its sound
// is the matching shorter version; slower swipes keep the usual speed.
/** How much faster than usual a flick of `pointsPerSecond` (design points) moves a page: 1 up to 1000, 2 from 2500. */
export function speedFactor(pointsPerSecond: number) {
  return Number.isFinite(pointsPerSecond) ? Math.min(2, Math.max(1, 1 + (pointsPerSecond - 1000) / 1500)) : 1;
}

/** The direction a tap at (x, y) opens a page from, as in the Motion Lab. */
export function entryDirFor(x: number, y: number): EntryDir {
  if (y > 640 && x < 130) return 'corner-bl';
  if (y > 640 && x > 260) return 'corner-br';
  if (y > 640) return 'bottom';
  if (x < 110) return 'left';
  if (x > 280) return 'right';
  return 'center';
}

export type Track = { id: number; x0: number; y0: number; x: number; y: number; r0: number; t0: number; end: number; moves: [number, number, number][]; used: boolean };
let track: Track | null = null;
let nextTrackId = 0;
let lastActivity = Date.now();
const activity = new Set<() => void>();
const SWIPE = 24;

/** The finger's speed over its last 90 ms, in design points per second. */
function trackVelocity(t: Track) {
  const recent = t.moves.filter(m => m[0] >= (t.moves.at(-1)?.[0] ?? 0) - 90);
  const first = recent[0], last = recent.at(-1);
  const seconds = first && last ? Math.max(0.016, (last[0] - first[0]) / 1000) : 1;
  return { vx: first && last ? (last[1] - first[1]) / seconds : 0, vy: first && last ? (last[2] - first[2]) / seconds : 0 };
}
/** The origin of a navigation that a touch just caused, or null when nothing touched the screen just now. */
export function originFromTrack(t: Track | null, now: number, height = FRAME_H): PageOrigin | null {
  if (!t || t.used || !Number.isFinite(t.x0) || !Number.isFinite(t.y0)) return null;
  // A tap navigates on release; a hold navigates while the finger is still down.
  if (t.end ? now - t.end > 450 : now - t.t0 > 2500) return null;
  const dx = t.x - t.x0, dy = t.y - t.y0;
  if (Math.hypot(dx, dy) <= SWIPE) return { x: t.x0, y: t.y0, radius: t.r0, dir: entryDirFor(t.x0, t.y0), v: 0 };
  const { vx, vy } = trackVelocity(t);
  if (Math.abs(dy) >= Math.abs(dx)) return dy < 0
    ? { x: t.x0, y: t.y0, radius: t.r0, dir: 'bottom', v: Math.min(6, Math.max(0, -vy / height)), f: speedFactor(-vy) }
    : { x: t.x0, y: t.y0, radius: t.r0, dir: 'center', v: 0 };
  return { x: t.x0, y: t.y0, radius: t.r0, dir: dx < 0 ? 'right' : 'left', v: Math.min(6, Math.abs(vx) / FRAME_W), f: speedFactor(Math.abs(vx)) };
}
/** How much faster than usual the swipe that just ended (or is still moving) asks a page to move; 1 after a tap. */
export function flickFactor(now = Date.now()) {
  if (!track || (track.end ? now - track.end > 450 : now - track.t0 > 2500)) return 1;
  if (Math.hypot(track.x - track.x0, track.y - track.y0) <= SWIPE) return 1;
  const { vx, vy } = trackVelocity(track);
  return speedFactor(Math.hypot(vx, vy));
}
/** The finger's speed at the end of the latest touch (or now, while it moves), in design points per second; 0 after a
 * tap or when nothing touched the screen just now. */
export function releaseVelocity(now = Date.now()) {
  if (!track || (track.end ? now - track.end > 450 : now - track.t0 > 2500)) return { vx: 0, vy: 0 };
  return trackVelocity(track);
}
/** Take the latest touch's origin once; later navigations without a new touch get none. */
export function takeOrigin(height = FRAME_H): PageOrigin | null {
  const origin = originFromTrack(track, Date.now(), height);
  if (origin && track) track.used = true;
  return origin;
}
/** Whether the latest touch was a swipe that ended just now (for the commit haptic). */
export function swipedJustNow(now = Date.now()) {
  return !!track && !!track.end && now - track.end < 450 && Math.hypot(track.x - track.x0, track.y - track.y0) > SWIPE;
}
/** Whether the current or just-ended interaction was a swipe that caused navigation. */
export function trackedSwipe(now = Date.now()) {
  if (!track || (track.end ? now - track.end > 450 : now - track.t0 > 2500)) return false;
  return Math.hypot(track.x - track.x0, track.y - track.y0) > SWIPE;
}
/** Milliseconds since anything touched the screen. */
export function idleFor(now = Date.now()) { return now - lastActivity; }
export function subscribeActivity(listener: () => void) { activity.add(listener); return () => { activity.delete(listener); }; }

/** A finger went down at (x, y) in design points. */
export function touchStarted(x: number, y: number, now = Date.now()) {
  track = { id: ++nextTrackId, x0: x, y0: y, x, y, r0: 22, t0: now, end: 0, moves: [[now, x, y]], used: false };
  touched(now);
  return track.id;
}
/** Replace the provisional touch point with the measured centre and radius of its native control. */
export function touchOriginMeasured(x: number, y: number, radius: number, id = track?.id) {
  if (!track || id !== track.id || (track.end && Date.now() - track.end > 450)) return;
  if (Number.isFinite(x) && Number.isFinite(y)) { track.x0 = x; track.y0 = y; }
  if (Number.isFinite(radius) && radius > 0) track.r0 = radius;
}
/** The finger moved to (x, y). */
export function touchMoved(x: number, y: number, now = Date.now()) {
  if (!track || track.end) return;
  track.x = x; track.y = y; track.moves.push([now, x, y]);
  if (track.moves.length > 12) track.moves.shift();
}
/** The finger lifted (or the touch was cancelled). */
export function touchEnded(cancelled = false, now = Date.now()) {
  if (track && !track.end) track.end = now;
  if (!cancelled) touched(now);
}
function touched(now: number) { lastActivity = now; activity.forEach(listener => listener()); }
