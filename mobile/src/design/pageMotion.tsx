// Claude (Anthropic), 2026-12-04: origin-aware page entrances ("Edges and corners" from the Motion Lab).
// A page opens out of the control you touched: controls near the left or right edge slide their page in from that
// edge, controls in the bottom corners pop it out of the corner, the bottom band raises it, and anything else grows it
// out of the touch. An upward swipe raises the next page with the swipe's speed. The page underneath steps back while
// the new one arrives. Presentation only: navigation, data and the Home → presentation opening are unchanged.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import * as RN from 'react-native';
import { Easing } from 'react-native-reanimated';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { FRAME_H, FRAME_W } from './tokens';
import { useFrame } from './frameContext';
import { useTheme } from './theme';
import { finishSwipeCloseSound, haptic, playSound, warmSounds } from './feedback';
import { idleFor, PAGE_SPRING, subscribeActivity, swipedJustNow, touchEnded, touchMoved, touchOriginMeasured, touchStarted, type EntryDir, type PageOrigin } from './touchTrack';
import { rippleClipLayout } from './pageClosing';
// Touch tracking lives in touchTrack.ts; these stay importable from here.
export { entryDirFor, flickFactor, idleFor, originFromTrack, PAGE_SPRING, releaseVelocity, speedFactor, subscribeActivity, swipedJustNow, takeOrigin, trackedSwipe } from './touchTrack';
export type { EntryDir, PageOrigin } from './touchTrack';

// Read through the namespace, with plain fallbacks, so screens still load where a test stands in for Reanimated.
const R = Reanimated as Partial<typeof Reanimated> & Pick<typeof Reanimated, 'default' | 'useAnimatedStyle' | 'useSharedValue'>;
const UIManager = (RN as typeof RN & { UIManager?: { measureInWindow?: (tag: number, callback: (x: number, y: number, width: number, height: number) => void) => void } }).UIManager
  ?? ((RN as typeof RN & { default?: { UIManager?: { measureInWindow?: (tag: number, callback: (x: number, y: number, width: number, height: number) => void) => void } } }).default?.UIManager);
const Animated = R.default;
const { useAnimatedStyle, useSharedValue } = R;
const useReducedMotion = R.useReducedMotion ?? (() => false);
const useAnimatedReaction: typeof Reanimated.useAnimatedReaction = R.useAnimatedReaction ?? (() => undefined);
const cancelAnimation = R.cancelAnimation ?? (() => undefined);
const runOnJS: typeof Reanimated.runOnJS = R.runOnJS ?? (fn => fn) as typeof Reanimated.runOnJS;

export const DIR_CODE: Record<EntryDir, number> = { left: 1, right: 2, bottom: 3, 'corner-bl': 4, 'corner-br': 5, center: 6 };
export const PAGE_PUSH_UP = 7;

/** Records where each touch starts and how it moves, without taking part in the gesture. `onTouchesDone` runs when the
 * last finger leaves the screen (lifted or cancelled). */
export function TouchTracker({ children, onTouchesDone }: { children: ReactNode; onTouchesDone?: () => void }) {
  const frame = useFrame();
  const point = (e: GestureResponderEvent) => {
    const touch = e.nativeEvent.changedTouches?.[0] ?? e.nativeEvent;
    return { x: (touch.pageX - frame.left) / frame.s, y: (touch.pageY - frame.top) / frame.s };
  };
  return <View style={StyleSheet.absoluteFill}
    onTouchStart={e => {
      if (e.nativeEvent.touches?.length > 1) return;
      const { x, y } = point(e);
      const touchId = touchStarted(x, y);
      const target = e.nativeEvent.target;
      if (typeof target === 'number') UIManager?.measureInWindow?.(target, (left, top, width, height) => {
        if (width > 0 && height > 0) touchOriginMeasured((left + width / 2 - frame.left) / frame.s,
          (top + height / 2 - frame.top) / frame.s, Math.min(width, height) / (2 * frame.s), touchId);
      });
      warmSounds();
    }}
    onTouchMove={e => { const { x, y } = point(e); touchMoved(x, y); }}
    onTouchEnd={e => { touchEnded(); if (!e.nativeEvent.touches?.length) onTouchesDone?.(); }}
    onTouchCancel={e => { touchEnded(true); if (!e.nativeEvent.touches?.length) onTouchesDone?.(); }}>
    {children}
  </View>;
}

