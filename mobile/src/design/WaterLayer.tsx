// Claude (Anthropic), 2026-12-05: the Motion Lab's "Water drop" page motion. One progress value p (0 closed, 1 open,
// overshooting past 1) and its speed v drive a page: a rippling edge (drawn with react-native-svg) grows out of the
// control that opened it, the control's colour covers the page and fades while the page's content fades in, and the
// page squashes slightly along the motion. React Native cannot clip a view to that edge, so the live content is clipped
// by a circle just inside the edge's troughs; the edge itself is drawn filled with the page colour (below the content)
// and the control's colour (above it). The spring is the lab's own integrator, stepped on the UI thread every frame.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import * as ReactNative from 'react-native';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import type { WaterEdgeProps } from '../../modules/outloud-water';
import Svg, { Path } from 'react-native-svg';
import * as Reanimated from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import {
  closingParams, edgeHidden, farthestCorner, settled, staggerEnd, staggerFrame, staggers, stepSpring, WATER, waterContent, waterEdge,
  waterGhost, waterPath, waterSquash,
} from './waterDrop';

// Read through the namespace, with plain fallbacks, so screens still load where a test stands in for Reanimated.
const R = Reanimated as Partial<typeof Reanimated> & Pick<typeof Reanimated, 'default' | 'useAnimatedStyle' | 'useSharedValue'>;
const Animated = R.default;
const { useAnimatedStyle, useSharedValue } = R;
const useReducedMotion = R.useReducedMotion ?? (() => false);
const runOnJS: typeof Reanimated.runOnJS = R.runOnJS ?? (fn => fn) as typeof Reanimated.runOnJS;
const useAnimatedProps: typeof Reanimated.useAnimatedProps = R.useAnimatedProps ?? (((fn: () => object) => fn()) as unknown as typeof Reanimated.useAnimatedProps);
const noFrames = { setActive: (_on: boolean) => undefined, isActive: false, callbackId: -1 };
const useFrameCallback: typeof Reanimated.useFrameCallback = R.useFrameCallback ?? ((() => noFrames) as unknown as typeof Reanimated.useFrameCallback);
const useAnimatedReaction: typeof Reanimated.useAnimatedReaction = R.useAnimatedReaction ?? (() => undefined);
const AnimatedPath = R.default?.createAnimatedComponent ? R.default.createAnimatedComponent(Path) : Path;
// Claude (Anthropic), 2026-12-12 (lag on John's Galaxy): on Android the edge is a native view drawn on the hardware
// canvas; react-native-svg redrew a full-screen bitmap on the UI thread for every frame of the drop. Same shape.
let WaterEdgeView: ComponentType<WaterEdgeProps> | null = null;
// eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded lazily so plain Node tests skip the native module
try { WaterEdgeView = (require('../../modules/outloud-water') as { WaterEdgeView: ComponentType<WaterEdgeProps> | null }).WaterEdgeView; } catch { WaterEdgeView = null; }
const AnimatedEdge = WaterEdgeView && R.default?.createAnimatedComponent ? R.default.createAnimatedComponent(WaterEdgeView) : null;
const processColor = (ReactNative as { processColor?: (color: string) => unknown }).processColor;
const colorNumber = (color: string) => { const n = processColor?.(color); return typeof n === 'number' ? n : 0; };

/** Shared values of one water motion. `moving` is 0 only while the page rests fully open. */
export type WaterMotion = {
  p: SharedValue<number>; v: SharedValue<number>; clock: SharedValue<number>; target: SharedValue<number>;
  anim: SharedValue<number>; stag: SharedValue<number>; stagEnd: SharedValue<number>; moving: SharedValue<number>;
  /** Number of staggered blocks on the page; 1 once the page has been sent closed. */
  count: SharedValue<number>; closing: SharedValue<number>;
};
export type WaterControl = {
  motion: WaterMotion;
  /** Spring to `target` (1 open, 0 closed) starting with speed `v0` (progress per second). */
  animate: (target: number, v0?: number, options?: { stagger?: boolean; onDone?: () => void }) => void;
  /** Hold the page at progress `p` (a finger is moving it). */
  hold: (p: number) => void;
  /** Put the page at rest, fully open (1) or closed (0), without motion. */
  settle: (to: number) => void;
  /** Whether the edge is drawn: from the first movement until the page rests open again. */
  live: boolean;
  /** Draw the edge before a finger moves the page from the UI thread. */
  wake: () => void;
};

