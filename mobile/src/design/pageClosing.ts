// Claude (Anthropic), 2026-12-04: going back plays a page's opening in reverse. A page that grew out of a touch
// shrinks back into it as a contracting ripple that turns into the page's surface colour; a page that popped out of
// a bottom corner shrinks into that corner; a page raised by an upward swipe drops back down. A swipe-back drives the
// same animation while the finger is down, and releasing finishes it at the swipe's speed. Overlays inside a page
// (the cue sheet, Time and audience, Read all, Q&A sub-pages) use the same ripple. Presentation only: navigation,
// data and timing of the page underneath are unchanged.
import { createContext, useCallback, useContext, useLayoutEffect, useMemo } from 'react';
import * as Reanimated from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { BACK_FADE_Y } from '../domain/gestures';
import { FRAME_H, FRAME_W } from './tokens';
import { flickFactor, PAGE_SPRING, takeOrigin, trackedSwipe, type EntryDir } from './touchTrack';

const R = Reanimated as Partial<typeof Reanimated> & Pick<typeof Reanimated, 'useAnimatedStyle' | 'useSharedValue' | 'withTiming'>;
const { useAnimatedStyle, useSharedValue, withTiming } = R;
const cancelAnimation = R.cancelAnimation ?? (() => undefined);
const runOnJS: typeof Reanimated.runOnJS = R.runOnJS ?? (fn => fn) as typeof Reanimated.runOnJS;
const runOnUI: typeof Reanimated.runOnUI = R.runOnUI ?? (fn => fn as never) as typeof Reanimated.runOnUI;
export const useReducedMotionSafe = R.useReducedMotion ?? (() => false);
const bezier = (a: number, b: number, c: number, d: number) => R.Easing?.bezier?.(a, b, c, d) ?? ((t: number) => t);
/** From rest a closing eases in and settles into its target; after a drag it keeps the finger's momentum. */
const EASE_FROM_REST = bezier(0.3, 0, 0.2, 1);
const EASE_FROM_DRAG = bezier(0.15, 0.55, 0.3, 1);

/** Pages the shell closes with the reverse ripple. Home, Upload and the presentation keep their own transitions. */
export const CLOSING_PAGES = ['full', 'review', 'feedback', 'listen', 'qa', 'wait', 'compare'] as const;
export type ClosingPage = typeof CLOSING_PAGES[number];
const PAGE_KEYS = new Set<string>(CLOSING_PAGES);
export const isClosingPage = (screen: string): screen is ClosingPage => PAGE_KEYS.has(screen);

/** Where a page or overlay closes into, in design points of the frame. */
export type CloseTarget = { x: number; y: number; radius: number; dir: EntryDir; ripple: boolean; crossfade?: boolean; color?: string };
/** The close point is the original touch (or the hint row when the page was opened without one). Every direction
 * uses the same point ripple so closing never collapses toward a screen corner. */