/** Counts up once after four seconds without a touch, then every six seconds, at most three times per pause. */
export function useIdleBeat(enabled = true) {
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | null = null, count = 0;
    const arm = (delay: number) => { if (timer) clearTimeout(timer); timer = setTimeout(fire, Math.max(50, delay)); };
    const fire = () => {
      const idle = idleFor();
      if (idle < 3900) { arm(4000 - idle); return; }
      if (count >= 3) return;
      count++;
      setBeat(value => value + 1);
      arm(6000);
    };
    const unsubscribe = subscribeActivity(() => { count = 0; arm(4000); });
    arm(4000 - idleFor());
    return () => { if (timer) clearTimeout(timer); unsubscribe(); };
  }, [enabled]);
  return beat;
}

export type PageMotion = { p: SharedValue<number>; dir: SharedValue<number> };
/** The arriving page's progress, so the page beneath can step back with it. */
export const PageMotionContext = createContext<PageMotion | null>(null);
/** The origin of the page this subtree belongs to (null for pages that keep their own opening). */
export const PageOriginContext = createContext<PageOrigin | null>(null);

export function usePageMotion(): PageMotion {
  const p = useSharedValue(1), dir = useSharedValue(0);
  const [motion] = useState<PageMotion>(() => ({ p, dir }));
  return motion;
}

/** The page beneath an arriving page: it shrinks a little, moves aside for side pages, and darkens. */
export function useUnderlayDepth(motion: PageMotion, height = FRAME_H) {
  const depth = useAnimatedStyle(() => {
    const d = motion.dir.value, v = motion.p.value, g = Math.min(1, Math.max(0, v));
    if (d === PAGE_PUSH_UP) return { transform: [{ translateY: -height * g }, { scale: 1 }] };
    if (!d || d === DIR_CODE.bottom) return { transform: [{ translateX: 0 }, { scale: 1 }] };
    const scale = 1 - (d >= 4 ? 0.035 : 0.06) * Math.min(1.15, Math.max(0, v));
    return { transform: [{ translateX: d === 1 ? 40 * g : d === 2 ? -40 * g : 0 }, { scale }] };
  });
  return { depth };
}
export function UnderlayShade({ motion }: { motion: PageMotion }) {
  const { mode } = useTheme();
  const shade = useAnimatedStyle(() => ({ opacity: motion.dir.value && motion.dir.value !== PAGE_PUSH_UP ? (mode === 'dark' ? 0.45 : 0.22) * Math.min(1, Math.max(0, motion.p.value)) : 0 }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: mode === 'dark' ? '#000000' : '#121111' }, shade]} />;
}

const c01 = (x: number) => { 'worklet'; return Math.min(1, Math.max(0, x)); };
const lerp = (a: number, b: number, t: number) => { 'worklet'; return a + (b - a) * t; };

/** Keep the established page motion for ordinary routes. A grade-coloured route uses a small surface overlay so the
 * detailed screen remains stationary during its entrance. */
export function OriginEnter(props: {
  origin: PageOrigin; kind: unknown; children: ReactNode; style?: object; pointerEvents?: 'box-none' | 'auto';
}) {
  if (props.origin.ripple) return <RippleOriginEnter {...props} />;
  return props.origin.color ? <ColoredOriginEnter {...props} /> : <StandardOriginEnter {...props} />;
}