/** One water motion: the lab's spring stepped on the UI thread, settling exactly as the lab decides. */
export function useWaterMotion(initial: number): WaterControl {
  const p = useSharedValue(initial), v = useSharedValue(0), clock = useSharedValue(0), target = useSharedValue(initial);
  const anim = useSharedValue(0), stag = useSharedValue(0), stagEnd = useSharedValue(0), moving = useSharedValue(initial === 1 ? 0 : 1);
  const count = useSharedValue(0), closing = useSharedValue(0);
  const reduced = useReducedMotion();
  const done = useRef<(() => void) | null>(null);
  const frames = useRef<{ setActive: (on: boolean) => void } | null>(null);
  // The edge layers exist only while the page moves; a page at rest is plain views.
  const [live, setLive] = useState(initial !== 1);
  const finished = useCallback((to: number) => {
    frames.current?.setActive(false);
    if (to === 1) { moving.set(0); setLive(false); }
    const callback = done.current; done.current = null;
    callback?.();
  }, [moving]);
  const frame = useFrameCallback(info => {
    'worklet';
    if (!anim.get()) return;
    const dt = Math.min(0.05, (info.timeSincePreviousFrame ?? 16.7) / 1000);
    clock.set(clock.get() + dt);
    const to = target.get(), closing = to === 0;
    const spring = closing ? closingParams(WATER.zeta, WATER.resp) : { zeta: WATER.zeta, resp: WATER.resp };
    const next = stepSpring(p.get(), v.get(), to, spring.zeta, spring.resp, dt);
    const np = closing && next.p < 0 ? 0 : next.p;
    p.set(np); v.set(next.v);
    if (!settled(np, next.v, to)) return;
    p.set(to); v.set(0);
    // An opening keeps running until its staggered content has landed.
    if (stag.get() && clock.get() < stagEnd.get()) return;
    anim.set(0); stag.set(0);
    runOnJS(finished)(to);
  }, false);
  useEffect(() => { frames.current = frame; });
  const control = useMemo<WaterControl>(() => ({
    motion: { p, v, clock, target, anim, stag, stagEnd, moving, count, closing },
    animate: (to, v0 = 0, options = {}) => {
      done.current = options.onDone ?? null;
      setLive(true);
      const staggering = !!options.stagger && to === 1 && staggers(p.get(), v0);
      target.set(to); v.set(v0); clock.set(0); moving.set(1); closing.set(to === 0 ? 1 : 0);
      stag.set(staggering ? 1 : 0); stagEnd.set(staggerEnd(count.get(), WATER.resp));
      if (reduced || frame.callbackId === -1) {
        // Reduced motion (and tests without a frame clock) jump to the end, as the lab does.
        anim.set(0); stag.set(0); p.set(to); v.set(0);
        finished(to);
        return;
      }
      anim.set(1);
      frame.setActive(true);
    },
    hold: next => { setLive(true); anim.set(0); stag.set(0); v.set(0); moving.set(1); p.set(next); },
    settle: to => {
      frame.setActive(false); done.current = null;
      anim.set(0); stag.set(0); v.set(0); p.set(to); target.set(to); closing.set(to === 0 ? 1 : 0); moving.set(to === 1 ? 0 : 1);
      setLive(to !== 1);
    },
    live,
    wake: () => setLive(true),
  }), [p, v, clock, target, anim, stag, stagEnd, moving, count, closing, reduced, frame, finished, live]);
  return control;
}

