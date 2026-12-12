// OpenAI Codex review routing: docs/ai-collaboration/prompt-logs/seoyeon/iteration-2.md#record-137
// AI-generated/modified with Claude (Anthropic), Iteration 2 (2026-10-14).
// OpenAI Codex light-mode compare: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-081
// Attribution: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-043
// OpenAI Codex follow-up: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-047
// OutLoud redesign: Compare takes (SPEC §4.5).
import { useUiText } from '../design/language';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Enter, Txt, useFrame } from '../design/frame';
import { Glyph } from '../design/icons';
import { PanView } from '../design/PanView';
import { C, F } from '../design/tokens';
import { createThemedStyles, useTheme } from '../design/theme';
import { Dialog, HintRow, PageSurface, RecordButton } from '../design/ui';
import { summarizeTake } from '../domain/analysis';
import { fmt } from '../domain/format';
import { BACK_T, PAGE_TURN } from '../domain/gestures';
import { buildLines } from '../domain/lines';
import { partSeconds, runAttemptIds, type Run } from '../domain/run';
import { scorablePoints } from '../domain/words';
import { resolveCompare } from '../features/rehearsal/takes';
import { audioOf } from '../features/rehearsal/analysis';
import { useSegmentPlayer } from '../features/rehearsal/useSegmentPlayer';
import { transcriptsFor, useDeckModel } from '../features/presentations/useDeckModel';
import { useBack, useShell } from './shared';
import { useHorizontalSwipeMotion } from './swipeMotion';
import { useFeatureOpen } from '../services/useFeatureOpen';
import { haptic, playSound } from '../design/feedback';

// OpenAI Codex, 2026-11-23: keep controls stationary when switching takes.
const takeFade = FadeIn.duration(180);