/** A measured circular aperture reveals a page while inverse-scaling its contents to keep them stationary. */
function RippleOriginEnter({ origin, kind, children, style, pointerEvents }: {
  origin: PageOrigin; kind: unknown; children: ReactNode; style?: object; pointerEvents?: 'box-none' | 'auto';
}) {
  const motion = useContext(PageMotionContext);
  const frame = useFrame();
  const reduced = useReducedMotion();
  const W = FRAME_W, H = frame.compact ? 760 : FRAME_H, minRadius = origin.radius ?? 22;
  const target = { x: origin.x, y: origin.y, radius: minRadius, dir: 'center' as EntryDir, ripple: true };
  const bounds = rippleClipLayout(target, H, W);
  const p = useSharedValue(kind ? 0 : 1);
  const [entered, setEntered] = useState(!kind);
  useAnimatedReaction(
    () => { 'worklet'; return kind ? p.value : -1; },
    value => { 'worklet'; if (value >= 0) motion?.p.set(value); },
    [kind],
  );
  useEffect(() => {
    let cancelled = false;
    const finish = () => { if (cancelled) return; setEntered(true); motion?.dir.set(0); };
    if (!kind) { cancelAnimation(p); p.set(1); return () => { cancelled = true; }; }
    if (reduced) {
      motion?.p.set(0); motion?.dir.set(0);
      if (R.withTiming) p.set(R.withTiming(1, { duration: 180 }, done => { 'worklet'; if (done) runOnJS(finish)(); }));
      else { p.set(1); finish(); }
      return () => { cancelled = true; cancelAnimation(p); };
    }
    motion?.p.set(0); motion?.dir.set(DIR_CODE.center);
    if (!R.withSpring) { p.set(1); finish(); return () => { cancelled = true; }; }
    // Give point ripples enough time to read; fast-flick input can still add pace.
    const f = Math.min(2, Math.max(0.75, (origin.f ?? 1) * (origin.motionScale ?? 1)));
    p.set(R.withSpring(1, { mass: 1, stiffness: PAGE_SPRING.stiffness * f * f, damping: PAGE_SPRING.damping * f,
      velocity: Math.min(3 * f, origin.v) }, done => { 'worklet'; if (done) runOnJS(finish)(); }));
    return () => { cancelled = true; cancelAnimation(p); };
  }, [kind, reduced]); // eslint-disable-line react-hooks/exhaustive-deps
  const clip = useAnimatedStyle(() => {
    'worklet';
    if (reduced) return { transform: [{ scale: 1 }] };
    const radius = minRadius + (bounds.outer - minRadius) * c01(p.value);
    return { transform: [{ scale: Math.max(0.001, radius / bounds.outer) }] };
  });
  const counter = useAnimatedStyle(() => {
    'worklet';
    if (reduced) return { transform: [{ scale: 1 }] };
    const radius = minRadius + (bounds.outer - minRadius) * c01(p.value);
    return { transform: [{ scale: bounds.outer / Math.max(minRadius, radius) }] };
  });
  const pageOpacity = useAnimatedStyle(() => ({ opacity: entered ? 1 : reduced ? c01(p.value) : origin.color ? c01((c01(p.value) - 0.78) / 0.22) : 1 }));
  const blob = useAnimatedStyle(() => {
    'worklet';
    const radius = minRadius + (bounds.outer - minRadius) * c01(p.value);
    return { opacity: 1 - c01((c01(p.value) - 0.82) / 0.18), transform: [{ scale: Math.max(0.001, radius / bounds.outer) }] };
  });
  const outer = { position: 'absolute' as const, left: bounds.left, top: bounds.top, width: bounds.diameter, height: bounds.diameter,
    borderRadius: bounds.outer, overflow: 'hidden' as const, transformOrigin: 'center' as const };
  const inner = { position: 'absolute' as const, left: bounds.contentLeft, top: bounds.contentTop, width: W, height: H,
    transformOrigin: [origin.x, origin.y, 0] as [number, number, number] };
  return <Animated.View pointerEvents={pointerEvents} style={[StyleSheet.absoluteFill, style]}>
    <Animated.View pointerEvents="box-none" style={[outer, clip]}>
      <Animated.View pointerEvents="box-none" style={[inner, counter, pageOpacity]}>{children}</Animated.View>
    </Animated.View>
    {!!origin.color && !entered && !reduced && <Animated.View pointerEvents="none" style={[outer, { backgroundColor: origin.color }, blob]} />}
  </Animated.View>;
}

