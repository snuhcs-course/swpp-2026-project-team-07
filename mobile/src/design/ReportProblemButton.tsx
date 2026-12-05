// OpenAI Codex, 2026-11-29: opens the tester form.
// Claude (Anthropic), 2026-12-03: a 22 pt bug icon in the top band instead of the 96 × 48 pill; it fades out while
// a take records or an overlay (tutorial, dialog, take inspector) is open.
import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { useReportButtonHidden } from '../features/recording/bugReportGuard';
import { openBugReport } from '../services/bugReport';
import { useUiText } from './language';
import { REPORT_BUTTON } from './reportLayout';
import { useTheme } from './theme';
import { EASE_SCREEN } from './tokens';
import { featureUsed } from '../services/telemetry';
// Claude (Anthropic), 2026-12-04: a long press opens the tester-only closing animation chooser.

export function ReportProblemButton() {
  const ui = useUiText();
  const { c } = useTheme();
  const hidden = useReportButtonHidden();
  const reduced = useReducedMotion();
  const shown = useSharedValue(hidden ? 0 : 1);
  useEffect(() => {
    shown.set(reduced ? (hidden ? 0 : 1) : withTiming(hidden ? 0 : 1, { duration: 200, easing: EASE_SCREEN }));
  }, [hidden, reduced, shown]);
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  const label = ui('Report a problem');
  return (
    <Animated.View pointerEvents={hidden ? 'none' : 'box-none'} accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'} style={[styles.slot, fade]}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={hidden}
        hitSlop={{ left: 4, right: 4, top: 4, bottom: 0 }} onPress={() => { featureUsed('report_problem'); void openBugReport(ui); }}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Svg width={REPORT_BUTTON.icon} height={REPORT_BUTTON.icon} viewBox="0 0 24 24" accessible={false}
          fill="none" stroke={c.secondary} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
          <Path d="m8 3 2 2m4 0 2-2M8 9a4 4 0 0 1 8 0M4 9l3 2m-4 3h4m-3 5 3-2m13-8-3 2m4 3h-4m3 5-3-2" />
          <Rect x={7} y={9} width={10} height={12} rx={5} />
          <Path d="M12 10v6" />
        </Svg>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slot: { position: 'absolute', top: REPORT_BUTTON.top, right: REPORT_BUTTON.right, width: REPORT_BUTTON.width, height: REPORT_BUTTON.height },
  button: { width: REPORT_BUTTON.width, height: REPORT_BUTTON.height, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.55 },
});
