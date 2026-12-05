// Claude (Anthropic), 2026-12-03: small motion patterns used across the app — number rolling for scores,
// a page indicator whose active dot stretches into a pill, and typing dots while questions are written.
// Each one holds still when the phone asks for reduced motion.
import { memo, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import { Txt } from './frame';
import { EASE_SCREEN } from './tokens';

// Read through the namespace, with plain fallbacks, so screens still load where a test stands in for Reanimated.
const R = Reanimated as Partial<typeof Reanimated> & Pick<typeof Reanimated, 'default' | 'useAnimatedStyle' | 'useSharedValue' | 'withTiming'>;
const Animated = R.default;
const { useAnimatedStyle, useSharedValue, withTiming } = R;
const useReducedMotion = R.useReducedMotion ?? (() => false);
const withDelay: typeof Reanimated.withDelay = R.withDelay ?? ((_delay, animation) => animation);
const withRepeat: typeof Reanimated.withRepeat = R.withRepeat ?? (animation => animation);
const withSequence: typeof Reanimated.withSequence = R.withSequence ?? ((...animations: unknown[]) => animations.at(-1)) as typeof Reanimated.withSequence;
const easeOutCubic = R.Easing?.out?.(R.Easing.cubic) ?? EASE_SCREEN;
const runOnJS: typeof Reanimated.runOnJS = R.runOnJS ?? (fn => fn) as typeof Reanimated.runOnJS;
/** An ease that overshoots a little and settles, for things that pop into place. */
export const POP_EASE = R.Easing?.bezier?.(0.3, 1.55, 0.5, 1) ?? EASE_SCREEN;

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
export const ROLL_MS = 720;

/** Whole numbers whose digits roll upward into place, on first show and whenever the value changes. */
export const RollingNumber = memo(function RollingNumber({ value, style, animate = true }: { value: number; style: StyleProp<TextStyle>; animate?: boolean }) {
  const flat = StyleSheet.flatten(style) ?? {};
  const lineHeight = flat.lineHeight ?? Math.round((flat.fontSize ?? 16) * 1.15);
  const digits = String(Math.max(0, Math.round(value))).split('');
  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* Keyed from the right so the ones digit keeps its column when the number gains a digit. */}
      {digits.map((digit, i) => <DigitColumn key={digits.length - i} digit={Number(digit)} order={digits.length - 1 - i} animate={animate}
        lineHeight={lineHeight} style={style} />)}
    </View>
  );
});

function DigitColumn({ digit, order, lineHeight, style, animate }: { digit: number; order: number; lineHeight: number; style: StyleProp<TextStyle>; animate: boolean }) {
  const reduced = useReducedMotion();
  const y = useSharedValue(reduced || !animate ? digit : 0);
  useEffect(() => {
    if (!animate) { y.set(digit); return; }
    // Higher columns settle a little later, so the number reads as rolling rather than jumping.
    y.set(reduced ? digit : withDelay(order * 70, withTiming(digit, { duration: ROLL_MS, easing: easeOutCubic })));
  }, [animate, digit, order, reduced, y]);
  const roll = useAnimatedStyle(() => { 'worklet'; return { transform: [{ translateY: -y.value * lineHeight }] }; });
  return (
    <View style={{ height: lineHeight, overflow: 'hidden' }}>
      <Animated.View style={roll}>
        {DIGITS.map(d => <Txt key={d} verbatim maxFontSizeMultiplier={0} style={[style, { height: lineHeight }]}>{d}</Txt>)}
      </Animated.View>
    </View>
  );
}

/** One page-indicator dot; the active one stretches into a pill. */
export function PagerDot({ active, color, offColor, size = 6, activeWidth = 18, style }: {
  active: boolean; color: string; offColor: string; size?: number; activeWidth?: number; style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const t = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    t.set(reduced ? (active ? 1 : 0) : withTiming(active ? 1 : 0, { duration: 280, easing: EASE_SCREEN }));
  }, [active, reduced, t]);
  const grow = useAnimatedStyle(() => { 'worklet'; return { width: size + (activeWidth - size) * t.value }; });
  return <Animated.View style={[{ height: size, borderRadius: size / 2, backgroundColor: active ? color : offColor }, style, grow]} />;
}

/** A selected chip's fill: it swells out from the middle of the chip instead of switching on. */
export function ChipFill({ on, color, radius = 999 }: { on: boolean; color: string; radius?: number }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    t.set(reduced ? (on ? 1 : 0) : withTiming(on ? 1 : 0, { duration: on ? 260 : 180, easing: EASE_SCREEN }));
  }, [on, reduced, t]);
  const fill = useAnimatedStyle(() => { 'worklet'; return { opacity: t.value, transform: [{ scaleX: 0.7 + 0.3 * t.value }, { scaleY: 0.82 + 0.18 * t.value }] }; });
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { top: -1, left: -1, right: -1, bottom: -1, borderRadius: radius, backgroundColor: color }, fill]} />;
}

