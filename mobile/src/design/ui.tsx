// AI-generated/modified with Claude (Anthropic), Iteration 2 (2026-10-14).
// OpenAI Codex light-mode controls: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-081
// Pre-rendered ambient glow integration with OpenAI Codex, Iteration 2 (2026-10-14).
// OpenAI Codex layered ambient glow: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-087
// Attribution: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-043
// OpenAI Codex Review row tones: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-122
// OutLoud redesign: building blocks shared by the screens (design bundle template.html).
// OpenAI Codex landscape follow-up: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-053
// OpenAI Codex hidden hint slot: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-085
// OpenAI Codex rotated redo glyph: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-091
// OpenAI Codex rotated record countdown: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-115
// OpenAI Codex orbiting sideways captions: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-092
// OpenAI Codex Review bars sizing: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-094
// OpenAI Codex richer light-mode glow: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-095
// OpenAI Codex supplied Review artwork: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-099
// OpenAI Codex semantic footer motion: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-101
// OpenAI Codex precomposed ambient glow: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-109
import { useUiText } from './language';
import { memo, useEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { setHintOrigin } from './hintOrigins';
import Animated, { cancelAnimation, Easing, FadeOut, type SharedValue, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { ChipModel, IconKey } from '../domain/analysis';
import type { HueName } from '../domain/hues';
import { Txt, useFooterLastTouch, useFooterMotion, useFrame } from './frame';
import { Glyph, type GlyphName, UIIcon } from './icons';
import { C, F, FRAME_W, HUES, TONE } from './tokens';
import { createThemedStyles, useTheme } from './theme';
import { haptic, playSound } from './feedback';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// ── Hint row (SPEC §1.2) ─────────────────────────────────────────────────────
export type Hint = { icon: GlyphName; text: string; nudge?: 'down' | 'up'; hidden?: boolean; onPress?: () => void };
type IconMotion = 'horizontal' | 'rise' | 'drop' | 'tap' | 'hold' | 'tilt' | 'breathe';
/** Animate round action controls; gesture footer artwork is rendered without this motion. */
function MotionIcon({ children, kind }: { children: ReactNode; kind: IconMotion }) {
  const clock = useFooterMotion();
  const reduced = useReducedMotion();
  const motion = useAnimatedStyle(() => {
    const phase = 3 * (clock?.value ?? 0);
    const wave = (1 - Math.cos(phase)) / 2;
    const travel = reduced ? 0 : -1.4 + 3.5 * wave;
    if (kind === 'horizontal') return { transform: [{ translateX: reduced ? 0 : 1.75 * Math.sin(phase) }] };
    if (kind === 'rise') return { transform: [{ translateY: -travel }] };
    if (kind === 'drop' || kind === 'breathe') return { transform: [{ translateY: travel }] };
    if (kind === 'hold') return { transform: [{ scale: 1 + (reduced ? 0 : 0.05 * wave) }] };
    if (kind === 'tilt') return { transform: [{ rotate: `${reduced ? 0 : 2 * Math.sin(phase)}deg` }] };
    return { transform: [{ scale: 1 + (reduced ? 0 : 0.05 * wave) }] };
  });
  return <Animated.View pointerEvents="none" style={motion}>{children}</Animated.View>;
}
export function HintRow({ hints, gap = 18, style }: { hints: Hint[]; gap?: number; style?: StyleProp<ViewStyle> }) {
  const ui = useUiText();
  const frame = useFrame();
  // Claude (Anthropic), 2026-12-05 (Jaewon's water drop, Build 102 port): an upward hint records where it sits, so the
  // page it raises grows out of it.
  const placed = useRef<{ row: { x: number; y: number } | null; items: Map<string, { x: number; y: number; w: number; h: number }> }>({ row: null, items: new Map() });
  const publish = () => {
    const { row, items } = placed.current;
    if (!row) return;
    items.forEach((b, text) => setHintOrigin(text, { x: row.x + b.x + b.w / 2, y: row.y + b.y + b.h / 2, radius: Math.min(b.w, b.h) / 2 }));
  };
  const placeItem = (h: Hint) => h.icon !== 'h-up' ? undefined : (e: LayoutChangeEvent) => {
    const { x, y, width, height } = e.nativeEvent.layout;
    placed.current.items.set(h.text, { x, y, w: width, h: height });
    publish();
  };
  return <View pointerEvents={hints.some(h => h.onPress && !h.hidden) ? 'box-none' : 'none'} style={[s.hints, frame.compact && { bottom: 12 }, { gap }, style]}
    onLayout={e => { placed.current.row = { x: e.nativeEvent.layout.x, y: e.nativeEvent.layout.y }; publish(); }}>
    {hints.map(h => {
      const content = <><HintIcon hint={h} /><Txt style={s.hintText}>{h.text}</Txt></>;
      const rowStyle = [s.hint, { gap: gap === 16 ? 5 : 6 }, h.hidden && { opacity: 0 }];
      return h.onPress && !h.hidden
        ? <Pressable key={h.icon + h.text} accessibilityRole="button" accessibilityLabel={ui(h.text)} onPress={h.onPress} onLayout={placeItem(h)} style={[rowStyle, { minHeight: 44 }]}>{content}</Pressable>
        : <View key={h.icon + h.text} style={rowStyle} onLayout={placeItem(h)} accessibilityElementsHidden={!!h.hidden} importantForAccessibility={h.hidden ? 'no-hide-descendants' : 'auto'}>{content}</View>;
    })}
  </View>;
}

function HintIcon({ hint }: { hint: Hint }) {
  const clock = useFooterMotion();
  const lastTouch = useFooterLastTouch();
  const reduced = useReducedMotion();
  const mountedAt = useSharedValue(Infinity);
  useEffect(() => { mountedAt.set(Date.now()); }, [mountedAt]);
  const vertical = hint.nudge === 'up' || hint.icon === 'h-up' ? -1
    : hint.nudge === 'down' || hint.icon === 'h-dn' ? 1 : 0;
  const sideways = hint.icon === 'h-spin' ? 1 : hint.icon === 'h-left' ? -1 : hint.icon === 'h-right' ? 1 : 0;
  const hidden = hint.hidden;
  const motion = useAnimatedStyle(() => {
    const phase = (clock?.value ?? 0) / (2 * Math.PI);
    const idle = Date.now() - Math.max(mountedAt.value, lastTouch?.value ?? 0) >= 3200;
    const pulse = reduced || hidden || !idle || phase < 0.75 ? 0 : 3 * Math.sin(4 * Math.PI * (phase - 0.75));
    return { transform: [{ translateY: pulse * vertical }, { translateX: pulse * sideways }] };
  });
  return <Animated.View pointerEvents="none" style={motion}><Glyph name={hint.icon} size={18} /></Animated.View>;
}

// ── Chips ────────────────────────────────────────────────────────────────────
export const Chip = memo(function Chip({ chip, size = 13.5 }: { chip: ChipModel; size?: number }) {
  const { c } = useTheme();
  const tone = TONE[chip.tone];
  const fg = chip.tone === 'plain' ? c.body : c[chip.tone];
  return (
    <View style={[s.chip, { backgroundColor: tone.bg }]}>
      <UIIcon name={chip.icon} size={22} />
      <Txt style={{ fontFamily: F.semibold, fontSize: size, color: fg }}>{chip.text}</Txt>
    </View>
  );
});
export function Pill({ text, tone, style }: { text: string; tone: keyof typeof TONE; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return <View style={[s.pill, { backgroundColor: TONE[tone].bg }, style]}><Txt style={{ fontFamily: F.bold, fontSize: 13.5, color: tone === 'plain' ? c.body : c[tone] }}>{text}</Txt></View>;
}

/** Icon + text row used for findings and feedback lines. */
export function IconRow({ icon, text, size = 13.5, tone = 'normal', singleLine = false }: {
  icon: IconKey; text: string; size?: number; tone?: 'normal' | 'spot' | 'muted'; singleLine?: boolean;
}) {
  const { c } = useTheme();
  return (
    <View style={s.row}>
      <UIIcon name={icon} size={22} style={{ flexShrink: 0 }} />
      <Txt numberOfLines={singleLine ? 1 : undefined} style={{ flex: 1, fontFamily: tone === 'spot' ? F.bold : F.regular,
        fontSize: size, lineHeight: size * 1.3, color: tone === 'spot' ? c.good : tone === 'muted' ? c.secondary : c.body }}>{text}</Txt>
    </View>
  );
}

// ── Progress ring ────────────────────────────────────────────────────────────
/** Ring around the record button: 112 dp, 4 dp, red gradient progress (0..1). */
export function RecordRing({ progress, visible, style, size = 112 }: { progress: SharedValue<number>; visible: SharedValue<number>; style?: StyleProp<ViewStyle>; size?: number }) {
  const { c } = useTheme();
  const frame = useFrame();
  const center = size / 2;
  const radius = center - 4;
  const len = 2 * Math.PI * radius;
  const props = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - Math.max(0, Math.min(1, progress.value))), opacity: visible.value }));
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={[s.ring, frame.compact && { top: 594 }, style]} pointerEvents="none">
      <Defs>
        <LinearGradient id="gRedRing" x1="0" y1="0" x2="0.35" y2="1"><Stop offset="0" stopColor="#FF9A7C" /><Stop offset="1" stopColor="#EC2A35" /></LinearGradient>
      </Defs>
      <Circle cx={center} cy={center} r={radius} fill="none" stroke={c.track} strokeWidth={4} />
      <AnimatedCircle cx={center} cy={center} r={radius} fill="none" stroke="url(#gRedRing)" strokeWidth={4} strokeLinecap="round"
        strokeDasharray={`${len}`} animatedProps={props} transform={`rotate(-90 ${center} ${center})`} />
    </Svg>
  );
}

