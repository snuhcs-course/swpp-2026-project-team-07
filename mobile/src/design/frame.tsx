// AI-generated/modified with Claude (Anthropic), Iteration 2 (2026-10-14).
// OpenAI Codex light-mode base: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-081
// Attribution: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-043
// OutLoud redesign: screens use a 390 × 844 design frame, with a 390 × 760 compact
// frame below 0.9 scale. Each frame scales uniformly inside the safe area; backgrounds
// are full-bleed. Screen-specific compact variants keep the text styles unchanged.
// OpenAI Codex landscape follow-up: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-053
// OpenAI Codex portrait-only correction: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-080
// OpenAI Codex semantic footer motion: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-101
// OpenAI Codex stationary page entrances: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-120
// OpenAI Codex stable frame context: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-114
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions, type TextProps } from 'react-native';
import Animated, { Easing, cancelAnimation, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FRAME_H, FRAME_W, KOREAN_FAMILY } from './tokens';
import { useTheme } from './theme';
import { useUiText } from './language';
import { FrameContext, useFrame, type FrameInfo } from './frameContext';
import { OriginEnter, PageOriginContext } from './pageMotion';

export { FrameContext, useFrame, type FrameInfo };
const FooterMotionContext = createContext<SharedValue<number> | null>(null);
export const useFooterMotion = () => useContext(FooterMotionContext);

export function useFrameLayout(landscape = false) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const designW = landscape ? FRAME_H : FRAME_W;
  // Fullscreen rehearsal is designed to run edge-to-edge. Safe-area padding
  // here used to shrink the rotated canvas and leave visible black rails.
  const insetLeft = landscape ? 0 : insets.left;
  const insetRight = landscape ? 0 : insets.right;
  const insetTop = landscape ? 0 : insets.top;
  const insetBottom = landscape ? 0 : insets.bottom;
  const availW = Math.max(1, width - insetLeft - insetRight);
  const availH = Math.max(1, height - insetTop - insetBottom);
  const rotatedPortrait = landscape && width < height;
  const regularScale = rotatedPortrait
    ? Math.min(availH / designW, availW / FRAME_W)
    : Math.min(availW / designW, availH / (landscape ? FRAME_W : FRAME_H));
  const compact = !landscape && regularScale < 0.9;
  const designH = landscape ? FRAME_W : compact ? 760 : FRAME_H;
  // Claude (Anthropic), 2026-12-03: the frame fills the safe area again; Report a problem sits in the frame's empty top band.
  const s = rotatedPortrait
    ? Math.min(availH / designW, availW / designH)
    : Math.min(availW / designW, availH / designH);
  const top = rotatedPortrait ? (height - designW * s) / 2 : insetTop + (availH - designH * s) / 2;
  const info = useMemo<FrameInfo>(() => ({
    s, width: landscape ? designW : width, height: landscape ? designH : height, compact,
    left: rotatedPortrait ? (width - designH * s) / 2 : insetLeft + (availW - designW * s) / 2,
    top,
  }), [s, width, height, landscape, rotatedPortrait, compact, insetLeft, availW, designW, designH, top]);
  return { info, width, height, designW, designH, rotatedPortrait };
}