/** A water motion that follows a progress the page already animates (0 closed, 1 open) instead of its own spring:
 * Claude (Anthropic), 2026-12-05, for the presentation page, whose opening and return to Home keep their own timing and
 * finger tracking. The speed is measured frame by frame while the progress moves; the edge is drawn only then. */
export function useFollowWater(progress: SharedValue<number>): { motion: WaterMotion; live: boolean } {
  // A test stand-in for a derived value may only offer `.value`.
  const initial = typeof progress.get === 'function' ? progress.get() : progress.value;
  const p = useSharedValue(initial), v = useSharedValue(0), clock = useSharedValue(0), target = useSharedValue(1);
  const anim = useSharedValue(0), stag = useSharedValue(0), stagEnd = useSharedValue(0), moving = useSharedValue(initial < 1 ? 1 : 0);
  const count = useSharedValue(0), closing = useSharedValue(0), following = useSharedValue(0), still = useSharedValue(0), last = useSharedValue(initial);
  const [live, setLive] = useState(initial < 1);
  const frames = useRef<{ setActive: (on: boolean) => void } | null>(null);
  const begin = useCallback(() => { setLive(true); frames.current?.setActive(true); }, []);
  const end = useCallback((open: boolean) => { frames.current?.setActive(false); if (open) setLive(false); }, []);
  const frame = useFrameCallback(info => {
    'worklet';
    if (!following.get()) return;
    const dt = Math.max(0.001, Math.min(0.05, (info.timeSincePreviousFrame ?? 16.7) / 1000));
    const now = p.get(), change = now - last.get();
    last.set(now);
    // A light smoothing keeps the ripple from flickering with uneven frames.
    v.set(v.get() * 0.5 + (change / dt) * 0.5);
    clock.set(clock.get() + dt);
    still.set(Math.abs(change) < 1e-4 ? still.get() + 1 : 0);
    // Rest after a few unchanged frames.
    if (still.get() < 4) return;
    following.set(0); v.set(0);
    runOnJS(end)(now >= 0.999);
  }, false);
  useEffect(() => { frames.current = frame; });
  useAnimatedReaction(() => progress.value, (now, before) => {
    'worklet';
    p.set(now);
    moving.set(now < 0.999 ? 1 : 0);
    if (before === null || before === undefined || now === before || following.get()) return;
    following.set(1); still.set(0); moving.set(1);
    runOnJS(begin)();
  }, [progress]);
  const motion = useMemo(() => ({ p, v, clock, target, anim, stag, stagEnd, moving, count, closing }), [p, v, clock, target, anim, stag, stagEnd, moving, count, closing]);
  return { motion, live };
}

/** The staggered entrance of a page's main blocks while it opens from a tap. */
const WaterStaggerContext = createContext<WaterMotion | null>(null);
/** Style for the `index`-th block of the page (0 first); identity outside a water opening. */
export function useWaterStagger(index: number) {
  const motion = useContext(WaterStaggerContext);
  useEffect(() => {
    if (motion && motion.count.get() < index + 1) motion.count.set(index + 1);
  }, [motion, index]);
  return useAnimatedStyle(() => {
    if (!motion || !motion.stag.get()) return { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] };
    const f = staggerFrame(motion.clock.get(), index, WATER.zeta, WATER.resp);
    return { opacity: f.opacity, transform: [{ translateY: f.translateY }, { scale: f.scale }] };
  });
}

/** A block of a page that follows the page in as it opens from a tap (the lab's "Content follows in a ripple"). */
export function Stagger({ index, style, children, pointerEvents, onLayout }: { index: number; style?: object; children?: ReactNode; pointerEvents?: 'auto' | 'box-none' | 'none'; onLayout?: (e: LayoutChangeEvent) => void }) {
  const stagger = useWaterStagger(index);
  return <Animated.View pointerEvents={pointerEvents} onLayout={onLayout} style={[style, stagger]}>{children}</Animated.View>;
}

