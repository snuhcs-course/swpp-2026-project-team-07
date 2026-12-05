// OpenAI Codex reliability fixes: docs/ai-collaboration/prompt-logs/unattributed/iteration-2.md#record-138
import { useUiText } from '../../design/language';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { PanView } from '../../design/PanView';
import { Txt, useFrame } from '../../design/frame';
import { SmoothSurface } from '../../design/squircle';
// Claude (Anthropic), 2026-12-04: skeleton lines while cues are on the way, a springier sheet and its sounds.
import { SkeletonLines } from '../../design/motion';
import { playSound } from '../../design/feedback';
// Claude (Anthropic), 2026-12-05: the sheet grows out of the tapped cue card with the Motion Lab's Water drop and shrinks
// back into it; a downward drag pulls it toward the card and the lab's release rule decides (design/WaterLayer.tsx).
import { overlayOpenPoint } from '../../design/pageClosing';
import { releaseVelocity } from '../../design/touchTrack';
import { useWaterMotion, WaterOverlay } from '../../design/WaterLayer';
import { dragProgress, releaseCloses, releaseSpeed } from '../../design/waterDrop';
import { createThemedStyles, useTheme } from '../../design/theme';
import { C, F } from '../../design/tokens';
import { cueState, type CueCategory, type ProfileState } from './slideProfiles';
import { useFeatureOpen } from '../../services/useFeatureOpen';

