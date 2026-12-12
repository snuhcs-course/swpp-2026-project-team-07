// Claude (Anthropic), 2026-12-05: the shell's side of the Motion Lab's upward pull that raises Audience Q&A (see
// waterGestures.ts for the page's side). Plain TypeScript so the decisions can be tested without the shell.
//
// Every pull ends fully open or back in its hint:
// - the finger's last update can reach the UI thread after the spring has started; the pull value is cleared first, so
//   that update can no longer hold the page half-way (the page also ignores updates once its spring runs);
// - when the finger lifts and no release reaches the shell (a lost or terminated gesture), the shell decides from the
//   last position with the lab's rule;
// - a page that opens before it was drawn starts where the finger left it.
// Presentation only: where Audience Q&A goes is unchanged.
import type { WaterControl } from '../design/WaterLayer';
import { pullOpens, pullProgress } from '../design/waterDrop';
import type { NavState } from './shared';

/** Claude (Anthropic), 2026-12-05: raising Audience Q&A with an upward swipe (the Motion Lab's pull). `start` mounts it
 * at the hint `at`; `move` follows the finger (points, negative is up); `release` opens it or lets it fall back, with the
 * finger's speed in points per second, and says whether it opened. */
export type WaterPull = {
  start: (patch: Partial<Omit<NavState, 'screen' | 'visit'>>, at: { x: number; y: number; radius?: number }) => boolean;
  move: (dy: number) => void;
  release: (dy: number, vy: number) => boolean;
  active: () => boolean;
  busy: () => boolean;
};

export type QaPullDeps = {
  /** The page the pull starts from. */
  top: () => NavState;
  nextVisit: () => number;
  /** The page's height in design points. */
  height: () => number;
  /** The water motion of a mounted page, once it has registered. */
  control: (visit: number) => WaterControl | undefined;
  /** The finger's travel (points, negative is up) for the page on the UI thread; NaN once it has let go. */
  setDy: (dy: number) => void;
  /** Mount the pulled page above the current one. */
  show: (layer: NavState) => void;
  /** Make the pulled page the current page. */
  commit: (layer: NavState) => void;
  /** Unmount the pulled page after it shrank back. */
  drop: (visit: number) => void;
  defer: (run: () => void, ms: number) => void;
};

export type QaPullControl = WaterPull & {
  /** Every finger has left the screen. */
  fingerUp: () => void;
};

/** How long after the finger lifts the shell waits for the page's own release before deciding itself. */
export const PULL_RELEASE_GRACE_MS = 80;

export function createQaPull(deps: QaPullDeps): QaPullControl {
  // Audience Q&A while it is pulled: from the start until it opens or has shrunk back.
  let layer: NavState | null = null;
  // The finger raising it, and its last travel.
  let finger: { visit: number; dy: number } | null = null;
  const release = (dy: number, vy: number) => {
    const pulled = layer;
    if (!finger || !pulled || finger.visit !== pulled.visit) return false;
    finger = null;
    deps.setDy(Number.NaN);
    const height = deps.height();
    const p = pullProgress(Number.isFinite(dy) ? dy : 0, height), vp = Number.isFinite(vy) ? -vy / (0.8 * height) : 0;
    const control = deps.control(pulled.visit);
    if (pullOpens(p, vp)) {
      layer = null;
      deps.commit({ ...pulled, origin: { ...pulled.origin!, pull: false, ...(control ? {} : { initialProgress: p, v: vp }) } });
      control?.animate(1, vp);
      return true;
    }
    const drop = () => {
      if (layer?.visit === pulled.visit) layer = null;
      deps.drop(pulled.visit);
    };
    if (control) control.animate(0, vp, { onDone: drop }); else drop();
    return false;
  };
  return {
    start: (patch, at) => {
      if (layer) return false;
      const top = deps.top();
      const next: NavState = { ...top, ...patch, screen: 'qa', nav: 'fade', from: patch.from ?? null, swipeFrom: undefined,
        visit: deps.nextVisit(), origin: { x: at.x, y: at.y, radius: at.radius, dir: 'center', v: 0, water: true, pull: true } };
      layer = next;
      finger = { visit: next.visit, dy: 0 };
      deps.setDy(0);
      deps.show(next);
      return true;
    },
    move: dy => {
      if (!finger || !Number.isFinite(dy)) return;
      finger.dy = dy;
      deps.setDy(dy);
    },
    release,
    active: () => !!finger,
    busy: () => !!layer,
    fingerUp: () => {
      const visit = finger?.visit;
      if (visit === undefined) return;
      deps.defer(() => { if (finger?.visit === visit) release(finger.dy, 0); }, PULL_RELEASE_GRACE_MS);
    },
  };
}

/** The same pull, built from `deps` on first use (the shell's dependencies read its refs, which it may not do while it
 * renders). */
export function lazyQaPull(deps: () => QaPullDeps): QaPullControl {
  let built: QaPullControl | null = null;
  const pull = () => built ??= createQaPull(deps());
  return {
    start: (patch, at) => pull().start(patch, at),
    move: dy => pull().move(dy),
    release: (dy, vy) => pull().release(dy, vy),
    active: () => pull().active(),
    busy: () => pull().busy(),
    fingerUp: () => pull().fingerUp(),
  };
}
