// Small UI motions adapted from Jaewon's PR #76.
import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, * as Animation from 'react-native-reanimated';
import { Txt } from './frame';
import { EASE_SCREEN } from './tokens';

const { withDelay, withRepeat, withTiming, useAnimatedStyle, useReducedMotion, useSharedValue } = Animation;

const digits = '0123456789'.split('');

export function RollingScore({ value, lineHeight, style }: {
  value: number; lineHeight: number; style: StyleProp<TextStyle>;
}) {
  const number = String(Math.round(value));
  return <View style={styles.digitRow} importantForAccessibility="no-hide-descendants">
    {number.split('').map((digit, index) => <ScoreDigit key={number.length - index}
      digit={Number(digit)} lineHeight={lineHeight} style={style} />)}
  </View>;
}

function ScoreDigit({ digit, lineHeight, style }: {
  digit: number; lineHeight: number; style: StyleProp<TextStyle>;
}) {
  const reduced = useReducedMotion();
  const position = useSharedValue(digit);
  useEffect(() => {
    position.set(reduced ? digit : withTiming(digit, { duration: 360, easing: EASE_SCREEN }));
  }, [digit, position, reduced]);
  const roll = useAnimatedStyle(() => ({ transform: [{ translateY: -position.value * lineHeight }] }));
  return <View style={{ height: lineHeight, overflow: 'hidden' }}>
    <Animated.View style={roll}>
      {digits.map(value => <Txt key={value} verbatim maxFontSizeMultiplier={1} style={[style, { height: lineHeight, lineHeight }]}>{value}</Txt>)}
    </Animated.View>
  </View>;
}

export function PagerDot({ active, color, offColor }: { active: boolean; color: string; offColor: string }) {
  const reduced = useReducedMotion();
  const width = useSharedValue(active ? 18 : 6);
  useEffect(() => {
    const next = active ? 18 : 6;
    width.set(reduced ? next : withTiming(next, { duration: 200, easing: EASE_SCREEN }));
  }, [active, reduced, width]);
  const shape = useAnimatedStyle(() => ({ width: width.value }));
  return <Animated.View pointerEvents="none" style={[styles.dot, { backgroundColor: active ? color : offColor }, shape]} />;
}

export function useTileEntrance(animate: boolean, index: number) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(animate && !reduced ? 0 : 1);
  useEffect(() => {
    progress.set(animate && !reduced
      ? withDelay(index * 25, withTiming(1, { duration: 190, easing: EASE_SCREEN }))
      : 1);
  }, [animate, index, progress, reduced]);
  return useAnimatedStyle(() => ({ opacity: 0.45 + 0.55 * progress.value, transform: [{ translateY: 3 * (1 - progress.value) }] }));
}

export function ChipFill({ color }: { color: string }) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(reduced ? 1 : 0.94);
  useEffect(() => {
    scale.set(reduced ? 1 : withTiming(1, { duration: 180, easing: EASE_SCREEN }));
  }, [reduced, scale]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: scale.value }] }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.chipFill, { backgroundColor: color }, fill]} />;
}

export function CueSkeleton({ color }: { color: string }) {
  return <View testID="cue-loading-placeholder" pointerEvents="none" importantForAccessibility="no-hide-descendants" style={styles.skeleton}>
    <View style={[styles.line, { width: '86%', backgroundColor: color }]} />
    <View style={[styles.line, { width: '56%', backgroundColor: color }]} />
  </View>;
}

export function TypingDots({ color, bubble }: { color: string; bubble: string }) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(reduced ? 0 : withRepeat(withTiming(1, { duration: 1050, easing: Animation.Easing.linear }), -1));
    return () => { progress.set(0); };
  }, [progress, reduced]);
  return <View testID="qa-loading-dots" importantForAccessibility="no-hide-descendants"
    pointerEvents="none" style={styles.typingSlot}>
    <View style={[styles.bubble, { backgroundColor: bubble }]}>
      {[0, 1, 2].map(index => <TypingDot key={index} index={index} color={color} progress={progress} />)}
    </View>
  </View>;
}

function TypingDot({ index, color, progress }: {
  index: number; color: string; progress: ReturnType<typeof useSharedValue<number>>;
}) {
  const style = useAnimatedStyle(() => {
    const pulse = Math.max(0, 1 - Math.abs(progress.value * 8 - 1 - index * 1.5));
    return { opacity: 0.6 + 0.4 * pulse, transform: [{ translateY: -3 * pulse }] };
  });
  return <Animated.View style={[styles.dot, { width: 6, backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  digitRow: { flexDirection: 'row' },
  dot: { height: 6, borderRadius: 3 },
  chipFill: { borderRadius: 999 },
  skeleton: { gap: 5, marginTop: 6 },
  line: { height: 4, borderRadius: 2, opacity: 0.42 },
  typingSlot: { height: 44, justifyContent: 'center' },
  bubble: { height: 30, paddingHorizontal: 10, gap: 5, borderRadius: 15, flexDirection: 'row', alignItems: 'center' },
});
