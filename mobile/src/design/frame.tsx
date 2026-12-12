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
import { FRAME_H, FRAME_W } from './tokens';
import { fitPortraitReportRow, REPORT_BUTTON } from './reportLayout';
import { useTheme } from './theme';
import { useUiText } from './language';

import { FrameContext, useFrame, type FrameInfo } from './frameContext';
import { PageOriginContext } from './pageMotion';
export { FrameContext, useFrame, type FrameInfo };
const FooterMotionContext = createContext<SharedValue<number> | null>(null);
const FooterTouchContext = createContext<SharedValue<number> | null>(null);
/** Claude (Anthropic), 2026-12-12 (Build 102, John: lag): false for a page that is hidden or covered, so its hint and
 * action icons stop following the shared footer clock. Only the page on top keeps moving, and the phone no longer
 * evaluates every retained page's icon motion on every frame. */
export const MotionActiveContext = createContext(true);
export const useFooterMotion = () => {
  const clock = useContext(FooterMotionContext);
  const active = useContext(MotionActiveContext);
  const still = useSharedValue(0);
  return active ? clock : still;
};
export const useFooterLastTouch = () => useContext(FooterTouchContext);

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
  const baseScale = rotatedPortrait
    ? Math.min(availH / designW, availW / designH)
    : Math.min(availW / designW, availH / designH);
  const portrait = fitPortraitReportRow(availH, designH, baseScale);
  const s = landscape ? baseScale : portrait.s;
  const top = !landscape ? insetTop + portrait.top
    : rotatedPortrait ? (height - designW * s) / 2 : (availH - designH * s) / 2;
  const info = useMemo<FrameInfo>(() => ({
    s, width: landscape ? designW : width, height: landscape ? designH : height, compact, rotatedPortrait,
    left: rotatedPortrait ? (width - designH * s) / 2 : insetLeft + (availW - designW * s) / 2,
    top, safeBottom: landscape ? designH : (height - insetBottom - top) / s,
  }), [s, width, height, landscape, rotatedPortrait, compact, insetLeft, insetBottom, availW, designW, designH, top]);
  const reportPosition = !landscape ? {
    top: insetTop + portrait.reportTop, right: width - info.left - designW * s + REPORT_BUTTON.inset,
  } : {
    top: (Math.max(0, (rotatedPortrait ? insets.right - info.left : insets.top - info.top)) + REPORT_BUTTON.gap) / s,
    right: (Math.max(0, (rotatedPortrait ? insets.bottom - info.top : insets.right - info.left)) + REPORT_BUTTON.inset) / s,
  };
  return { info, width, height, designW, designH, rotatedPortrait, reportPosition };
}