/** Three dots that rise in turn inside a speech bubble while something is being written. */
export function TypingDots({ color, bubble, label }: { color: string; bubble: string; label?: ReactNode }) {
  return (
    <View style={styles.typingWrap} accessibilityRole="progressbar">
      <View style={[styles.bubble, { backgroundColor: bubble }]}>
        {[0, 1, 2].map(i => <TypingDot key={i} index={i} color={color} />)}
      </View>
      {label}
    </View>
  );
}

function TypingDot({ index, color }: { index: number; color: string }) {
  const reduced = useReducedMotion();
  const lift = useSharedValue(0);
  useEffect(() => {
    if (reduced) { lift.set(0); return; }
    const up = withTiming(1, { duration: 240, easing: EASE_SCREEN });
    const down = withTiming(0, { duration: 240, easing: EASE_SCREEN });
    lift.set(withDelay(index * 160, withRepeat(withSequence(up, down, withTiming(0, { duration: 480 })), -1, false)));
  }, [index, lift, reduced]);
  const style = useAnimatedStyle(() => { 'worklet'; return { opacity: 0.45 + 0.55 * lift.value, transform: [{ translateY: -4 * lift.value }] }; });
  return <Animated.View style={[styles.typingDot, { backgroundColor: color }, style]} />;
}

/** Claude (Anthropic), 2026-12-04: pops its content into place after `index` steps, when `play` is set at mount. */
export function Reveal({ index, play, children, style }: { index: number; play: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [done, setDone] = useState(!play || reduced);
  const t = useSharedValue(done ? 1 : 0);
  useEffect(() => {
    if (done) return;
    let cancelled = false;
    const finish = () => { if (!cancelled) setDone(true); };
    t.set(withDelay(140 + index * 30, withTiming(1, { duration: 480, easing: POP_EASE }, finished => { 'worklet'; if (finished) runOnJS(finish)(); })));
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pop = useAnimatedStyle(() => { 'worklet'; return { opacity: Math.min(1, t.value * 1.8), transform: [{ scale: 0.4 + 0.6 * t.value }] }; });
  return <Animated.View style={[style, done ? styles.shown : pop]}>{children}</Animated.View>;
}

/** Claude (Anthropic), 2026-12-04: placeholder lines in the shape of text that is still on its way, gently pulsing. */
export function SkeletonLines({ color, widths = [0.92, 0.58] }: { color: string; widths?: number[] }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    t.set(withRepeat(withSequence(withTiming(1, { duration: 700, easing: EASE_SCREEN }), withTiming(0, { duration: 700, easing: EASE_SCREEN })), -1, false));
  }, [reduced, t]);
  const pulse = useAnimatedStyle(() => { 'worklet'; return { opacity: 0.45 + 0.35 * t.value }; });
  return <Animated.View style={[styles.skeleton, pulse]}>
    {widths.map((width, i) => <View key={i} style={[styles.skeletonLine, { width: `${Math.round(width * 100)}%`, backgroundColor: color }]} />)}
  </Animated.View>;
}

export type NudgeWay = 'up' | 'down' | 'side' | null;
/** Claude (Anthropic), 2026-12-04: a gesture hint's icon that moves once in its direction when `beat` changes. */
export function NudgeIcon({ way, beat, children }: { way: NudgeWay; beat: number; children: ReactNode }) {
  const reduced = useReducedMotion();
  const n = useSharedValue(0);
  useEffect(() => {
    if (!beat || !way || reduced) return;
    n.set(withSequence(withTiming(1, { duration: 200, easing: EASE_SCREEN }), withTiming(-0.35, { duration: 180, easing: EASE_SCREEN }), withTiming(0, { duration: 260, easing: EASE_SCREEN })));
  }, [beat, way, reduced, n]);
  const move = useAnimatedStyle(() => {
    'worklet';
    const d = 6 * n.value;
    return { transform: way === 'side' ? [{ translateX: d }] : [{ translateY: way === 'up' ? -d : d }] };
  });
  return <Animated.View pointerEvents="none" style={way ? move : undefined}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  shown: { opacity: 1 },
  skeleton: { marginTop: 9, gap: 7 },
  skeletonLine: { height: 10, borderRadius: 5 },
  row: { flexDirection: 'row' },
  typingWrap: { alignItems: 'center', gap: 10 },
  bubble: { minWidth: 64, height: 38, borderRadius: 19, borderBottomLeftRadius: 6, paddingHorizontal: 16, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 6, borderCurve: 'continuous' },
  typingDot: { width: 8, height: 8, borderRadius: 4 },
});