// ── Red record button and green check (SPEC §2) ──────────────────────────────
export type RecordGlyph = 'mic' | 'redo' | 'stop' | 3 | 2 | 1;
export function RecordButton({ glyph, label, onPress, onPressIn, onPressOut, onAccessibilityAction, accessibilityActions, disabled, green, quiet, style, glyphRotation }: {
  glyph: RecordGlyph | 'check'; label: string; onPress: () => void; onPressIn?: () => void; onPressOut?: () => void; disabled?: boolean; green?: boolean; quiet?: boolean; style?: StyleProp<ViewStyle>;
  glyphRotation?: SharedValue<number>;
  accessibilityActions?: ComponentProps<typeof Pressable>['accessibilityActions'];
  onAccessibilityAction?: ComponentProps<typeof Pressable>['onAccessibilityAction'];
}) {
  const ui = useUiText();
  const frame = useFrame();
  const stops = green ? ['#A8F8DB', '#22C98F', '#0A8F62'] : ['#FFB49E', '#FF5747', '#DD1C2C'];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={ui(label)} accessibilityActions={accessibilityActions} onAccessibilityAction={onAccessibilityAction}
      disabled={disabled} onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut}
      android_disableSound style={[s.record, frame.compact && { top: 608 }, style, quiet && { backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }, { boxShadow: quiet ? 'none' : green
        ? '0px 16px 30px rgba(14, 168, 119, 0.4), inset 0px -8px 14px rgba(0, 70, 44, 0.28), inset 0px 6px 10px rgba(255, 255, 255, 0.35)'
        : '0px 16px 30px rgba(236, 42, 53, 0.4), inset 0px -8px 14px rgba(110, 0, 12, 0.28), inset 0px 6px 10px rgba(255, 255, 255, 0.35)' }]}>
      {!quiet && <Svg width={84} height={84} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={green ? 'gBtnGreen' : 'gBtnRed'} cx="34%" cy="28%" r="97.7%" fx="34%" fy="28%">
            <Stop offset="0" stopColor={stops[0]} /><Stop offset="0.4" stopColor={stops[1]} /><Stop offset="1" stopColor={stops[2]} />
          </RadialGradient>
        </Defs>
        <Circle cx={42} cy={42} r={42} fill={`url(#${green ? 'gBtnGreen' : 'gBtnRed'})`} />
      </Svg>}
      <ButtonGlyph glyph={glyph} glyphRotation={glyphRotation} />
    </Pressable>
  );
}
function ButtonGlyph({ glyph, glyphRotation }: { glyph: RecordGlyph | 'check'; glyphRotation?: SharedValue<number> }) {
  if (glyph === 'mic') return (
    <Svg width={34} height={34} viewBox="0 0 24 24">
      <Rect x={9} y={3} width={6} height={11} rx={3} fill="#FFFFFF" />
      <Path d="M5.5 11 A6.5 6.5 0 0 0 18.5 11" fill="none" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" />
      <Path d="M12 17.5 V20.5" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
  if (glyph === 'redo') return glyphRotation ? <RotatingRedoGlyph rotation={glyphRotation} /> : <Glyph name="g-redo" size={34} />;
  if (glyph === 'stop') return <View style={s.stop} />;
  if (glyph === 'check') return (
    <Svg width={36} height={36} viewBox="0 0 24 24"><Path d="M5.5 12.5 L10 17 L18.5 7.5" fill="none" stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /></Svg>
  );
  return <Pop key={glyph}>{glyphRotation ? <RotatingCountGlyph count={glyph} rotation={glyphRotation} /> : <Txt style={s.count}>{glyph}</Txt>}</Pop>;
}
function RotatingCountGlyph({ count, rotation }: { count: 3 | 2 | 1; rotation: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${90 * rotation.value}deg` }] }));
  return <Animated.View style={style}><Txt style={s.count}>{count}</Txt></Animated.View>;
}
function RotatingRedoGlyph({ rotation }: { rotation: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${90 * rotation.value}deg` }] }));
  return <Animated.View style={style}><Glyph name="g-redo" size={34} /></Animated.View>;
}
/** olPop: scale .5 → 1.15 → 1, 320 ms. */
export function Pop({ children, duration = 320 }: { children: ReactNode; duration?: number }) {
  const v = useSharedValue(0);
  useEffect(() => { v.set(withTiming(1, { duration, easing: Easing.bezier(0.2, 0.8, 0.2, 1) })); }, [v, duration]);
  const style = useAnimatedStyle(() => {
    const t = v.value;
    const scale = t < 0.7 ? 0.5 + (t / 0.7) * 0.65 : 1.15 - ((t - 0.7) / 0.3) * 0.15;
    return { opacity: Math.min(1, t / 0.7), transform: [{ scale }] };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** Small round icon button with a caption (Cues, Review, Try again). */
export function RoundButton({ icon, glyph, label, caption, onPress, disabled, active, style, captionRotation, android_disableSound }: {
  icon?: IconKey; glyph?: GlyphName; label: string; caption: string; onPress: () => void; disabled?: boolean; active?: boolean; style?: StyleProp<ViewStyle>;
  captionRotation?: SharedValue<number>;
  android_disableSound?: boolean;
}) {
  const ui = useUiText();
  const { c, mode } = useTheme();
  const frame = useFrame();
  return (
    <View style={[s.roundWrap, frame.compact && { top: 621 }, { opacity: disabled ? 0.35 : 1 }, style]}>
      <Pressable accessibilityRole="button" accessibilityLabel={ui(label)} accessibilityState={{ disabled: !!disabled, selected: !!active }} disabled={disabled}
        onPress={onPress} android_disableSound={android_disableSound}
        android_ripple={glyph === 'h-review-bars' ? { color: c.line, radius: 26 } : undefined} style={[s.round, active && { backgroundColor: 'rgba(255, 216, 102, 0.18)', borderColor: 'rgba(255, 216, 102, 0.45)' }]}>
        {glyph === 'h-review-bars' ? <Glyph name={glyph} size={28} color={mode === 'dark' ? '#FFFFFF' : '#000000'} />
          : icon || glyph ? <MotionIcon kind={caption === 'Rotate' ? 'tilt' : 'breathe'}>
            {icon ? <UIIcon name={icon} size={28} /> : glyph ? <Glyph name={glyph} size={26} color={c.text} /> : null}
          </MotionIcon> : null}
      </Pressable>
      {captionRotation ? <OrbitalCaption text={caption} rotation={captionRotation} /> :
        <Txt numberOfLines={1} style={s.roundCaption}>{caption}</Txt>}
    </View>
  );
}

/** Slide the label around its fixed 52-unit control as the PDF turns sideways. */
export function OrbitalCaption({ text, rotation }: { text: string; rotation: SharedValue<number> }) {
  const motion = useAnimatedStyle(() => {
    const angle = Math.PI * rotation.value / 2;
    return { transform: [
      { translateX: -39 * Math.sin(angle) },
      { translateY: 39 * (Math.cos(angle) - 1) },
      { rotate: `${90 * rotation.value}deg` },
    ] };
  });
  return <Animated.View pointerEvents="none" style={[s.orbitCaption, motion]}>
    <Txt numberOfLines={1} style={s.roundCaption}>{text}</Txt>
  </Animated.View>;
}

// ── Waveform ─────────────────────────────────────────────────────────────────
export const IDLE_WAVE: number[] = Array.from({ length: 28 }, () => 4);
const WAVE_BAR_HEIGHT = 30;
const WAVE_TRANSITION_MS = 136;

const SmoothWaveBar = memo(function SmoothWaveBar({ heights, index, color }: {
  heights: SharedValue<readonly number[]>; index: number; color: string;
}) {
  const motion = useAnimatedStyle(() => ({
    transform: [{ scaleY: (heights.value[index] ?? 0) / WAVE_BAR_HEIGHT }],
  }));
  return <Animated.View style={[s.waveBar, { height: WAVE_BAR_HEIGHT, backgroundColor: color }, motion]} />;
});

// OpenAI Codex, 2026-11-24: interpolate measured heights on the UI thread between meter updates.
function SmoothWaveBars({ bars, color }: { bars: readonly number[]; color: string }) {
  const heights = useSharedValue<readonly number[]>(bars);
  useEffect(() => {
    heights.set(withTiming([...bars], { duration: WAVE_TRANSITION_MS, easing: Easing.linear }));
  }, [bars, heights]);
  return bars.map((_, index) => (
    <SmoothWaveBar key={index} heights={heights} index={index} color={index >= bars.length - 5 ? '#FF5A4E' : color} />
  ));
}

export const Waveform = memo(function Waveform({ bars, live, smooth = false }: {
  bars: readonly number[]; live: boolean; smooth?: boolean;
}) {
  const { c } = useTheme();
  const frame = useFrame();
  const reducedMotion = useReducedMotion();
  return (
    <View pointerEvents="none" style={[s.wave, frame.compact && { top: 570 }]}>
      {live && smooth && !reducedMotion ? <SmoothWaveBars bars={bars} color={c.ink45} /> : bars.map((h, i) => (
        <View key={i} style={[s.waveBar, { height: Math.round(h),
          backgroundColor: !live ? c.ink18 : i >= bars.length - 5 ? '#FF5A4E' : c.ink45 }]} />
      ))}
    </View>
  );
});

// ── Confetti burst after a take (1.5 s) ──────────────────────────────────────
const BURST_COLORS = [['#7CC2FF', '#2D5BFF'], ['#C9A8FF', '#6A3BF0'], ['#9AF7D6', '#0EA877'], ['#FFE58C', '#FF8A1E'], ['#FFB7E0', '#E23D8D'], ['#FF9A7C', '#EC2A35']];
const BURST = Array.from({ length: 20 }, (_, i) => ({
  a: -Math.PI / 2 + (i / 19 - 0.5) * Math.PI * 1.7 + (Math.random() - 0.5) * 0.25,
  d: 110 + Math.random() * 150, sz: 10 + Math.round(Math.random() * 12), c: BURST_COLORS[i % BURST_COLORS.length],
  round: i % 3 !== 0, spin: (Math.random() - 0.5) * 360,
}));
export function Confetti({ origin = { x: 195, y: 716 } }: { origin?: { x: number; y: number } }) {
  const t = useSharedValue(0);
  useEffect(() => { t.set(withTiming(1, { duration: 950, easing: Easing.linear })); }, [t]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {BURST.map((b, i) => <Particle key={i} b={b} t={t} origin={origin} />)}
    </View>
  );
}
function Particle({ b, t, origin }: { b: (typeof BURST)[number]; t: SharedValue<number>; origin: { x: number; y: number } }) {
  const style = useAnimatedStyle(() => {
    const k = t.value, ez = 1 - Math.pow(1 - k, 3);
    return {
      opacity: 1 - k * k,
      transform: [{ translateX: origin.x + Math.cos(b.a) * b.d * ez - b.sz / 2 }, { translateY: origin.y + Math.sin(b.a) * b.d * ez + 70 * k * k - b.sz / 2 },
        { rotate: b.spin * k + 'deg' }],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: b.sz, height: b.sz, borderRadius: b.round ? b.sz / 2 : b.sz * 0.3, overflow: 'hidden' }, style]}>
      <Svg width={b.sz} height={b.sz}><Defs><LinearGradient id={'cf' + b.c[0].slice(1)} x1="0.2" y1="0" x2="0.8" y2="1"><Stop offset="0" stopColor={b.c[0]} /><Stop offset="1" stopColor={b.c[1]} /></LinearGradient></Defs>
        <Rect width={b.sz} height={b.sz} fill={`url(#cf${b.c[0].slice(1)})`} /></Svg>
    </Animated.View>
  );
}

// ── Dialog (redo confirm and the few essential prompts) ──────────────────────
export function Dialog({ title, body, confirm, cancel = 'Cancel', onConfirm, onCancel, icon = 'redo', tone = 'red', style, showScrim = true, placement = 'center', pending = false, extra }: {
  title: string; body: string; confirm: string; cancel?: string | null; onConfirm: () => void; onCancel: () => void; icon?: 'redo' | IconKey; tone?: 'red' | 'neutral'; style?: StyleProp<ViewStyle>; showScrim?: boolean; placement?: 'center' | 'sheet'; pending?: boolean;
  /** A third choice, shown as a text button under the two (Claude (Anthropic), 2026-12-12, AC-02d). */
  extra?: { label: string; onPress: () => void };
}) {
  const ui = useUiText();
  const { c } = useTheme();
  const frame = useFrame();
  const reduced = useReducedMotion();
  const v = useSharedValue(reduced ? 1 : 0);
  const arrival = useSharedValue(reduced ? 1 : 0);
  const sheet = placement === 'sheet';
  // Claude (Anthropic), 2026-12-06 (audit N14): a dialog that needs an answer announces itself.
  useEffect(() => {
    playSound('sheetOpen');
    v.set(reduced ? 1 : withTiming(1, { duration: 240, easing: Easing.bezier(0.2, 0.8, 0.2, 1) }));
    arrival.set(reduced ? 1 : withTiming(1, { duration: 300, easing: Easing.bezier(0.28, 1.28, 0.5, 1) }));
    // Build 102 (Jaewon's set): a dialog closes with its sheet sound.
    return () => playSound('sheetClose');
  }, [arrival, reduced, v]);
  // Build 102 (Jaewon's set): a soft whirr while the dialog works, and a confirm when the work ends in a check mark.
  const wasPending = useRef(pending);
  useEffect(() => {
    if (pending && !wasPending.current) playSound('whirr');
    if (!pending && wasPending.current && icon === 'i-check') { playSound('confirm'); haptic('confirm'); }
    wasPending.current = pending;
  }, [icon, pending]);
  // Dim the strips beside the scaled canvas along with the scrim, and fade them out with the dialog.
  const edgeDim = showScrim ? frame.edgeDim : undefined;
  useEffect(() => {
    if (!edgeDim) return;
    edgeDim.color.set(c.scrim);
    // Same timing as the scrim below, so the strips never lag behind the canvas.
    edgeDim.level.set(reduced ? 1 : 0);
    if (!reduced) edgeDim.level.set(withTiming(1, { duration: 240, easing: Easing.bezier(0.2, 0.8, 0.2, 1) }));
    return () => { edgeDim.level.set(reduced ? 0 : withTiming(0, { duration: 150 })); };
  }, [edgeDim, c.scrim, reduced]);
  const scrim = useAnimatedStyle(() => ({ opacity: v.value }));
  const card = useAnimatedStyle(() => ({
    opacity: v.value,
    transform: [{ translateY: sheet ? Math.max(0, 1 - arrival.value) * 32 : 0 },
      { scale: sheet ? 1 : 0.92 + 0.08 * arrival.value }],
  }));
  const spin = useSharedValue(0);
  useEffect(() => {
    if (!pending || reduced) return;
    spin.set(0);
    spin.set(withRepeat(withTiming(360, { duration: 850, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(spin);
  }, [pending, reduced, spin]);
  // Clear the native transform when the spinner becomes a result icon.
  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${pending && !reduced ? spin.value : 0}deg` }] }));
  const landscape = frame.width > frame.height;
  const sheetBottom = frame.compact ? 760 : 844;
  return (
    // Claude (Anthropic), 2026-12-06 (T2): fade out briefly instead of vanishing when the dialog is answered.
    <Animated.View exiting={reduced ? undefined : FadeOut.duration(150)} style={[StyleSheet.absoluteFill, { zIndex: 40 }]}>
      <Animated.View style={[StyleSheet.absoluteFill, scrim]}>
        <Pressable accessibilityLabel={ui(cancel ?? 'Close')} onPress={onCancel} style={[StyleSheet.absoluteFill, { backgroundColor: showScrim ? c.scrim : 'transparent' }]} />
      </Animated.View>
      <Animated.View accessibilityRole="alert" accessibilityViewIsModal accessibilityState={{ busy: pending }} style={[s.dialog,
        landscape && { left: 242, right: 242, top: 50 },
        sheet && { top: 'auto', bottom: landscape ? 12 : Math.max(12, sheetBottom - (frame.safeBottom ?? sheetBottom) + 12) },
        style, card]}>
        {!sheet && (icon === 'redo' ? (
          <View style={[s.dialogIcon, { boxShadow: '0px 10px 20px rgba(236, 42, 53, 0.35)' }]}>
            <Svg width={52} height={52} style={StyleSheet.absoluteFill}>
              <Defs><RadialGradient id="gDlgRed" cx="34%" cy="28%" r="97.7%" fx="34%" fy="28%"><Stop offset="0" stopColor="#FFB49E" /><Stop offset="0.4" stopColor="#FF5747" /><Stop offset="1" stopColor="#DD1C2C" /></RadialGradient></Defs>
              <Circle cx={26} cy={26} r={26} fill="url(#gDlgRed)" />
            </Svg>
            <Glyph name="g-redo" size={26} />
          </View>
        ) : <View style={{ alignItems: 'center' }}><Animated.View style={spinStyle}>
          <UIIcon name={icon} size={52} />
        </Animated.View></View>)}
        <Txt accessibilityLiveRegion="polite" style={s.dialogTitle}>{title}</Txt>
        <Txt style={s.dialogBody}>{body}</Txt>
        <View style={s.dialogRow}>
          {cancel !== null && <Pressable accessibilityRole="button" onPress={onCancel} style={s.dialogCancel}><Txt style={s.dialogBtnText}>{cancel}</Txt></Pressable>}
          <Pressable accessibilityRole="button" onPress={onConfirm} style={[s.dialogConfirm, tone === 'neutral' && { backgroundColor: 'rgba(255, 255, 255, 0.92)' }]}>
            {tone === 'red' && <Svg style={StyleSheet.absoluteFill}><Defs><LinearGradient id="gDlgBtn" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FF5747" /><Stop offset="1" stopColor="#DD1C2C" /></LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#gDlgBtn)" /></Svg>}
            <Txt style={[s.dialogBtnText, { color: tone === 'neutral' ? '#14161D' : '#FFFFFF' }]}>{confirm}</Txt>
          </Pressable>
        </View>
        {extra && <Pressable accessibilityRole="button" onPress={extra.onPress} style={s.dialogExtra}>
          <Txt style={[s.dialogBtnText, { color: c.bad }]}>{extra.label}</Txt>
        </Pressable>}
      </Animated.View>
    </Animated.View>
  );
}

// ── Undo toast ───────────────────────────────────────────────────────────────
export function UndoToast({ text, onUndo }: { text: string; onUndo: () => void }) {
  const reduced = useReducedMotion();
  const arrival = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    arrival.set(reduced ? 1 : withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }));
  }, [arrival, reduced]);
  const motion = useAnimatedStyle(() => ({ opacity: arrival.value, transform: [{ translateY: -8 * (1 - arrival.value) }] }));
  return (
    <Animated.View style={[s.toastWrap, motion]} pointerEvents="box-none">
      <View accessibilityRole="alert" style={s.toast}>
        <Txt numberOfLines={1} style={s.toastText}>{text}</Txt>
        <Pressable accessibilityRole="button" onPress={onUndo} style={s.undo}><Txt style={s.undoText}>Undo</Txt></Pressable>
      </View>
    </Animated.View>
  );
}

// ── Ambient glow (SPEC §2) ───────────────────────────────────────────────────
export const GlowLayer = memo(function GlowLayer({ hue, style }: { hue: HueName; style?: ComponentProps<typeof Animated.View>['style'] }) {
  const { mode } = useTheme();
  const frame = useFrame();
  const tintColor = `rgb(${HUES[hue].rgb})`;
  const size = 340 * frame.s;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size,
      left: frame.left + (FRAME_W / 2) * frame.s - size / 2,
      top: frame.top + 360 * frame.s - size / 2 }, style]}>
      <Svg width={size} height={size} viewBox="0 0 340 340">
        <Defs>
          <RadialGradient id={`deck-glow-${hue}-${mode}`} cx="50%" cy="50%">
            <Stop offset="0%" stopColor={tintColor} stopOpacity={mode === 'light' ? 0.24 : 0.2} />
            <Stop offset="52%" stopColor={tintColor} stopOpacity={mode === 'light' ? 0.1 : 0.08} />
            <Stop offset="100%" stopColor={tintColor} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="340" height="340" fill={`url(#deck-glow-${hue}-${mode})`} />
      </Svg>
    </Animated.View>
  );
});

/** Opaque page artwork that travels with a back swipe, exposing the mounted page below. */
export const PageSurface = memo(function PageSurface({ fullBleed = false }: { hue?: HueName; fullBleed?: boolean }) {
  const { c } = useTheme();
  const { left, top, width, height, s } = useFrame();
  const bounds = fullBleed ? {
    position: 'absolute' as const, left: -left / s, top: -top / s, width: width / s, height: height / s,
  } : StyleSheet.absoluteFill;
  // Page backgrounds stay neutral. Deck hue belongs on the local deck glow and
  // slide face, never as a tint across the full screen.
  return <View pointerEvents="none" style={[bounds, { backgroundColor: c.bg }]} />;
});

/** Linear 135° slide-face gradient, as an absolute fill. */
export function FaceFill({ hue, radius = 0, id }: { hue: HueName; radius?: number; id: string }) {
  const [a, b] = HUES[hue].face;
  return (
    <Svg style={[StyleSheet.absoluteFill, { borderRadius: radius }]} preserveAspectRatio="none">
      <Defs><LinearGradient id={id} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></LinearGradient></Defs>
      <Rect width="100%" height="100%" rx={radius} ry={radius} fill={`url(#${id})`} />
    </Svg>
  );
}

const s = createThemedStyles({
  hints: { position: 'absolute', left: 0, right: 0, bottom: 28, height: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  hint: { flexDirection: 'row', alignItems: 'center' },
  hintText: { fontFamily: F.medium, fontSize: 14.5, lineHeight: 19, color: C.secondary },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 3, paddingBottom: 3, paddingLeft: 4, paddingRight: 11, borderRadius: 999 },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ring: { position: 'absolute', left: 139, top: 660 },
  record: { position: 'absolute', left: 153, top: 674, width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' },
  stop: { width: 28, height: 28, borderRadius: 8, backgroundColor: '#FFFFFF' },
  count: { fontFamily: F.displayHeavy, fontSize: 40, lineHeight: 44, color: '#FFFFFF' },
  roundWrap: { position: 'absolute', top: 690, width: 52, alignItems: 'center', gap: 6 },
  round: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.12)', backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center', justifyContent: 'center' },
  roundCaption: { fontFamily: F.semibold, fontSize: 13.5, color: C.secondary, width: 90, textAlign: 'center' },
  orbitCaption: { position: 'absolute', left: -19, top: 58, width: 90, height: 16 },
  wave: { position: 'absolute', left: 0, right: 0, top: 618, height: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  waveBar: { width: 4, borderRadius: 2 },
  dialog: { position: 'absolute', left: 32, right: 32, top: 286, paddingTop: 24, paddingHorizontal: 20, paddingBottom: 18, borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)', borderRadius: 26, backgroundColor: C.dialog, boxShadow: '0px 30px 60px rgba(0, 0, 0, 0.55)' },
  dialogIcon: { width: 52, height: 52, borderRadius: 26, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  dialogTitle: { marginTop: 14, fontFamily: F.display, fontSize: 20, lineHeight: 24, color: C.text, textAlign: 'center' },
  dialogBody: { marginTop: 8, fontFamily: F.regular, fontSize: 14, lineHeight: 20.3, color: C.secondary, textAlign: 'center' },
  dialogRow: { flexDirection: 'row', gap: 10, marginTop: 20 },
  dialogCancel: { flex: 1, height: 48, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.14)', backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center', justifyContent: 'center' },
  dialogConfirm: { flex: 1, height: 48, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  dialogExtra: { marginTop: 10, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  dialogBtnText: { fontFamily: F.bold, fontSize: 15, color: C.text, paddingHorizontal: 6, textAlign: 'center' },
  toastWrap: { position: 'absolute', left: 0, right: 0, top: 98, zIndex: 5, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 6, paddingBottom: 6, paddingRight: 6, paddingLeft: 16, borderWidth: 1,
    borderColor: C.toastBorder, borderRadius: 999, backgroundColor: C.toast },
  toastText: { maxWidth: 200, fontFamily: F.semibold, fontSize: 14, color: C.text },
  undo: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: C.yellow },
  undoText: { fontFamily: F.bold, fontSize: 14, color: '#14161D' },
});