export function Frame({ children, background, landscape = false, overlay = false, topRight, topRightPortrait = false }: {
  children?: ReactNode; background?: ReactNode; landscape?: boolean; overlay?: boolean; topRight?: ReactNode;
  /** Build 102 (John): while a landscape canvas turns back to portrait, `topRight` already sits where it rests in
   * portrait, instead of appearing only once the turn has finished. */
  topRightPortrait?: boolean;
}) {
  const { c } = useTheme();
  const reducedMotion = useReducedMotion();
  const footerMotion = useSharedValue(0);
  const lastTouch = useSharedValue(0);
  const markTouchEnd = () => lastTouch.set(Date.now());
  useEffect(() => {
    cancelAnimation(footerMotion);
    footerMotion.set(0);
    if (reducedMotion || overlay) return;
    footerMotion.set(withRepeat(withTiming(2 * Math.PI, { duration: 4800, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(footerMotion);
  }, [footerMotion, reducedMotion, overlay]);
  const { info: layoutInfo, width, height, designW, designH, rotatedPortrait, reportPosition } = useFrameLayout(landscape);
  const { s } = layoutInfo;
  // Claude (Anthropic), 2026-12-06: the canvas is scaled to fit, so a narrow strip of plain background can remain beside
  // or above it. Scrims inside the canvas also drive this window-wide layer, so dimming never stops at the canvas edge.
  const dimLevel = useSharedValue(0), dimColor = useSharedValue<string>(c.scrim);
  const edgeDimStyle = useAnimatedStyle(() => ({ opacity: dimLevel.value, backgroundColor: dimColor.value }));
  const info = useMemo<FrameInfo>(() => overlay || landscape ? layoutInfo
    : { ...layoutInfo, edgeDim: { level: dimLevel, color: dimColor } }, [layoutInfo, overlay, landscape, dimLevel, dimColor]);
  // The last portrait position, kept while the canvas is landscape (full screen hides the status bar, which moves the
  // safe area), so the button returns exactly where it was.
  const [portraitCorner, setPortraitCorner] = useState(reportPosition);
  const { top: cornerTop, right: cornerRight } = reportPosition;
  if (!landscape && (portraitCorner.top !== cornerTop || portraitCorner.right !== cornerRight)) setPortraitCorner({ top: cornerTop, right: cornerRight });
  const portraitEarly = landscape && topRightPortrait;
  const corner = topRight && <View pointerEvents="box-none" style={[styles.corner, portraitEarly ? portraitCorner : reportPosition]}>{topRight}</View>;
  return (
    <FrameContext.Provider value={info}>
      <FooterMotionContext.Provider value={footerMotion}>
      <FooterTouchContext.Provider value={lastTouch}>
        <View pointerEvents={overlay ? 'box-none' : undefined}
          onTouchStart={() => lastTouch.set(Infinity)} onTouchEnd={markTouchEnd} onTouchCancel={markTouchEnd} style={[styles.root, overlay ? StyleSheet.absoluteFill : { backgroundColor: c.bg }]}>
          {landscape ? null : background}
          <View pointerEvents={overlay ? 'box-none' : undefined} style={[styles.canvas, { width: designW, height: designH,
            left: rotatedPortrait ? (width - designW) / 2 : info.left - (designW - designW * s) / 2,
            top: rotatedPortrait ? (height - designH) / 2 : info.top - (designH - designH * s) / 2,
            transform: rotatedPortrait ? [{ scale: s }, { rotate: '90deg' }] : [{ scale: s }] }]}>
            {children}
            {landscape && !portraitEarly && corner}
          </View>
          {/* Screens paint full-bleed backgrounds from inside the canvas, so the strips are dimmed from above: four
              bands around the canvas rectangle, leaving the canvas itself to its own scrims. */}
          {!overlay && !landscape && (() => {
            const right = info.left + designW * s, bottom = info.top + designH * s;
            const bands = [
              { left: 0, top: 0, width, height: Math.max(0, info.top) },
              { left: 0, top: bottom, width, height: Math.max(0, height - bottom) },
              { left: 0, top: info.top, width: Math.max(0, info.left), height: designH * s },
              { left: right, top: info.top, width: Math.max(0, width - right), height: designH * s },
            ];
            return bands.map((band, i) => <Animated.View key={i} collapsable={false} pointerEvents="none"
              style={[{ position: 'absolute' }, band, edgeDimStyle]} />);
          })()}
          {(!landscape || portraitEarly) && corner}
        </View>
      </FooterTouchContext.Provider>
      </FooterMotionContext.Provider>
    </FrameContext.Provider>
  );
}

/** Text that keeps the design's sizes, allowing only a little system font scaling. */
export function Txt({ verbatim, children, ...props }: TextProps & { verbatim?: boolean }) {
  const t = useUiText();
  const display = (node: ReactNode): ReactNode => typeof node === 'string' ? t(node)
    : Array.isArray(node) ? node.map(display) : node;
  return <Text maxFontSizeMultiplier={1.1} {...props}>{verbatim ? children : display(children)}</Text>;
}

export type EnterKind = 'rise' | 'zoom' | 'fade' | null;
// OpenAI Codex, 2026-11-19: make page openings readable while animating only opacity and scale.
/** Fade and gently scale newly opened pages on the UI thread; keep layout and touch targets fixed. */
export function Enter({ kind, children, style, pointerEvents, duration = 560, scaleIn = true }: {
  kind: EnterKind; children: ReactNode; style?: object; pointerEvents?: 'box-none' | 'auto'; duration?: number; scaleIn?: boolean;
}) {
  // Claude (Anthropic), 2026-12-05 (Jaewon's water drop, Build 102 port): a Water drop page is opened and closed by the
  // shell (design/WaterLayer.tsx); the choice is fixed at mount.
  const origin = useContext(PageOriginContext);
  const [water] = useState(() => !!origin?.water);
  if (water) return <View pointerEvents={pointerEvents} style={[StyleSheet.absoluteFill, style]}>{children}</View>;
  return <FadeEnter kind={kind} style={style} pointerEvents={pointerEvents} duration={duration} scaleIn={scaleIn}>{children}</FadeEnter>;
}
function FadeEnter({ kind, children, style, pointerEvents, duration = 560, scaleIn = true }: {
  kind: EnterKind; children: ReactNode; style?: object; pointerEvents?: 'box-none' | 'auto'; duration?: number; scaleIn?: boolean;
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
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ scale: scaleIn ? 0.975 + 0.025 * opacity.value : 1 }] }));
  // Fabric can reapply an animated style's initial opacity on a later React
  // commit. Once the entrance finishes, React must own the opaque final value.
  const visible = entered || !kind || reducedMotion;
  return <Animated.View pointerEvents={pointerEvents} style={[StyleSheet.absoluteFill, style, visible ? { opacity: 1 } : fade]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  canvas: { position: 'absolute', width: FRAME_W, height: FRAME_H },
  corner: { position: 'absolute', zIndex: 150 },
});
