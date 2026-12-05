// OpenAI Codex reliability fixes: docs/ai-collaboration/prompt-logs/unattributed/iteration-2.md#record-138
// Home's v2 score and three compact run statistics (UI spec S01).
import { useUiText } from '../design/language';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { Txt, useFrame } from '../design/frame';
import { UIIcon } from '../design/icons';
// Claude Code, prompted by Seoyeon (2026-11-15): Home shares Full Review's v3 score when the server offers it.
import { useRunScores } from '../features/feedback/useRunFeedbackV3';
import { scoreLevelColor, scoreNumber } from '../features/feedback/presentationScoreDisplay';
import { createThemedStyles, useTheme } from '../design/theme';
import { C, F } from '../design/tokens';
import { PULL_T } from '../domain/gestures';
import { fmt } from '../domain/format';
import { runAttemptIds } from '../domain/run';
import { useDeckModel } from '../features/presentations/useDeckModel';
import type { HomeShared } from './shared';
import { RollingNumber } from '../design/motion';

// OpenAI Codex, 2026-11-19: neighboring decks crossfade with the moving carousel; only the front stats fetch.
export function HomeFeedbackStats({ deckId, home, active, onOpenReview, index = 0, count = 1 }: { deckId: string | null; home: HomeShared; active: boolean; onOpenReview: () => void; index?: number; count?: number }) {
  const ui = useUiText();
  const { c } = useTheme();
  const compact = useFrame().compact;
  const model = useDeckModel(deckId);
  const { scores } = useRunScores(model, active);
  const style = useAnimatedStyle(() => {
    const pull = Math.min(1, Math.abs(home.vy.value) / PULL_T);
    const distance = count > 1 ? Math.abs((((index - home.p.value + count / 2) % count) + count) % count - count / 2) : 0;
    return { opacity: (home.vy.value < 0 ? 1 - Math.min(1, pull * 1.6) * 0.9 : 1) * Math.max(0, 1 - distance) };
  });
  if (!model) return null;
  const { stats, state } = model;
  const run = state.run;
  const score = run ? scoreNumber(scores.overall.score) : null;
  const color = score === null ? c.muted : scoreLevelColor(scores.overall.level, c);
  const critical = scores.items.filter(item => item.level === 'beginning' || item.level === 'emerging').length;
  const hasSlideScores=scores.items.some(item=>item.score!==null);
  const target = model.deck.targets.reduce((sum, seconds) => sum + seconds, 0);
  const cols = [
    // Claude (Anthropic), 2026-12-03: S01's red warning triangle beside a plain count.
    { icon: !hasSlideScores ? null : critical ? 'i-warn' as const : 'i-check' as const, value: hasSlideScores?String(critical):'—', label: 'critical', color: !hasSlideScores?c.muted:critical ? c.text : c.good, iconColor: critical ? c.bad : c.good },
    { icon: null, value: run ? fmt(model.total) : '—', label: target ? `of ${fmt(target)}` : 'duration', color: run && target && model.total > target ? c.gold : c.text, iconColor: c.text },
    { icon: null, value: stats?.wpm == null ? '—' : String(stats.wpm), label: 'wpm', color: c.text, iconColor: c.text },
  ];
  const composed = runAttemptIds(run).length > 1;
  const scoreStatus = scores.overall.status === 'Combined recordings' ? 'Overall score unavailable' : scores.overall.status;
  return <Animated.View pointerEvents={active ? 'box-none' : 'none'} style={[styles.root, style]}>
    {run ? <View pointerEvents="box-none" style={styles.scoreSlot}>
      {score !== null ? <Pressable accessibilityRole="button" accessibilityLabel={ui(`Open full review, presentation score ${score} percent`)}
        onPress={onOpenReview} style={styles.scoreTarget}>
          {/* Claude (Anthropic), 2026-12-03: the score's digits roll into place. */}
          <View style={styles.scoreRow}><RollingNumber value={score} style={[styles.score, compact && styles.compactScore, { color }]} />
            <Txt style={[styles.unit, compact && styles.compactUnit, { color }]}>%</Txt></View></Pressable>
        : composed ? <Pressable accessibilityRole="button" accessibilityLabel={ui('Open full review')} onPress={onOpenReview} style={styles.scoreTarget}>
            <Txt style={[styles.score, styles.composedScore, { color: c.muted, opacity: 0.45 }]}>—</Txt>
            <Txt numberOfLines={2} style={[styles.composed, { color: c.muted }]}>{scoreStatus}</Txt>
          </Pressable>
        : <Txt style={[styles.score, compact && styles.compactScore, { color: c.muted, opacity: 0.45 }]}>—</Txt>}
    </View> : <Txt style={[styles.noRun, { color: c.muted }]}>No run yet</Txt>}
    {run && <View style={styles.columns}>
      {cols.map((item, index) => <View key={item.label} style={[styles.column, index > 0 && styles.withRule]}>
        <View style={styles.valueRow}>{item.icon && <UIIcon name={item.icon} size={22} color={item.iconColor} />}
          <Txt style={[styles.value, { color: item.color }]}>{item.value}</Txt></View>
        <Txt style={[styles.label, { color: c.muted }]}>{item.label}</Txt>
      </View>)}
    </View>}
  </Animated.View>;
}
const styles = createThemedStyles({
  root: { position: 'absolute', left: 24, right: 24, top: 548, height: 160, alignItems: 'center' },
  scoreSlot: { width: '100%', height: 76, alignItems: 'center', justifyContent: 'center' },
  scoreTarget: { minWidth: 120, maxWidth: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  scoreRow: { flexDirection: 'row', alignItems: 'flex-end' },
  score: { fontFamily: F.display, fontSize: 64, lineHeight: 68, letterSpacing: -2, fontVariant: ['tabular-nums'], includeFontPadding: false },
  unit: { marginLeft: 2, marginBottom: 7, fontFamily: F.display, fontSize: 26, lineHeight: 32 },
  compactScore: { fontSize: 52, lineHeight: 56 },
  compactUnit: { marginBottom: 6, fontSize: 22, lineHeight: 28 },
  noRun: { marginTop: 7, fontFamily: F.medium, fontSize: 15, lineHeight: 22 },
  composedScore: { fontSize: 34, lineHeight: 32 },
  composed: { marginTop: 1, fontFamily: F.medium, fontSize: 14, lineHeight: 18, textAlign: 'center', includeFontPadding: false },
  columns: { width: '100%', height: 58, marginTop: 14, flexDirection: 'row', alignItems: 'center' },
  column: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  withRule: { borderLeftWidth: 1, borderLeftColor: C.hair },
  valueRow: { height: 29, flexDirection: 'row', alignItems: 'center', gap: 6 },
  value: { fontFamily: F.display, fontSize: 24, lineHeight: 29, fontVariant: ['tabular-nums'] },
  label: { fontFamily: F.medium, fontSize: 14, lineHeight: 18 },
});
