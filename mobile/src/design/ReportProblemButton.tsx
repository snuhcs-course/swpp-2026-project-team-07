import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { reportBlockedByRecording, type ReportLocation } from '../services/bugReport';
import { BugReportSheet } from './BugReportSheet';
import { useFrame } from './frame';
import { useUiText } from './language';
import { REPORT_BUTTON } from './reportLayout';
import { useTheme } from './theme';
import { featureUsed } from '../services/telemetry';

export function ReportProblemButton({ landscape = false, getLocation }: { landscape?: boolean; getLocation?: () => ReportLocation }) {
  const ui = useUiText();
  const { c } = useTheme();
  const frame = useFrame();
  const scale = landscape ? frame.s : 1;
  const badgeSize = 34 / scale;
  const label = ui('Report a problem');
  const [open, setOpen] = useState<{ location?: ReportLocation } | null>(null);
  return (<>
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      onPress={() => { featureUsed('report_problem'); if (!reportBlockedByRecording(ui)) setOpen({ location: getLocation?.() }); }}
      style={({ pressed }) => [styles.button, { width: REPORT_BUTTON.width / scale, height: REPORT_BUTTON.height / scale,
        opacity: pressed ? 0.55 : 1 }]}>
      {landscape && <View pointerEvents="none" style={[styles.landscapeBadge,
        { width: badgeSize, height: badgeSize, borderRadius: badgeSize / 2 }]} />}
      <Svg width={REPORT_BUTTON.icon / scale} height={REPORT_BUTTON.icon / scale} viewBox="0 0 24 24" accessible={false}
        fill="none" stroke={landscape ? '#FFFFFF' : c.text} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <Path d="m8 3 2 2m4 0 2-2M8 9a4 4 0 0 1 8 0M4 9l3 2m-4 3h4m-3 5 3-2m13-8-3 2m4 3h-4m3 5-3-2" />
        <Rect x={7} y={9} width={10} height={12} rx={5} />
        <Path d="M12 10v6" />
      </Svg>
    </Pressable>
    {open && <BugReportSheet location={open.location} onClose={() => setOpen(null)} />}
  </>);
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center' },
  // The icon can cross the slide edge, so contrast cannot depend on the slide or its black margin.
  landscapeBadge: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.62)' },
});