export function closeTarget(origin: { x: number; y: number; dir: EntryDir; radius?: number; ripple?: boolean; color?: string } | null | undefined, height = FRAME_H, ripple = origin?.ripple ?? false): CloseTarget {
  if (!origin || !Number.isFinite(origin.x) || !Number.isFinite(origin.y)) return { x: FRAME_W / 2, y: height - 40, radius: 22, dir: 'center', ripple };
  // Every exit uses the same point ripple, independent of how the page entered.
  return { x: origin.x, y: origin.y, radius: Math.max(1, origin.radius ?? 22), dir: 'center', ripple,
    ...(origin.color ? { color: origin.color } : {}) };
}
/** Farthest screen-corner distance for a circle centred on a measured control. */
export function rippleRadius(target: Pick<CloseTarget, 'x' | 'y'>, width = FRAME_W, height = FRAME_H) {
  return Math.max(Math.hypot(target.x, target.y), Math.hypot(width - target.x, target.y),
    Math.hypot(target.x, height - target.y), Math.hypot(width - target.x, height - target.y));
}
/** Fixed native clip geometry. Only its scale changes during a ripple. */
export function rippleClipLayout(target: CloseTarget, height = FRAME_H, width = FRAME_W) {
  const outer = rippleRadius(target, width, height);
  return { outer, left: target.x - outer, top: target.y - outer, diameter: 2 * outer,
    contentLeft: outer - target.x, contentTop: outer - target.y };
}
export function dragRadius(distance: number, minimum: number, maximum: number) {
  'worklet';
  return Math.max(minimum, maximum - Math.max(0, distance));
}
export function radiusProgress(radius: number, minimum: number, maximum: number) {
  'worklet';
  return Math.min(1, Math.max(0, (maximum - radius) / Math.max(1, maximum - minimum)));
}
/** The ripple kind used for a point target. */
const KIND: Record<EntryDir, number> = { center: 1, left: 1, right: 1, 'corner-bl': 2, 'corner-br': 3, bottom: 4 };
export const closingKind = (target: CloseTarget) => KIND[target.dir];
/** The ripple view scales from its top-left so its final footprint stays on the close point. */
export function closingTransformOrigin(target: CloseTarget) {
  const kind = closingKind(target);
  return kind === 2 ? 'left bottom' : kind === 3 ? 'right bottom' : kind === 1 ? 'left top' : 'center';
}
/** How long the rest of a closing takes. A faster swipe finishes sooner, at most twice as fast. */
export function closingDuration(target: CloseTarget, from = 0, speed = 1) {
  if (target.crossfade) return 180;
  const kind = closingKind(target), base = kind === 4 ? 360 : kind === 1 ? 380 : 360;
  return Math.max(110, Math.round(base * (1 - Math.min(0.95, Math.max(0, from))) / Math.min(2, Math.max(1, speed))));
}
/** How much of the closing a full-length back drag plays while the finger is down. */
export function dragShare(target: CloseTarget, height = FRAME_H) {
  return closingKind(target) === 4 ? 1 / height : 0.3;
}

const c01 = (x: number) => { 'worklet'; return Math.min(1, Math.max(0, x)); };
const lerp = (a: number, b: number, t: number) => { 'worklet'; return a + (b - a) * t; };
export type ClosingFrame = { tx: number; ty: number; sx: number; sy: number; radius: number; opacity: number; ghost: number };
/** One frame of a closing at progress v (0 open, 1 closed; below 0 is an opening's overshoot) for a layer of w×h at
 * (left, top) in the frame. `ghost` is the opacity of the surface colour that covers the content as it shrinks,
 * mirroring how an opening grows as a plain surface before its content fades in. */
export function closingFrame(v: number, kind: number, ox: number, oy: number, left: number, top: number, w: number, h: number): ClosingFrame {
  'worklet';
  const g = 1 - v;
  if (kind === 4) return { tx: 0, ty: Math.max(0, v) * h, sx: 1, sy: 1, radius: 0, opacity: 1, ghost: 0 };
  if (kind === 2 || kind === 3) {
    const k = Math.max(0.001, g + Math.max(0, -v) * 0.35);
    return { tx: 0, ty: 0, sx: k, sy: k, radius: Math.min(1200, 260 * c01(v) / Math.max(k, 0.05)),
      opacity: 1 - c01((v - 0.85) / 0.15), ghost: 1 - c01((g - 0.1) / 0.45) };
  }
  const sx = lerp(44 / Math.max(44, w), 1, g), sy = lerp(44 / Math.max(44, h), 1, g);
  return { tx: lerp(ox - 22 - left, 0, g), ty: lerp(oy - 22 - top, 0, g), sx, sy,
    radius: Math.min(1200, 22 * c01(v) / Math.max(0.05, (sx + sy) / 2)),
    opacity: 1 - c01((v - 0.86) / 0.14), ghost: 1 - c01((g - 0.2) / 0.4) };
}

