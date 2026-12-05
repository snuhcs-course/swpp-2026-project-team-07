import { Pressable, StyleSheet, Text } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { openBugReport } from '../services/bugReport';
import { useFrame } from './frame';
import { useUiText } from './language';
import { REPORT_BUTTON } from './reportLayout';
import { useTheme } from './theme';
import { F } from './tokens';
import { featureUsed } from '../services/telemetry';

export function ReportProblemButton({ landscape = false }: { landscape?: boolean }) {
  const ui = useUiText();
  const { c } = useTheme();
  const frame = useFrame();
  const scale = landscape ? frame.s : 1;
  const label = ui('Report a problem');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      onPress={() => { featureUsed('report_problem'); void openBugReport(ui); }}
      style={({ pressed }) => [styles.button, { width: REPORT_BUTTON.width / scale, height: REPORT_BUTTON.height / scale,
        gap: 4 / scale, paddingHorizontal: 6 / scale, borderRadius: 12 / scale,
        backgroundColor: c.surface, borderColor: c.border14, opacity: pressed ? 0.75 : 1 }]}>
      <Svg width={17 / scale} height={17 / scale} viewBox="0 0 24 24" accessible={false}
        fill="none" stroke={c.text} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <Path d="m8 3 2 2m4 0 2-2M8 9a4 4 0 0 1 8 0M4 9l3 2m-4 3h4m-3 5 3-2m13-8-3 2m4 3h-4m3 5-3-2" />
        <Rect x={7} y={9} width={10} height={12} rx={5} />
        <Path d="M12 10v6" />
      </Svg>
      <Text maxFontSizeMultiplier={1.2} style={[styles.label, { color: c.text, fontSize: 13 / scale, lineHeight: 17 / scale }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  label: { fontFamily: F.semibold, flexShrink: 1 },
});