type RecoveryAction = 'refresh' | 'generate' | 'retry' | 'confirm';
type Props = {
  state: ProfileState | null; slide: number; error: string | null; busy: boolean;
  onRecover: (action: RecoveryAction) => void;
  requesting?: boolean;
  onSheetOpenChange?: (open: boolean) => void;
  onSheetDismissed?: () => void;
  connectionMessage?: string;
};
export function CueGuidancePanel({ state, slide, error, busy, requesting = busy, onRecover,
  onSheetOpenChange, onSheetDismissed, connectionMessage }: Props) {
  useFeatureOpen('slide_cue');
  const ui = useUiText();
  const { c } = useTheme();
  const frame = useFrame();
  const panelTop = frame.compact ? 320 : 372;
  const panelHeight = 134;
  const [sheet, setSheet] = useState<CueCategory | null>(null);
  const [dismissing, setDismissing] = useState(false);
  const closing = useRef<number | null>(null);
  const nextClose = useRef(0);
  const water = useWaterMotion(0);
  const [openedAt, setOpenedAt] = useState<{ x: number; y: number }>({ x: 195, y: panelTop + 67 });
  const sheetHeight = useRef(348);
  const scrimOpacity = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, water.motion.p.get())) }));
  useEffect(() => () => { closing.current = null; }, []);
  const views = { must_cover: cueState(state, slide, 'must_cover'), go_deeper: cueState(state, slide, 'go_deeper') };
  const complete = state?.state === 'completed' && !state.stale;
  const sending = requesting && !complete;
  const labels: Record<CueCategory, string> = { must_cover: 'Must cover', go_deeper: 'Further insight' };
  const names: CueCategory[] = ['must_cover', 'go_deeper'];
  const statusFor = (category: CueCategory) => {
    if (complete) return views[category].message;
    if (sending) return 'Requesting AI cues…';
    return error || (!state && connectionMessage) || views[category].message;
  };
  const action: RecoveryAction | null = sheet ? (error && !complete ? 'refresh' : views[sheet].action) : null;
  const actionLabel = action ? { refresh: 'Refresh AI cues', generate: 'Generate AI cues', retry: 'Retry AI cues', confirm: 'Confirm AI cue retry' }[action] : null;
  const sheetItems = sheet ? views[sheet].cues : [];
  const sheetStatus = sheet ? statusFor(sheet) : null;
  // Closing releases input immediately. Keep the outgoing sheet mounted until its own animation finishes.
  const finishClose = (request: number) => {
    if (closing.current === request) {
      setSheet(null);
      onSheetDismissed?.();
    }
  };
  // The sheet always closes back into the card it opened from (a scrim tap, a swipe or Back).
  const closeSheet = (v0 = 0) => {
    if (closing.current !== null) return;
    const request = ++nextClose.current;
    closing.current = request;
    setDismissing(true);
    onSheetOpenChange?.(false);
    playSound('sheetClose');
    water.animate(0, v0, { onDone: () => finishClose(request) });
  };
  const settleSheet = (v0 = 0) => {
    if (closing.current === null) water.animate(1, v0);
  };
  const openSheet = (category: CueCategory) => {
    closing.current = null;
    setOpenedAt(overlayOpenPoint() ?? { x: category === 'must_cover' ? 105 : 285, y: panelTop + 67 });
    setDismissing(false);
    setSheet(category);
    onSheetOpenChange?.(true);
    playSound('sheetOpen');
    water.hold(0);
    water.animate(1, 0, { stagger: true });
  };
  return <View style={[styles.panel, { top: panelTop }]}>
    <View pointerEvents="none" style={styles.heading}><Txt style={styles.sectionTitle}>CUES</Txt><View style={styles.rule} /></View>
    <View style={styles.cards}>
      {names.map(category => {
        const data = views[category], cue = data.cues[0], count = data.cues.length;
        const empty = !cue;
        const status = statusFor(category);
        const pending = !cue && !status && state?.state !== 'completed';
        const label = cue ? shortCueLabel(cue.text) : status || (state?.state === 'completed' ? 'Nothing extra here' : 'Cues are on the way');
        return <Pressable key={category} accessibilityRole="button"
          accessibilityLabel={ui(`Open ${labels[category]} cues`)}
          onPress={() => openSheet(category)} style={[styles.card, { borderColor: 'transparent', opacity: empty ? 0.8 : 1 }]}>
          <SmoothSurface radius={14} fill={c.surface06} stroke={c.hair} inset={1} />
          <View style={styles.cardTitle}><Txt style={[styles.kind, { color: category === 'must_cover' ? c.accent : c.muted }]}>{labels[category]}</Txt><Txt style={{ color: c.muted, fontSize: 18 }}>›</Txt></View>
          {pending ? <View accessible accessibilityLabel={ui(label)}><SkeletonLines color={c.surface12} /></View>
            : <Txt verbatim={!!cue} numberOfLines={2} style={cue ? styles.cardLabel : styles.cardStatus}>{label}</Txt>}
          {count > 1 && <Txt numberOfLines={1} style={styles.more}>{`+${count - 1} more`}</Txt>}
        </Pressable>;
      })}
    </View>
    {sheet && <View pointerEvents={dismissing ? 'none' : 'auto'} accessibilityElementsHidden={dismissing}
      importantForAccessibility={dismissing ? 'no-hide-descendants' : 'auto'} style={[styles.sheetLayer, { top: -panelTop, bottom: -(frame.height - panelTop - panelHeight) }]}>
      <Animated.View pointerEvents="none" style={[styles.scrim, { backgroundColor: c.scrim }, scrimOpacity]} />
      <Pressable accessibilityLabel={ui("Close cue sheet")} onPress={() => closeSheet()} style={styles.scrim} />
      <WaterOverlay control={water} origin={openedAt} surface={c.dialog} ghost={c.surface06} fit radius={28}
        pointerEvents={dismissing ? 'none' : 'box-none'} onBox={box => { sheetHeight.current = box.h; }}>
      <PanView fromTouchStart style={[styles.sheet, { backgroundColor: c.dialog, borderColor: c.line }]}
        onMoveShould={(_e, g) => closing.current === null && g.dy > 8 && g.dy > Math.abs(g.dx)}
        onMove={(_e, g) => { if (closing.current === null) water.hold(dragProgress(1, Math.max(0, g.dy / frame.s), sheetHeight.current)); }}
        onRelease={(_e, g) => {
          const len = sheetHeight.current, p = dragProgress(1, Math.max(0, g.dy / frame.s), len), vp = releaseSpeed(g.vy, frame.s, len);
          if (releaseCloses(p, vp)) closeSheet(vp); else settleSheet(vp);
        }}
        onTerminate={() => settleSheet(-releaseVelocity().vy / sheetHeight.current)}>
        <View style={[styles.handle, { backgroundColor: c.muted2 }]} />
        <View style={styles.sheetHeader}><Txt style={[styles.sheetTitle, { color: sheet === 'must_cover' ? c.accent : c.text }]}>{labels[sheet]}</Txt>
          <Txt numberOfLines={1} style={styles.context}>Slide {slide + 1}</Txt></View>
        <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetItems}>
          {!!sheetStatus && <Txt style={styles.status}>{sheetStatus}</Txt>}
          {action && <Pressable accessibilityRole="button" accessibilityLabel={ui(actionLabel!)} disabled={busy}
            onPress={() => onRecover(action)} style={styles.recovery}>
            <Txt style={[styles.status, { color: c.accent }]}>{actionLabel}</Txt>
          </Pressable>}
          {sheetItems.length ? sheetItems.map((item, index) => (
            <View key={`${sheet}-${index}`} style={styles.detail}>
              <View style={[styles.bullet, { backgroundColor: c.accent }]} />
              <Txt verbatim style={styles.detailTitle}>{item.text}</Txt>
            </View>
          ))
            : !sheetStatus && <Txt style={styles.status}>Cues are not available yet. Try again when the server is reachable.</Txt>}
        </ScrollView>
      </PanView>
      </WaterOverlay>
      {/* OpenAI Codex, 2026-11-20: the sheet gesture caption stays anchored during drag. */}
      {!dismissing && <Txt pointerEvents="none" style={styles.closeHint}>↓ Swipe down to close</Txt>}
    </View>}
  </View>;
}
function shortCueLabel(text: string) {
  const source=text.trim(),cut=source.search(/[—:,]/u);
  if(cut<0)return source;
  const before=source.slice(0,cut).trim();
  return before.split(/\s+/u).length>=3?before:source;
}
const styles = createThemedStyles({
  panel: { position: 'absolute', left: 16, right: 16, top: 372 },
  // Raise only the heading to preserve the space below the cue cards while recording.
  heading: { height: 20, flexDirection: 'row', alignItems: 'center', gap: 8, transform: [{ translateY: -5 }] },
  sectionTitle: { fontFamily: F.bold, fontSize: 13.5, color: C.secondary, letterSpacing: 0.6 },
  rule: { flex: 1, height: 1, backgroundColor: C.hair },
  cards: { flexDirection: 'row', gap: 10, marginTop: 0 },
  card: { flex: 1, height: 114, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingTop: 11, paddingBottom: 9 },
  cardTitle: { height: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kind: { fontFamily: F.bold, fontSize: 13.5, lineHeight: 18 },
  cardLabel: { marginTop: 5, fontFamily: F.semibold, fontSize: 16, lineHeight: 20, color: C.text, flex: 1 },
  cardStatus: { marginTop: 5, fontFamily: F.medium, fontSize: 13.5, lineHeight: 18, color: C.secondary, flex: 1 },
  more: { fontFamily: F.bold, fontSize: 13.5, lineHeight: 17, color: C.secondary },
  recovery: { minHeight: 44, justifyContent: 'center' },
  status: { fontFamily: F.medium, fontSize: 13.5, lineHeight: 18, color: C.secondary },
  sheetLayer: { position: 'absolute', top: -372, right: -16, bottom: -844, left: -16, zIndex: 50, justifyContent: 'flex-end' },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  sheet: { minHeight: 348, maxHeight: 644, paddingTop: 12, paddingHorizontal: 24, paddingBottom: 50, borderTopWidth: 1, borderColor: C.line, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  handle: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', opacity: 0.45 },
  sheetHeader: { marginTop: 18, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  sheetTitle: { fontFamily: F.display, fontSize: 22, lineHeight: 27 },
  context: { flex: 1, textAlign: 'right', fontFamily: F.medium, fontSize: 13.5, color: C.secondary },
  sheetScroll: { marginTop: 26 },
  sheetItems: { gap: 20, paddingBottom: 24 },
  detail: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  bullet: { width: 8, height: 8, borderRadius: 4, marginTop: 7 },
  detailTitle: { flex: 1, fontFamily: F.bold, fontSize: 17, lineHeight: 23, color: C.text },
  closeHint: { position: 'absolute', bottom: 24, left: 24, right: 24, textAlign: 'center', fontFamily: F.medium, fontSize: 14.5, color: C.secondary },
});