/** A page's swipe-back distance, handed to the shell so it can shrink the page while the finger is down. */
export type BackDrag = { visit: SharedValue<number>; x: SharedValue<number> };
export const BackDragContext = createContext<BackDrag | null>(null);
/** Report this page's downward back drag (0 to `limit` design points) while it is the active page. */
export function useBackDrag(_distance: SharedValue<number> | undefined, active: boolean, visit: number, _limit = BACK_FADE_Y) {
  const drag = useContext(BackDragContext);
  // PanResponder runs on JS. Publish the same event value directly so the shell does not wait for the
  // shared-value reaction to make a second trip before moving the ripple.
  const update = useCallback((value: number) => {
    if (!active || !drag) return;
    drag.x.set(Math.max(0, value));
  }, [active, drag]);
  // Register each active visit once, outside the touch loop. A replaced page can lose its responder
  // before release, so clear only this visit's shell drag during cleanup.
  useLayoutEffect(() => {
    if (!active || !drag) return;
    drag.visit.set(visit);
    drag.x.set(0);
    return () => {
      if (drag.visit.get() === visit) drag.x.set(0);
    };
  }, [active, drag, visit]);
  return update;
}

/** The shell's closing for one page at a time. The page remains stationary; a lightweight surface blob covers it and
 * contracts to the target while the page content fades. This avoids transforming the full screen's view tree. */