/** Existing edge, corner and touch-origin entrances for the rest of the app. */
function StandardOriginEnter({ origin, kind, children, style, pointerEvents }: {
  origin: PageOrigin; kind: unknown; children: ReactNode; style?: object; pointerEvents?: 'box-none' | 'auto';
}) {
  const motion = useContext(PageMotionContext);
  const frame = useFrame();
  const { c } = useTheme();
  const reduced = useReducedMotion();
  const W = FRAME_W, H = frame.compact ? 760 : FRAME_H;
  const code = DIR_CODE[origin.dir];
  const initialProgress = origin.initialProgress ?? 0;
  const p = useSharedValue(kind && !reduced ? initialProgress : 1);
  const [entered, setEntered] = useState(!kind || reduced);
  useAnimatedReaction(
    () => { 'worklet'; return kind ? p.value : -1; },
    value => { 'worklet'; if (value >= 0) motion?.p.set(value); },
    [kind],
  );
  useEffect(() => {
    let cancelled = false;
    const finish = () => { if (cancelled) return; setEntered(true); motion?.dir.set(0); };
    if (!kind) { cancelAnimation(p); p.set(1); return () => { cancelled = true; }; }
    if (reduced) { cancelAnimation(p); p.set(1); finish(); return () => { cancelled = true; }; }
    motion?.p.set(initialProgress); motion?.dir.set(origin.push ? PAGE_PUSH_UP : code);
    // Continue a finger-driven Q&A push from its exact release position and speed. Keep a
    // longer settle with nonzero starting slope so the handoff does not pause or jump.
    if (origin.push && initialProgress > 0 && R.withTiming) {
      const duration = Math.max(720, Math.round(900 * (1 - initialProgress)));
      const remaining = Math.max(0.18, 1 - initialProgress);
      const startSlope = Math.max(0.35, Math.min(1.6, origin.v * duration / (1000 * remaining)));
      const easing = Easing.bezier(0.2, 0.2 * startSlope, 0.25, 1);
      p.set(R.withTiming(1, { duration, easing }, done => {
        'worklet';
        if (done) runOnJS(finish)();
      }));
      return () => { cancelled = true; cancelAnimation(p); };
    }
    // Keep the existing timing for button-opened Q&A pages.
    if (origin.push && R.withTiming) {
      p.set(R.withTiming(1, { duration: Math.max(180, Math.round(480 * (1 - initialProgress))) }, done => {
        'worklet';
        if (done) runOnJS(finish)();
      }));
      return () => { cancelled = true; cancelAnimation(p); };
    }
    if (!R.withSpring) { p.set(1); finish(); return () => { cancelled = true; }; }
    const f = Math.min(2, Math.max(0.58, (origin.f ?? 1) * (origin.motionScale ?? 1) * 0.68));
    p.set(R.withSpring(1, { mass: 1, stiffness: PAGE_SPRING.stiffness * f * f, damping: PAGE_SPRING.damping * f,
      velocity: Math.min(3 * f, origin.v) }, done => {
      'worklet';
      if (done) runOnJS(finish)();
    }));
    return () => { cancelled = true; cancelAnimation(p); };
  }, [kind, reduced, initialProgress]); // eslint-disable-line react-hooks/exhaustive-deps
  const ox = origin.x - 22, oy = origin.y - 22, ow = 44, oh = 44;
  const page = useAnimatedStyle(() => {
    const v = p.value, g = c01(v);
    if (code === 1) return { transform: [{ translateX: -(1 - v) * W }] };
    if (code === 2) return { transform: [{ translateX: (1 - v) * W }] };
    if (code === 3) return { transform: [{ translateY: (1 - v) * H }] };
    if (code === 4 || code === 5) {
      const scale = Math.max(0.001, g + Math.max(0, v - 1) * 0.35);
      return { borderRadius: Math.min(1200, lerp(260, 0, g) / Math.max(scale, 0.05)), transform: [{ scale }] };
    }
    const sx = lerp(ow / W, 1, v), sy = lerp(oh / H, 1, v);
    return { borderRadius: Math.min(1200, lerp(22, 0, g) / Math.max(0.05, (sx + sy) / 2)),
      transform: [{ translateX: lerp(ox, 0, v) }, { translateY: lerp(oy, 0, v) }, { scaleX: sx }, { scaleY: sy }] };
  });
  const content = useAnimatedStyle(() => {
    const g = c01(p.value);
    return { opacity: code <= 3 ? 1 : code === 6 ? c01((g - 0.22) / 0.45) : c01((g - 0.25) / 0.45) };
  });
  const ghost = useAnimatedStyle(() => {
    const g = c01(p.value);
    return { opacity: code <= 3 ? 0 : code === 6 ? 1 - c01((g - 0.05) / 0.4) : 1 - c01(g / 0.5) };
  });
  const transformOrigin = code === 4 ? 'left bottom' : code === 5 ? 'right bottom' : code === 6 ? 'left top' : 'center';
  const extension = code === 1 ? styles.extendLeft : code === 2 ? styles.extendRight : code === 3 ? styles.extendBottom : null;
  return <Animated.View pointerEvents={pointerEvents} style={[StyleSheet.absoluteFill, style,
    entered ? styles.rest : [code > 3 && styles.moving, { transformOrigin }, page]]}>
    {!entered && extension && <View pointerEvents="none" style={[extension, { backgroundColor: c.bg }]} />}
    <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, entered ? styles.rest : content]}>{children}</Animated.View>
    {!entered && code > 3 && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.raised }, ghost]} />}
  </Animated.View>;
}

