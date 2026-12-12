// Claude (Anthropic), 2026-12-05: the dark/light switch as water (JJ asked for a new animation). The new theme's colour
// floods out of the theme icon with the Water drop edge until it covers the screen; the theme changes under it; then the
// flood fades and the page shows in its new colours. The shell draws the flood above every page; without the shell (or
// with reduced motion) the theme changes at once.
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import * as Reanimated from 'react-native-reanimated';
import { useFrame } from './frame';
import { FRAME_H, FRAME_W } from './tokens';
import { farthestCorner, stepSpring, WATER } from './waterDrop';
import { FLOOD_FADE_MS, floodCovers, floodPath } from './waterRipple';

const R = Reanimated as Partial<typeof Reanimated> & Pick<typeof Reanimated, 'default' | 'useAnimatedStyle' | 'useSharedValue'>;
const Animated = R.default;
const { useAnimatedStyle, useSharedValue } = R;
const useReducedMotion = R.useReducedMotion ?? (() => false);
const runOnJS: typeof Reanimated.runOnJS = R.runOnJS ?? (fn => fn) as typeof Reanimated.runOnJS;
const withTiming: typeof Reanimated.withTiming = R.withTiming ?? ((value => value) as typeof Reanimated.withTiming);
const useAnimatedProps: typeof Reanimated.useAnimatedProps = R.useAnimatedProps ?? (((fn: () => object) => fn()) as unknown as typeof Reanimated.useAnimatedProps);
const noFrames = { setActive: (_on: boolean) => undefined, isActive: false, callbackId: -1 };
const useFrameCallback: typeof Reanimated.useFrameCallback = R.useFrameCallback ?? ((() => noFrames) as unknown as typeof Reanimated.useFrameCallback);
const AnimatedPath = R.default?.createAnimatedComponent ? R.default.createAnimatedComponent(Path) : Path;

type Flood = (at: { x: number; y: number }, color: string, swap: () => void) => boolean;
let host: Flood | null = null;
/** Flood the screen with `color` out of `at` (design points) and run `swap` once it is covered. False when no flood can
 * be drawn here; the caller then swaps at once. */
export function runThemeFlood(at: { x: number; y: number }, color: string, swap: () => void) {
  return host ? host(at, color, swap) : false;
}

export function ThemeFloodHost() {
  const reduced = useReducedMotion();
  const frame = useFrame();
  const height = frame.compact ? 760 : FRAME_H;
  const p = useSharedValue(0), v = useSharedValue(0), clock = useSharedValue(0), on = useSharedValue(0), fade = useSharedValue(1);
  const [flood, setFlood] = useState<{ x: number; y: number; color: string } | null>(null);
  const swapRef = useRef<(() => void) | null>(null);
  const frames = useRef<{ setActive: (active: boolean) => void } | null>(null);
  const finish = useCallback(() => setFlood(null), []);
  const covered = useCallback(() => {
    frames.current?.setActive(false);
    const swap = swapRef.current; swapRef.current = null;
    swap?.();
    // Fade once the new theme has rendered under the flood.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      fade.set(withTiming(0, { duration: FLOOD_FADE_MS }, done => { if (done) runOnJS(finish)(); }));
    }));
  }, [fade, finish]);
  const stepper = useFrameCallback(info => {
    'worklet';
    if (!on.get()) return;
    const dt = Math.min(0.05, (info.timeSincePreviousFrame ?? 16.7) / 1000);
    clock.set(clock.get() + dt);
    const next = stepSpring(p.get(), v.get(), 1, WATER.zeta, WATER.resp, dt);
    p.set(next.p); v.set(next.v);
    if (!floodCovers(next.p)) return;
    on.set(0);
    runOnJS(covered)();
  }, false);
  useEffect(() => { frames.current = stepper; });
  useEffect(() => {
    const run: Flood = (at, color, swap) => {
      if (reduced || stepper.callbackId === -1) return false;
      // A second tap while the screen is flooding waits for this flood.
      if (swapRef.current) return true;
      swapRef.current = swap;
      p.set(0); v.set(0); clock.set(0); fade.set(1); on.set(1);
      setFlood({ x: at.x, y: at.y, color });
      stepper.setActive(true);
      return true;
    };
    host = run;
    return () => { if (host === run) host = null; };
  }, [reduced, stepper, p, v, clock, fade, on]);
  // The flood covers the whole phone, past the app's design frame: under the status bar and the navigation bar too
  // (JJ, 2026-12-05). Coordinates below are in the bleed box, whose corner is the screen's corner.
  const bleed = { x: -frame.left / frame.s, y: -frame.top / frame.s, w: Math.max(FRAME_W, frame.width / frame.s), h: Math.max(height, frame.height / frame.s) };
  const x = (flood?.x ?? 0) - bleed.x, y = (flood?.y ?? 0) - bleed.y;
  const rmax = farthestCorner(x, y, bleed.w, bleed.h);
  const edge = useAnimatedProps(() => ({ d: floodPath(x, y, p.get(), v.get(), rmax, clock.get()) }));
  const fading = useAnimatedStyle(() => ({ opacity: fade.get() }));
  if (!flood) return null;
  return <Animated.View pointerEvents="none" style={[styles.layer, { left: bleed.x, top: bleed.y, width: bleed.w, height: bleed.h }, fading]}>
    <View style={StyleSheet.absoluteFill}>
      <Svg width={bleed.w} height={bleed.h}><AnimatedPath animatedProps={edge} fill={flood.color} /></Svg>
    </View>
  </Animated.View>;
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', zIndex: 80, overflow: 'hidden' },
});