export function Frame({ children, background, landscape = false, overlay = false, topRight, bottomInsetColor }: {
  children?: ReactNode; background?: ReactNode; landscape?: boolean; overlay?: boolean; topRight?: ReactNode; bottomInsetColor?: string | null;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const footerMotion = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(footerMotion);
    footerMotion.set(0);
    if (reducedMotion || overlay) return;
    footerMotion.set(withRepeat(withTiming(2 * Math.PI, { duration: 4800, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(footerMotion);
  }, [footerMotion, reducedMotion, overlay]);
  const { info, width, height, designW, designH, rotatedPortrait } = useFrameLayout(landscape);
  const { s } = info;
  return (
    <FrameContext.Provider value={info}>
      <FooterMotionContext.Provider value={footerMotion}>
        <View pointerEvents={overlay ? 'box-none' : undefined} style={[styles.root, overlay ? StyleSheet.absoluteFill : { backgroundColor: c.bg }]}>
          {landscape ? null : background}
          <View pointerEvents={overlay ? 'box-none' : undefined} style={[styles.canvas, { width: designW, height: designH,
            left: rotatedPortrait ? (width - designW) / 2 : info.left - (designW - designW * s) / 2,
            top: rotatedPortrait ? (height - designH) / 2 : info.top - (designH - designH * s) / 2,
            transform: rotatedPortrait ? [{ scale: s }, { rotate: '90deg' }] : [{ scale: s }] }]}>
            {children}
            {topRight && <View pointerEvents="box-none" style={styles.corner}>{topRight}</View>}
          </View>
          {!!bottomInsetColor && insets.bottom > 0 && <View pointerEvents="none" style={[styles.bottomInset, { height: insets.bottom, backgroundColor: bottomInsetColor }]} />}
        </View>
      </FooterMotionContext.Provider>
    </FrameContext.Provider>
  );
}

/** Text that keeps the design's sizes, allowing only a little system font scaling. */
const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]/;
const hasHangul = (node: ReactNode): boolean => typeof node === 'string' ? HANGUL.test(node) : Array.isArray(node) && node.some(hasHangul);
/** The font family a (possibly nested) style ends up with; later entries win. */
const familyOf = (style: unknown): string | undefined => {
  if (Array.isArray(style)) {
    for (let i = style.length - 1; i >= 0; i--) { const family = familyOf(style[i]); if (family) return family; }
    return undefined;
  }
  return style && typeof style === 'object' ? (style as { fontFamily?: string }).fontFamily : undefined;
};
export function Txt({ verbatim, children, ...props }: TextProps & { verbatim?: boolean }) {
  const t = useUiText();
  const display = (node: ReactNode): ReactNode => typeof node === 'string' ? t(node)
    : Array.isArray(node) ? node.map(display) : node;
  const shown = verbatim ? children : display(children);
  // Claude (Anthropic), 2026-12-05: Korean text is drawn in IBM Plex Sans KR of the same weight (IBM Plex Mono has no
  // Korean letters).
  const korean = hasHangul(shown) ? KOREAN_FAMILY[familyOf(props.style) ?? ''] : undefined;
  return <Text maxFontSizeMultiplier={1.1} {...props} style={korean ? [props.style, { fontFamily: korean }] : props.style}>{shown}</Text>;
}

export type EnterKind = 'rise' | 'zoom' | 'fade' | null;
// OpenAI Codex, 2026-11-19: make page openings readable while animating only opacity and scale.
/** Fade and gently scale newly opened pages on the UI thread; keep layout and touch targets fixed. */
export function Enter(props: {
  kind: EnterKind; children: ReactNode; style?: object; pointerEvents?: 'box-none' | 'auto'; duration?: number;
}) {
  // Claude (Anthropic), 2026-12-04: a page opened by a touch springs out of that touch; the choice is fixed at mount
  // so a page never remounts its content when it is later covered.
  const origin = useContext(PageOriginContext);
  const [fromOrigin] = useState(() => !!origin && !!props.kind && !origin.water);
  // Claude (Anthropic), 2026-12-05: a Water drop page is opened and closed by the shell (design/WaterLayer.tsx).
  const [water] = useState(() => !!origin?.water);
  if (water) return <View pointerEvents={props.pointerEvents} style={[StyleSheet.absoluteFill, props.style]}>{props.children}</View>;
  return fromOrigin && origin ? <OriginEnter origin={origin} kind={props.kind} style={props.style} pointerEvents={props.pointerEvents}>{props.children}</OriginEnter>
    : <FadeEnter {...props} />;
}
function FadeEnter({ kind, children, style, pointerEvents, duration = 560 }: {
  kind: EnterKind; children: ReactNode; style?: object; pointerEvents?: 'box-none' | 'auto'; duration?: number;
}) {
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(kind && !reducedMotion ? 0 : 1);
  const [entered, setEntered] = useState(!kind || reducedMotion);
  useEffect(() => {
    let cancelled = false;
    const complete = () => { if (!cancelled) setEntered(true); };
    opacity.set(withTiming(1, { duration: kind && !reducedMotion ? duration : 0, easing: Easing.out(Easing.cubic) }, finished => {
      if (finished) runOnJS(complete)();
    }));
    return () => { cancelled = true; cancelAnimation(opacity); };
  }, [duration, kind, opacity, reducedMotion]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ scale: 0.975 + 0.025 * opacity.value }] }));
  // Fabric can reapply an animated style's initial opacity on a later React
  // commit. Once the entrance finishes, React must own the opaque final value.
  const visible = entered || !kind || reducedMotion;
  return <Animated.View pointerEvents={pointerEvents} style={[StyleSheet.absoluteFill, style, visible ? { opacity: 1 } : fade]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  canvas: { position: 'absolute', width: FRAME_W, height: FRAME_H },
  corner: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 150 },
  bottomInset: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 200 },
});