/** A score-coloured ripple opens an individual slide review without scaling or clipping its full content tree. */
function ColoredOriginEnter({ origin, kind, children, style, pointerEvents }: {
  origin: PageOrigin; kind: unknown; children: ReactNode; style?: object; pointerEvents?: 'box-none' | 'auto';
}) {
  const motion = useContext(PageMotionContext);
  const frame = useFrame();
  const reduced = useReducedMotion();
  const W = FRAME_W, H = frame.compact ? 760 : FRAME_H;
  const p = useSharedValue(kind && !reduced ? 0 : 1);
  const [entered, setEntered] = useState(!kind || reduced);
  useAnimatedReaction(
    () => { 'worklet'; return kind ? p.value : -1; },
    value => { 'worklet'; if (value >= 0) motion?.p.set(value); },
    [kind],
  );
  useEffect(() => {
    let cancelled = false;
    const finish = () => { if (cancelled) return; setEntered(true); motion?.dir.set(0); };
    if (!kind) { cancelAnimation(p); p.set(1); return () => { cancelled = true; }; }
    if (reduced) { cancelAnimation(p); p.set(1); finish(); return () => { cancelled = true; }; }
    motion?.p.set(0); motion?.dir.set(DIR_CODE.center);
    if (!R.withSpring) { p.set(1); finish(); return () => { cancelled = true; }; }
    const f = Math.min(2, Math.max(0.58, (origin.f ?? 1) * (origin.motionScale ?? 1) * 0.68));
    p.set(R.withSpring(1, { mass: 1, stiffness: PAGE_SPRING.stiffness * f * f, damping: PAGE_SPRING.damping * f,
      velocity: Math.min(3 * f, origin.v) }, done => {
      'worklet';
      if (done) runOnJS(finish)();
    }));
    return () => { cancelled = true; cancelAnimation(p); };
  }, [kind, reduced]); // eslint-disable-line react-hooks/exhaustive-deps
  const ox = origin.x - 22, oy = origin.y - 22;
  const blob = useAnimatedStyle(() => {
    'worklet';
    const v = p.value, g = c01(v), sx = lerp(44 / W, 1, v), sy = lerp(44 / H, 1, v);
    return { opacity: 1 - c01((g - 0.82) / 0.18),
      borderRadius: Math.min(1200, lerp(22, 0, g) / Math.max(0.05, (sx + sy) / 2)),
      transform: [{ translateX: lerp(ox, 0, v) }, { translateY: lerp(oy, 0, v) }, { scaleX: sx }, { scaleY: sy }] };
  });
  const content = useAnimatedStyle(() => ({ opacity: c01((c01(p.value) - 0.78) / 0.22) }));
  return <Animated.View pointerEvents={pointerEvents} style={[StyleSheet.absoluteFill, style]}>
    <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, entered ? styles.rest : content]}>{children}</Animated.View>
    {!entered && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: origin.color, transformOrigin: 'left top' }, blob]} />}
  </Animated.View>;
}

/** One tick when a back or up swipe passes the point where releasing commits it, and one when it falls back. */
export function useSwipeThreshold(distance: SharedValue<number> | undefined, active: boolean, threshold: number) {
  const cross = (to: number) => {
    if (to) { playSound('tick'); haptic('segment-tick'); } else { playSound('tickDown'); haptic('segment-frequent-tick'); }
  };
  // OpenAI Codex, 2026-12-04: keep threshold reactions on the UI runtime and bridge only the JS feedback callback.
  useAnimatedReaction(
    () => { 'worklet'; return !active || !distance ? 0 : distance.value > threshold ? 1 : distance.value < -threshold ? -1 : 0; },
    (next, previous) => {
      'worklet';
      if (previous === null || previous === undefined || next === previous) return;
      runOnJS(cross)(next);
    },
    [active, threshold],
  );
}

/** A navigation sound and, after a swipe, the commit haptic. Called once per navigation by the shell, with the
 * speed-up of the flick that caused it so the sound lasts as long as the page's motion. */
export function navigationFeedback(kind: 'open' | 'close' | null, speed = 1) {
  const continuedSwipeClose = kind === 'close' && finishSwipeCloseSound();
  if (kind && !continuedSwipeClose) playSound(kind, { quietAfter: 140, speed });
  if (swipedJustNow()) haptic('gesture-end');
}

const styles = StyleSheet.create({
  rest: { opacity: 1 },
  moving: { overflow: 'hidden' },
  extendLeft: { position: 'absolute', top: 0, bottom: 0, right: '100%', width: 240 },
  extendRight: { position: 'absolute', top: 0, bottom: 0, left: '100%', width: 240 },
  extendBottom: { position: 'absolute', left: 0, right: 0, top: '100%', height: 320 },
});