export function CompareScreen() {
  useFeatureOpen('compare_takes');
  const ui = useUiText();
  const { c: palette } = useTheme();
  const frame = useFrame();
  const { go, nav } = useShell();
  const model = useDeckModel(nav.deckId);
  const [keep, setKeep] = useState<'old' | 'new'>('old');
  const [discardAsk, setDiscardAsk] = useState(false);
  // Drag direction, picked on the first move and kept until release, so a held sideways swipe can't turn into discard.
  const panAxis = useRef<'x' | 'y' | null>(null);
  const player = useSegmentPlayer();
  const swipe = useHorizontalSwipeMotion();
  const c = model?.state.compare ?? null;

  const view = useMemo(() => {
    if (!model || !c) return null;
    const { deck } = model;
    const sl = c.slides, first = sl[0], last = sl[sl.length - 1];
    const tgt = sl.reduce((a, i) => a + (deck.targets[i] ?? 0), 0);
    const points = sl.flatMap(i => scorablePoints(deck.slides[i]?.points ?? []));
    const summary = (run: Run) => {
      const ids = runAttemptIds({ ...run, parts: sl.map(i => run.parts[i]) });
      const { transcripts, stages } = transcriptsFor(ids);
      const lines = buildLines(run, model.n, transcripts, model.state.edits, model.vocab).filter(l => sl.includes(l.slide));
      const ready = ids.every(id => transcripts.has(id) || stages.get(id) === 'no_speech');
      return summarizeTake(sl.map(i => partSeconds(run.parts[i])), lines, points, ready);
    };
    const A = summary(c.prev), B = summary(c.next);
    return {
      title: c.whole ? deck.title : sl.length === 1 ? deck.slides[first]?.title ?? 'Slide ' + (first + 1) : 'Slides ' + (first + 1) + '–' + (last + 1),
      label: (c.whole ? 'Whole presentation' : sl.length === 1 ? 'Slide ' + (first + 1) : sl.length + ' slides') + ' · choose one recording',
      A, B, tgt, points, first, slides: sl, whole: c.whole, many: sl.length > 1,
    };
  }, [c, model]);

  // John (2026-12-12, Build 102): after a whole-talk redo, keeping a take opens Overall review; a one-slide redo opens that slide.
  const finish = (which: 'old' | 'new', destination: 'full' | 'review' | 'rehearse') => {
    if (!model || !view) return;
    player.stop();
    const resolved = resolveCompare(model.deck.id, which);
    const requested = Math.max(0, Math.min(model.n - 1, nav.sel));
    const inScope = c?.slides.includes(requested) || requested === c?.next.sel;
    const fallback = c?.slides.find(i => partSeconds(resolved?.parts[i]) > 0);
    const selected = inScope && partSeconds(resolved?.parts[requested]) > 0 ? requested :
      fallback ?? Math.max(0, resolved?.parts.findIndex(part => partSeconds(part) > 0) ?? -1);
    go(destination, { nav: 'fade', deckId: model.deck.id, slide: selected, sel: selected,
      from: destination === 'rehearse' ? null : 'rehearse' });
  };
  // Resolve the pending comparison before allowing navigation back to rehearsal.
  const askToDiscard = () => {
    swipe.cancel();
    player.stop();
    setDiscardAsk(true);
  };
  useBack(true, () => {
    if (discardAsk) setDiscardAsk(false);
    else if (c) askToDiscard();
    else if (model) go('rehearse', { nav: 'fade', deckId: model.deck.id, slide: Math.max(0, Math.min(model.n - 1, nav.sel)) });
    else go('home');
    return true;
  });

  if (!model || !view) return null;
  const selected = keep === 'old' ? view.A : view.B;
  const keepLabel = keep === 'old' ? 'Keep old take' : 'Keep new take';
  const selectTake = (kind: 'old' | 'new') => {
    if (kind === keep) {
      swipe.settle();
      return;
    }
    playSound('tick'); haptic('segment-tick');
    swipe.cancel();
    player.stop();
    setKeep(kind);
  };
  const playKey = `compare:${model.deck.id}:${keep}`;
  const playSelected = () => {
    const source = keep === 'old' ? c?.prev : c?.next;
    if (!source) return;
    const segments = view.slides.flatMap(i => {
      const part = source.parts[i], uri = part && audioOf(part.attemptId);
      return part && uri ? part.segments.filter(s => s.endMs > s.startMs).map(s => ({ uri, ...s })) : [];
    });
    if (segments.length) void player.playSegments(playKey, segments);
  };
  const other = keep === 'old' ? view.B : view.A;
  // OpenAI Codex, 2026-11-23: compare the displayed durations for the selected tab.
  const durationDelta = Math.round(selected.time) - Math.round(other.time);
  const otherTakeLabel = keep === 'old' ? 'new take' : 'old take';
  const durationLabel = durationDelta === 0 ? 'Same time'
    : `${fmt(Math.abs(durationDelta))} ${durationDelta < 0 ? 'shorter' : 'longer'} than the ${otherTakeLabel}`;
  const statDelta=(value:number,otherValue:number,lowerBetter=false)=>{
    if(value===otherValue)return 'No change';
    const amount=Math.abs(value-otherValue);
    return lowerBetter?`${amount} ${value<otherValue?'fewer':'more'}`:`${value>otherValue?'+':''}${value-otherValue}`;
  };
  const currentPoints=selected.ready?selected.said.length:null,otherPoints=other.ready?other.said.length:null;
  const playActive=player.playingKey===playKey&&!player.paused;
  const togglePlay=()=>{if(player.playingKey===playKey){player.setPaused(!player.paused);return;}playSelected();};
  // Centre the 84 dp action and its label between Play and the footer hints.
  const hintTop=(frame.compact?760:844)-24-22;
  const keepTop=(526+hintTop-116)/2;
  return (
    <><Enter kind={nav.nav}><PanView style={StyleSheet.absoluteFill} disabled={discardAsk}
      importantForAccessibility={discardAsk ? 'no-hide-descendants' : 'auto'}
      onMoveShould={(_e,g)=>(Math.abs(g.dx)>18&&Math.abs(g.dx)>Math.abs(g.dy))||(g.dy>12&&g.dy>Math.abs(g.dx))}
      onGrant={()=>{panAxis.current=null;}}
      onMove={(_e,g)=>{if((panAxis.current??=Math.abs(g.dx)>Math.abs(g.dy)?'x':'y')==='x')swipe.move(g.dx);else swipe.settle();}}
      onRelease={(_e,g)=>{
        const horizontal = (panAxis.current ?? (Math.abs(g.dx) > Math.abs(g.dy) ? 'x' : 'y')) === 'x';
        panAxis.current = null;
        // Build 140 (John): the same firmer distances as the other pages.
        if (!horizontal && g.dy / frame.s > BACK_T) {
          askToDiscard();
          return;
        }
        if (horizontal && (g.dx / frame.s < -PAGE_TURN || g.vx < -1)) selectTake('new');
        else if (horizontal && (g.dx / frame.s > PAGE_TURN || g.vx > 1)) selectTake('old');
        else swipe.settle();
      }}
      onTerminate={()=>{panAxis.current=null;swipe.settle();}}>
      <PageSurface hue={model.deck.hue} />
      <View style={styles.header} pointerEvents="none">
        <Txt verbatim={view.whole || (view.slides.length === 1 && !!model.deck.slides[view.first]?.title)} numberOfLines={1} style={styles.title}>{view.title}</Txt>
        <Txt style={styles.label}>Compare takes</Txt>
      </View>
      <View style={[styles.segment, { backgroundColor: palette.raised, borderColor: palette.line }]}>
          {(['old', 'new'] as const).map(kind => <Pressable key={kind} accessibilityRole="button" accessibilityState={{ selected: keep === kind }}
            onPress={() => selectTake(kind)} style={[styles.segmentOption, keep === kind && { backgroundColor: palette.text }]}>
            <Txt style={[styles.segmentText, { color: keep === kind ? palette.onAccent : palette.secondary }]}>{kind === 'old' ? 'Old take' : 'New take'}</Txt>
          </Pressable>)}
      </View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,swipe.style]}>
        <Animated.View key={keep} entering={takeFade} style={StyleSheet.absoluteFill}>
          <View style={styles.bigRow}>
            <Txt style={styles.big}>{fmt(selected.time)}</Txt>
            <Txt style={[styles.change, { color: palette.secondary }]}>{durationLabel}</Txt>
          </View>
          <View style={styles.metrics}>
            <Metric label="Fillers" value={selected.ready?String(selected.ft):'—'} delta={selected.ready&&other.ready?statDelta(selected.ft,other.ft,true):'—'} />
            <Metric label="Key points" value={currentPoints==null||!view.points.length?'—':`${currentPoints} of ${view.points.length}`} delta={currentPoints!=null&&otherPoints!=null?statDelta(currentPoints,otherPoints):'—'} />
            <Metric label="Pace" value={selected.wpm==null?'—':`${selected.wpm} wpm`} delta={selected.wpm!=null&&other.wpm!=null?statDelta(selected.wpm,other.wpm):'—'} />
          </View>
        </Animated.View>
      </Animated.View>
      <Pressable accessibilityRole="button" accessibilityLabel={ui(playActive?'Pause selected take':`Play ${keep} take`)} onPress={togglePlay} style={[styles.playButton,{backgroundColor:palette.strong}]}>
        <Glyph name={playActive?'p-pause':'p-play'} size={22} color={palette.onAccent}/>
      </Pressable>
      {!!player.error && <Txt accessibilityRole="alert" style={[styles.playError, { color: palette.secondary }]}>{player.error}</Txt>}
      <RecordButton green glyph="check" label={keepLabel} onPress={() => finish(keep, c?.whole ? 'full' : 'review')} style={[styles.keepButton,{top:keepTop}]}/>
      <Txt pointerEvents="none" style={[styles.keepLabel,{top:keepTop+94}]}>{keepLabel}</Txt>
    </PanView></Enter>
    {/* OpenAI Codex, 2026-11-20: keep the take-switch cue in one place. */}
    {discardAsk
      ? <Dialog title="Discard new take?" body="Your old take will stay selected." confirm="Discard" onConfirm={() => finish('old', 'rehearse')} onCancel={() => setDiscardAsk(false)} />
      : <HintRow style={styles.hints} hints={[{icon:'h-spin',text:'Switch take'},{icon:'h-dn',text:'Back',nudge:'down'}]}/>}
    </>
  );
}