export function usePageCloser(drag: BackDrag | null, compact = false) {
  const H = compact ? 760 : FRAME_H;
  const q = useSharedValue(0), kind = useSharedValue(1), crossfade = useSharedValue(0), ox = useSharedValue(FRAME_W / 2), oy = useSharedValue(H - 40);
  const minimum = useSharedValue(22), maximum = useSharedValue(Math.hypot(FRAME_W, H)), ripple = useSharedValue(0);
  const share = useSharedValue(0.3), bound = useSharedValue(-1);
  // The closing page stays mounted after it reaches its target. Hide it on the UI thread at
  // the endpoint so completion does not trigger an expensive React unmount during the gesture.
  const completed = useAnimatedStyle(() => ({ opacity: q.value >= 1 ? 0 : 1 }));
  const style = useAnimatedStyle(() => {
    'worklet';
    const live = bound.value >= 0 && !!drag && drag.visit.value === bound.value;
    const v = live && drag ? drag.x.value * share.value : q.value;
    if (kind.value === 4 && !crossfade.value) return { opacity: 1, transform: [{ translateY: c01(v) * H }] };
    return { opacity: crossfade.value ? 1 - c01(v) : 1 - c01(v / 0.18) };
  });
  const blob = useAnimatedStyle(() => {
    'worklet';
    const live = bound.value >= 0 && !!drag && drag.visit.value === bound.value;
    const v = live && drag ? drag.x.value * share.value : q.value;
    const f = closingFrame(v, kind.value, ox.value, oy.value, 0, 0, FRAME_W, H);
    return { opacity: c01(v / 0.18), borderRadius: f.radius, transform: [{ translateX: f.tx }, { translateY: f.ty }, { scaleX: f.sx }, { scaleY: f.sy }] };
  });
  const clip = useAnimatedStyle(() => {
    'worklet';
    const live = bound.value >= 0 && !!drag && drag.visit.value === bound.value;
    const radius = live && drag ? Math.max(minimum.value, maximum.value - Math.max(0, drag.x.value))
      : maximum.value + (minimum.value - maximum.value) * q.value;
    return { transform: [{ scale: Math.max(0.001, radius / maximum.value) }] };
  });
  const counter = useAnimatedStyle(() => {
    'worklet';
    const live = bound.value >= 0 && !!drag && drag.visit.value === bound.value;
    const radius = live && drag ? Math.max(minimum.value, maximum.value - Math.max(0, drag.x.value))
      : maximum.value + (minimum.value - maximum.value) * q.value;
    return { transform: [{ scale: maximum.value / Math.max(minimum.value, radius) }] };
  });
  const surface = useAnimatedStyle(() => {
    'worklet';
    const live = bound.value >= 0 && !!drag && drag.visit.value === bound.value;
    const radius = live && drag ? Math.max(minimum.value, maximum.value - Math.max(0, drag.x.value)) : 0;
    const progress = live && drag
      ? Math.min(1, Math.max(0, (maximum.value - radius) / Math.max(1, maximum.value - minimum.value)))
      : q.value;
    return { opacity: c01((progress - 0.72) / 0.2) };
  });
  const aim = (target: CloseTarget) => {
    kind.set(closingKind(target)); ox.set(target.x); oy.set(target.y); share.set(dragShare(target, H));
    minimum.set(target.radius); maximum.set(rippleRadius(target, FRAME_W, H)); ripple.set(target.ripple ? 1 : 0);
    crossfade.set(target.crossfade ? 1 : 0);
  };
  /** Let the page with this visit drive the closer with its back drag. */
  const bind = (visit: number, target: CloseTarget) => {
    cancelAnimation(q); q.set(0); aim(target);
    // Bind the visit once, outside the touch loop, and start from rest.
    if (drag) { drag.visit.set(visit); drag.x.set(0); }
    bound.set(visit);
  };
  /** Play the rest of the closing into `target`. A swipe continues from its drag; a tap or the back button starts
   * from rest. Returns the duration in milliseconds. */
  const run = (target: CloseTarget, { speed = 1, fromDrag = false, onDone }: { speed?: number; fromDrag?: boolean; onDone?: () => void }) => {
    const live = bound.get() >= 0 && !!drag && drag.visit.get() === bound.get();
    const sameTarget = live && !!drag && closingKind(target) === kind.get()
      && target.x === ox.get() && target.y === oy.get();
    const from = sameTarget && drag
      ? ripple.get() ? radiusProgress(dragRadius(drag.x.get(), minimum.get(), maximum.get()), minimum.get(), maximum.get())
        : fromDrag ? Math.min(0.95, drag.x.get() * share.get()) : 0 : 0;
    cancelAnimation(q);
    aim(target);
    const duration = closingDuration(target, from, speed);
    if (live && drag && target.ripple && !target.crossfade) {
      // Transfer the drag progress and start its continuation atomically on the UI thread. The revealed underlay
      // also writes the shared gesture value; separate JS writes here can briefly expose the unstarted q value.
      runOnUI((progress: number, ms: number) => {
        'worklet';
        q.set(progress);
        bound.set(-1);
        q.set(withTiming(1, { duration: ms, easing: EASE_FROM_DRAG }, finished => {
          'worklet';
          if (finished && onDone) runOnJS(onDone)();
        }));
      })(from, duration);
      return duration;
    }
    bound.set(-1);
    q.set(from);
    q.set(withTiming(1, { duration, easing: from > 0.02 ? EASE_FROM_DRAG : EASE_FROM_REST }, finished => {
      'worklet';
      if (finished && onDone) runOnJS(onDone)();
    }));
    return duration;
  };
  const reset = () => { cancelAnimation(q); q.set(0); bound.set(-1); };
  const layout = (target: CloseTarget) => {
    const b = rippleClipLayout(target, H);
    return { outer: { position: 'absolute' as const, left: b.left, top: b.top, width: b.diameter, height: b.diameter,
      borderRadius: b.outer, overflow: 'hidden' as const, transformOrigin: 'center' as const },
    content: { position: 'absolute' as const, left: b.contentLeft, top: b.contentTop, width: FRAME_W, height: H,
      transformOrigin: [target.x, target.y, 0] as [number, number, number] } };
  };
  return { style, blob, clip, counter, surface, completed, layout, bind, run, reset };
}

/** The back distance at which an overlay has shrunk away. A drag (up to BACK_FADE_Y) plays the first 30% of it,
 * as for pages; letting go past the threshold animates the rest. */