/** A page (or a sheet or card inside one) in a water motion. `ox`/`oy` are the origin inside the w×h box. */
export function WaterFrame({ motion, live = true, ox, oy, rmax, width, height, surface, ghost, children, pointerEvents = 'auto', style }: {
  motion: WaterMotion; live?: boolean; ox: number; oy: number; rmax: number; width: number; height: number;
  surface: string; ghost: string; children: ReactNode; pointerEvents?: 'auto' | 'box-none' | 'none'; style?: object;
}) {
  // The lens is a circle around the origin, big enough to hold the whole box when it rests at scale 1.
  const lens = Math.max(1, rmax * 1.06);
  // Each updater reads the shared values itself, so Reanimated tracks them. An edge that cannot be seen is not
  // rebuilt (Claude, 2026-12-05, for lag): the page colour once the content covers the whole box, and the control's
  // colour once it has faded out. Redrawing a full-screen path is the costliest part of a frame.
  const native = !!AnimatedEdge;
  const below = useAnimatedProps((): { d?: string; r?: number; amp?: number; ph?: number } => {
    const e = waterEdge(motion.p.get(), motion.v.get(), rmax);
    if (motion.moving.get() && edgeHidden(e.r, e.amp, rmax, waterContent(motion.p.get()))) return {};
    if (native) return { r: e.r, amp: e.amp, ph: motion.clock.get() * 7 };
    return { d: waterPath(ox, oy, e.r, e.amp, motion.clock.get() * 7) };
  });
  const above = useAnimatedProps((): { d?: string; r?: number; amp?: number; ph?: number } => {
    const e = waterEdge(motion.p.get(), motion.v.get(), rmax);
    if (motion.moving.get() && waterGhost(motion.p.get()) <= 0) return {};
    if (native) return { r: e.r, amp: e.amp, ph: motion.clock.get() * 7 };
    return { d: waterPath(ox, oy, e.r, e.amp, motion.clock.get() * 7) };
  });
  const frameStyle = useAnimatedStyle(() => {
    const w = motion.moving.get() ? waterSquash(motion.v.get()) : 0;
    return { transform: [{ scaleX: 1 + w }, { scaleY: 1 - w }] };
  });
  const edgeBelow = useAnimatedStyle(() => ({ opacity: motion.moving.get() ? 1 : 0 }));
  const edgeAbove = useAnimatedStyle(() => ({ opacity: motion.moving.get() ? waterGhost(motion.p.get()) : 0 }));
  // The live content shows inside the circle that touches the edge's troughs, so it never spills past the edge.
  const lensScale = (pv: number, vv: number, moving: number) => {
    'worklet';
    if (!moving) return 1;
    const e = waterEdge(pv, vv, rmax);
    return Math.max(1 / 60, Math.max(0, e.r - e.amp) / lens);
  };
  const outer = useAnimatedStyle(() => ({ transform: [{ scale: lensScale(motion.p.get(), motion.v.get(), motion.moving.get()) }] }));
  const inner = useAnimatedStyle(() => {
    const moving = motion.moving.get();
    return { opacity: moving ? waterContent(motion.p.get()) : 1,
      transform: [{ scale: 1 / lensScale(motion.p.get(), motion.v.get(), moving) }] };
  });
  const box = { width, height };
  return <Animated.View pointerEvents={pointerEvents} style={[styles.frame, box, { transformOrigin: [ox, oy, 0] }, frameStyle, style]}>
    {live && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, edgeBelow]}>
      {AnimatedEdge ? <AnimatedEdge style={StyleSheet.absoluteFill} animatedProps={below} ox={ox} oy={oy} fill={colorNumber(surface)} />
        : <Svg width={width} height={height}><AnimatedPath animatedProps={below} fill={surface} /></Svg>}
    </Animated.View>}
    <Animated.View pointerEvents="box-none" style={[styles.lens, { left: ox - lens, top: oy - lens, width: 2 * lens, height: 2 * lens, borderRadius: lens }, outer]}>
      <Animated.View pointerEvents="box-none" renderToHardwareTextureAndroid={live}
        style={[styles.content, { left: lens - ox, top: lens - oy, width, height, transformOrigin: [ox, oy, 0] }, inner]}>
        <WaterStaggerContext.Provider value={motion}>{children}</WaterStaggerContext.Provider>
      </Animated.View>
    </Animated.View>
    {live && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, edgeAbove]}>
      {AnimatedEdge ? <AnimatedEdge style={StyleSheet.absoluteFill} animatedProps={above} ox={ox} oy={oy} fill={colorNumber(ghost)} />
        : <Svg width={width} height={height}><AnimatedPath animatedProps={above} fill={ghost} /></Svg>}
    </Animated.View>}
  </Animated.View>;
}