function Metric({label,value,delta}:{label:string;value:string;delta:string}){
  const{c}=useTheme();
  return <View style={styles.metric}>
    <Txt style={[styles.metricValue,{color:c.text}]}>{value}</Txt>
    <Txt style={[styles.metricLabel,{color:c.secondary}]}>{label}</Txt>
    <Txt style={[styles.metricDelta,{color:c.secondary}]}>{delta}</Txt>
  </View>;
}

const styles = createThemedStyles({
  header: { position: 'absolute', left: 40, right: 40, top: 46, alignItems: 'center' },
  title: { fontFamily: F.display, fontSize: 18, lineHeight: 21.6, letterSpacing: -0.3, color: C.text },
  label: { marginTop: 3, fontFamily: F.medium, fontSize: 13.5, color: C.secondary },
  bigRow: { position: 'absolute', top: 200, left: 24, right: 24, alignItems: 'center', gap: 8 },
  big: { fontFamily: F.display, fontSize: 52, lineHeight: 56, letterSpacing: -1.6, color: C.text, fontVariant: ['tabular-nums'] },
  change: { fontFamily: F.semibold, fontSize: 16, textAlign: 'center' },
  metrics:{position:'absolute',top:330,left:24,right:24,flexDirection:'row',justifyContent:'space-between',gap:8},
  metric:{flex:1,alignItems:'center',gap:4},metricValue:{fontFamily:F.display,fontSize:24,lineHeight:29,fontVariant:['tabular-nums']},metricLabel:{fontFamily:F.medium,fontSize:14},metricDelta:{fontFamily:F.semibold,fontSize:13.5},
  segment:{position:'absolute',top:118,left:40,right:40,height:50,flexDirection:'row',borderWidth:1,borderRadius:25,padding:4,gap:4},
  segmentOption: { flex: 1, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontFamily: F.bold, fontSize: 15, lineHeight: 20 },
  playButton:{position:'absolute',left:167,top:470,width:56,height:56,borderRadius:28,alignItems:'center',justifyContent:'center'},
  playError:{position:'absolute',top:538,left:24,right:24,textAlign:'center',fontFamily:F.medium,fontSize:13.5},
  keepButton:{left:153},keepLabel:{position:'absolute',left:24,right:24,textAlign:'center',fontFamily:F.semibold,fontSize:16,color:C.text},hints:{bottom:24},
});