export const OVERLAY_CLOSED = BACK_FADE_Y / 0.3;
/** Open an overlay whose `value` is its back distance: it springs out with the page opening's bounce. */
export function openRipple(value: SharedValue<number>) {
  cancelAnimation(value);
  value.set(OVERLAY_CLOSED);
  value.set(R.withSpring ? R.withSpring(0, PAGE_SPRING) : withTiming(0, { duration: 420, easing: EASE_FROM_DRAG }));
}
/** Close an overlay from wherever its drag left it; a faster flick closes it faster. Returns the duration. */
export function closeRipple(value: SharedValue<number>, onDone: () => void, speed = flickFactor()) {
  const from = Math.min(0.9, Math.max(0, value.get() / OVERLAY_CLOSED));
  const duration = Math.max(110, Math.round(380 * (1 - from) / Math.min(2, Math.max(1, speed))));
  cancelAnimation(value);
  value.set(withTiming(OVERLAY_CLOSED, { duration, easing: from > 0.02 ? EASE_FROM_DRAG : EASE_FROM_REST }, finished => {
    'worklet';
    if (finished) runOnJS(onDone)();
  }));
  return duration;
}
/** Where an overlay opens from: the touch that opened it, if one ended just now. */
export function overlayOpenPoint(): { x: number; y: number } | null {
  const touch = takeOrigin();
  return touch ? { x: touch.x, y: touch.y } : null;
}
/** Where an overlay closes into: a swipe or the back button reverses its opening; a tapped control takes it. */
export function overlayClosePoint(openedAt: { x: number; y: number } | null) {
  if (trackedSwipe()) return openedAt;
  return overlayOpenPoint() ?? openedAt;
}

/** A ripple for an overlay inside a page: it grows out of a touch into the overlay's own frame, follows a back drag
 * and shrinks back into a point when it closes. With `closedAt` 0, `value` is the opening progress (0 closed, 1 open);
 * otherwise it is a back distance that reaches `closedAt` when the overlay has shrunk away. The overlay's position in
 * the frame comes from its layout plus the offset of its parent. */
export function useOverlayRipple(value: SharedValue<number>, { closedAt = 0, offsetX = 0, offsetY = 0 }: { closedAt?: number; offsetX?: number; offsetY?: number } = {}) {
  const ox = useSharedValue(FRAME_W / 2), oy = useSharedValue(FRAME_H - 40);
  const box = useSharedValue({ left: 0, top: 0, w: FRAME_W, h: FRAME_H, measured: 0 });
  // Each style reads its shared values directly, so Reanimated tracks every one of them.
  const style = useAnimatedStyle(() => {
    'worklet';
    const b = box.value, v = closedAt ? value.value / closedAt : 1 - value.value;
    if (!b.measured) return { opacity: 0 };
    const f = closingFrame(v, 1, ox.value, oy.value, b.left + offsetX, b.top + offsetY, b.w, b.h);
    return { opacity: f.opacity, borderRadius: f.radius, transform: [{ translateX: f.tx }, { translateY: f.ty }, { scaleX: f.sx }, { scaleY: f.sy }] };
  });
  const ghost = useAnimatedStyle(() => {
    'worklet';
    const b = box.value, v = closedAt ? value.value / closedAt : 1 - value.value;
    return { opacity: b.measured ? closingFrame(v, 1, ox.value, oy.value, b.left + offsetX, b.top + offsetY, b.w, b.h).ghost : 0 };
  });
  // One object per overlay, so callbacks that use it stay stable across renders.
  return useMemo(() => ({
    style, ghost, transformOrigin: 'left top' as const,
    /** Aim the ripple at a point in the frame (where it grows from, or shrinks into); none means the bottom hint row. */
    aim: (point: { x: number; y: number } | null | undefined) => {
      const target = closeTarget(point ? { x: point.x, y: point.y, dir: 'center' } : null);
      ox.set(target.x); oy.set(target.y);
    },
    onLayout: (e: { nativeEvent: { layout: { x: number; y: number; width: number; height: number } } }) => {
      const { x, y, width, height } = e.nativeEvent.layout;
      if (width > 0 && height > 0) box.set({ left: x, top: y, w: width, h: height, measured: 1 });
    },
  }), [style, ghost, ox, oy, box]);
}