type Box = { x: number; y: number; w: number; h: number };
/** An overlay inside a page (a sheet, a card or a whole-page layer) in a water motion. `style` places it; `origin` is
 * where it grows from, in the coordinates of its parent plus `offset`. With `fit`, the overlay is as tall as its content
 * (a bottom sheet): the content is measured first, then the motion is drawn in its box. `onBox` reports the box, for a
 * drag whose length is the sheet's height. */
export function WaterOverlay({ control, origin, offset, surface, ghost, style, fit = false, size, radius = 0, pointerEvents = 'box-none', onBox, children }: {
  control: WaterControl; origin: { x: number; y: number }; offset?: { x: number; y: number }; surface: string; ghost: string;
  style?: object; fit?: boolean; radius?: number; pointerEvents?: 'auto' | 'box-none' | 'none'; onBox?: (box: Box) => void; children: ReactNode;
  /** The overlay's place in its parent when it is known up front (a whole-page layer), so nothing waits for layout. */
  size?: { x?: number; y?: number; w: number; h: number };
}) {
  const [measured, setBox] = useState<Box | null>(null);
  const box = measured ?? (size ? { x: size.x ?? 0, y: size.y ?? 0, w: size.w, h: size.h } : null);
  const keep = (next: Box) => {
    if (!(next.w > 0 && next.h > 0)) return;
    setBox(current => current && Math.abs(current.x - next.x) < 0.5 && Math.abs(current.y - next.y) < 0.5
      && Math.abs(current.w - next.w) < 0.5 && Math.abs(current.h - next.h) < 0.5 ? current : next);
    onBox?.(next);
  };
  const outer = (e: LayoutChangeEvent) => {
    const { x, y, width, height } = e.nativeEvent.layout;
    keep({ x, y, w: width, h: fit && box ? box.h : height });
  };
  // A sheet's height follows its content.
  const inner = (e: LayoutChangeEvent) => {
    const { height } = e.nativeEvent.layout;
    if (box && Math.abs(height - box.h) >= 0.5) keep({ ...box, h: height, y: box.y + box.h - height });
  };
  if (fit && !box) {
    return <View pointerEvents="none" style={[style, styles.measuring]} onLayout={outer}>{children}</View>;
  }
  const ox = origin.x - (offset?.x ?? 0) - (box?.x ?? 0), oy = origin.y - (offset?.y ?? 0) - (box?.y ?? 0);
  return <View pointerEvents={pointerEvents} style={[style, fit && box && { height: box.h }, radius > 0 && { borderTopLeftRadius: radius, borderTopRightRadius: radius, overflow: 'hidden' }]}
    onLayout={size && !fit ? undefined : outer}>
    {box && <WaterFrame motion={control.motion} live={control.live} ox={ox} oy={oy} rmax={farthestCorner(ox, oy, box.w, box.h)} width={box.w} height={box.h}
      surface={surface} ghost={ghost} pointerEvents="box-none">
      {fit ? <View pointerEvents="box-none" style={styles.fitted} onLayout={inner}>{children}</View> : children}
    </WaterFrame>}
  </View>;
}

const styles = StyleSheet.create({
  measuring: { opacity: 0 },
  fitted: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  frame: { position: 'absolute', left: 0, top: 0 },
  lens: { position: 'absolute', overflow: 'hidden', transformOrigin: 'center' },
  content: { position: 'absolute' },
});
