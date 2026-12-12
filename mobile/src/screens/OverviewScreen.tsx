import { useAppLanguage, useUiText } from '../design/language';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type GestureResponderEvent, type PanResponderGestureState, type ViewStyle, type StyleProp } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Enter, Txt, useFrame } from '../design/frame';
import { Glyph, UIIcon } from '../design/icons';
import { EASE_SCREEN, F, FRAME_H, FRAME_W, PRESENTATION_TITLE } from '../design/tokens';
import { BACK_FADE_Y, REVIEW_PAGE_SWIPE, PAGE_OPEN_MS } from '../domain/gestures';
import { useTheme } from '../design/theme';
import { HintRow, PageSurface } from '../design/ui';
import { useTileEntrance } from '../design/motion';
import { fmt } from '../domain/format';
import { useDeckModel } from '../features/presentations/useDeckModel';
import { useRunFeedbackStatus } from '../features/feedback/useRunFeedbackStatus';
// Claude Code, prompted by Seoyeon (2026-11-15): feedback v3 in Full Review; see docs/ai-feedback-reimplementation.md.
import { useRunScores } from '../features/feedback/useRunFeedbackV3';
import { scoreLevelColor, scoreLevelLabel } from '../features/feedback/presentationScoreDisplay';
import { runAttemptIds } from '../domain/run';
import { useWaterDrag } from './waterGestures';
import { setSlideTileOrigin } from '../design/slideTileOrigins';
import { useBack, useShell } from './shared';
import { usePageFooter } from './pageFooter';
import { PanView } from '../design/PanView';
import { haptic, navigationSoundNow, playSound } from '../design/feedback';

const TILE_ROW_HEIGHT = 46;
const TILE_ROW_GAP = 8;
const TILE_GRID_HEIGHT = TILE_ROW_HEIGHT * 4 + TILE_ROW_GAP * 3;
const CONTENT_TOP = PRESENTATION_TITLE.top;
const CONTENT_INSET = 24;
const SUMMARY_MAX_HEIGHT = 270;
const PEEK_THRESHOLD = 40;
const PEEK_WIDTH = 220;
type SlidePeek = { slide: number; x: number; y: number; armed: boolean };
type PeekTouch = { slide: number; id: string; startY: number };

export function OverviewScreen({active=true}:{active?:boolean}) {
  const ui = useUiText(), language = useAppLanguage(), frame = useFrame();
  const {c}=useTheme(),{go,nav,qaPull}=useShell(),model=useDeckModel(nav.deckId);
  // OpenAI Codex, 2026-11-19: fade Full Review over the page that opened it.
  const fadeY=useSharedValue(0);
  const tileRefs=useRef(new Map<number, View>());
  const footer=usePageFooter(active,fadeY,nav.from==='rehearse'?'rehearse':'home');
  const leaving=useRef(false);
  const dragDirection=useRef<'up' | 'down' | null>(null);
  const [peek, setPeek] = useState<SlidePeek | null>(null);
  if (!active && peek) setPeek(null);
  const peekTouch = useRef<PeekTouch | null>(null);
  const closePeek = () => {
    if (!peekTouch.current) return;
    peekTouch.current = null;
    setPeek(null);
    playSound('peekClose');
  };
  const [gridHeight, setGridHeight] = useState(TILE_GRID_HEIGHT);
  const [summaryHeight, setSummaryHeight] = useState(SUMMARY_MAX_HEIGHT);
  const [summaryContentHeight, setSummaryContentHeight] = useState(0);
  const summaryOffset = useRef(0);
  const panDriving = useRef(false);
  const edge = useRef<{ box: 'summary' | 'grid'; x: number; y: number; top: boolean; bottom: boolean; lastY: number; lastT: number; vy: number; driving: boolean } | null>(null);
  const grid = useRef<{ top: number | null; offset: number }>({ top: null, offset: 0 });
  const scrollSummary = summaryContentHeight > summaryHeight + 1;
  // Jaewon's water drop (Build 102 port): on a Water drop page a back drag shrinks the page instead of fading it.
  const drag=useWaterDrag(fadeY,active,nav.visit);
  const swipeFade=useAnimatedStyle(()=>({opacity:drag.water?1:Math.max(0,1-Math.max(0,fadeY.value)/BACK_FADE_Y)}));
  useEffect(()=>{if(!active){peekTouch.current=null;leaving.current=false;if(fadeY.get()>0)fadeY.set(0);}},[active,fadeY]);
  const runScores=useRunScores(model,active),v3=runScores.v3,scores=runScores.scores;
  const feedback=useRunFeedbackStatus(model,active&&!v3);
  const run=model?.state.run;
  const toBack=()=>nav.from==='rehearse'
    ? go('rehearse',{deckId:nav.deckId,slide:nav.sel,sel:nav.sel})
    : go('home');
  // Build 102: the system Back gesture fades out like a downward swipe instead of cutting.
  const leaveBack=()=>{if(drag.water)toBack();else fadeY.set(withTiming(BACK_FADE_Y,{duration:REVIEW_PAGE_SWIPE.exitMs,easing:EASE_SCREEN},done=>{if(done)runOnJS(toBack)();}));};
  useBack(active,()=>{if(peekTouch.current)closePeek();else if(!leaving.current){leaving.current=true;navigationSoundNow('close',{swipe:false});leaveBack();}return true;});
  if(!model||!run)return null;
  const total=model.total,target=model.targetSum;
  const recordedAt = new Date(run.createdAt);
  const date = Number.isFinite(recordedAt.getTime())
    ? recordedAt.toLocaleDateString(language === 'ko' ? 'ko-KR' : 'en-US', { dateStyle: 'medium' }) : '';
  const recordedLabel = language === 'ko' ? `녹음일 ${date}` : `Recorded ${date}`;
  const score=scores.overall;
  const wpm=model.stats?.wpm;
  const stale=!!score.state?.stale||/outdated|updating/i.test(score.status);
  const scoreStatus=score.status==='Combined recordings'?'Overall score unavailable':score.status;
  const scoringSelection = runAttemptIds(run).length > 1 &&
    ['Scoring selected takes…', 'Transcript pending', 'Transcript changes pending', 'Settings sync pending', 'Overall score sync pending'].includes(scoreStatus);
  // Long statuses ("Record the whole presentation…") and the updating state go on the line below, not in the 58 px number slot.
  const status=score.score===null?(stale||scoreStatus.length>14?'—':scoreStatus):`${score.score}%`;
  const critical=scores.items.filter(item=>item.level==='beginning'||item.level==='emerging').length;
  const hasSlideScores=scores.items.some(item=>item.score!==null);
  const tiles=Array.from({length:model.n},(_,i)=>scores.items[i]);
  const rowCount = Math.ceil(tiles.length / 7);
  const gridContentHeight = rowCount * TILE_ROW_HEIGHT + Math.max(0, rowCount - 1) * TILE_ROW_GAP;
  const scrollGrid = gridContentHeight > gridHeight + 1;
  // Jaewon's water drop (Build 102 port): tiles are measured while this page rests, so a slide review opens in the
  // tile's score colour and closes into the tile of the slide it shows.
  const measureTiles = () => {
    for (const [index, node] of tileRefs.current) node.measureInWindow?.((left, top, width, height) => {
      if (width > 0 && height > 0) setSlideTileOrigin(model.deck.id, index, { x: (left + width / 2 - frame.left) / frame.s,
        y: (top + height / 2 - frame.top) / frame.s, radius: Math.min(width, height) / (2 * frame.s), dir: 'center', v: 0, ripple: true });
    });
  };
  const openSlide = (sel: number) => {
    measureTiles();
    const item = scores.items[sel];
    go('review', drag.water ? { deckId: model.deck.id, sel, from: 'full', transitionColor: item?.score != null ? scoreLevelColor(item.level, c) : c.surface }
      : { deckId: model.deck.id, sel, from: 'full' });
  };
  const movePeek = ({ nativeEvent }: GestureResponderEvent) => {
    const held = peekTouch.current;
    if (!held) return;
    if (nativeEvent.touches.length > 1) { closePeek(); return; }
    const touch = nativeEvent.changedTouches.find(item => item.identifier === held.id);
    if (!touch) return;
    const armed = (touch.pageY - held.startY) / frame.s < -PEEK_THRESHOLD;
    setPeek(current => current && current.armed !== armed ? { ...current, armed } : current);
  };
  const releasePeek = ({ nativeEvent }: GestureResponderEvent) => {
    const held = peekTouch.current;
    const touch = held && nativeEvent.changedTouches.find(item => item.identifier === held.id);
    if (!held || !touch) return;
    const armed = (touch.pageY - held.startY) / frame.s < -PEEK_THRESHOLD;
    closePeek();
    if (!armed || leaving.current) return;
    leaving.current = true;
    haptic('gesture-end');
    openSlide(held.slide);
  };
  const openFeedback=()=>go('feedback',{deckId:model.deck.id,sel:nav.sel,from:'full'});
  // OpenAI Codex, 2026-11-19: Listen Back returns to this screen, regardless of how Full Review was opened.
  const openListen=()=>go('listen',{deckId:model.deck.id,sel:nav.sel,from:'full'});
  const openQA=()=>go('qa',{deckId:model.deck.id,sel:nav.sel,from:'full'});
  const resetSwipe=()=>drag.reset();
  const fromRehearsal = nav.from === 'rehearse';
  const sharedTitleEntry = fromRehearsal || nav.from === 'wait';
  const pageMove = (g: { dx: number; dy: number }) => {
    const direction = dragDirection.current ??= g.dy < 0 ? 'up' : 'down';
    if (direction === 'up') {
      qaPull?.update({ deckId: model.deck.id, sel: nav.sel, from: 'full' }, -g.dy/frame.s, frame.compact ? 760 : FRAME_H);
    } else drag.move(g.dy/frame.s);
  };
  const pageRelease = (g: { dy: number; vy: number }) => {
    if (leaving.current) return;
    const distance=g.dy/frame.s;
    const direction=dragDirection.current ?? (distance < 0 ? 'up' : 'down');
    dragDirection.current=null;
    if (direction === 'up') {
      if (qaPull) qaPull.release(-distance, -g.vy/frame.s);
      else if (distance < -REVIEW_PAGE_SWIPE.distance) { leaving.current=true; openQA(); }
    } else if (drag.water ? drag.closes(distance, g.vy) : distance > REVIEW_PAGE_SWIPE.distance) {
      leaving.current=true;
      navigationSoundNow('close');
      leaveBack();
    } else resetSwipe();
  };
  // Build 102 (John): a swipe that starts inside a scrolling box still changes page once that box is at its edge (top
  // for a swipe down, bottom for a swipe up), and the same drag that scrolls a box to its end carries on into the page
  // change. Android's scroll view keeps such a touch natively, so the page follows the box's own touch events.
  type Box = 'summary' | 'grid';
  const edgeStart = ({ nativeEvent: n }: GestureResponderEvent, box: Box) => {
    if (n.touches.length > 1 || !active || leaving.current) { edge.current = null; return; }
    const [o, h, full] = box === 'summary' ? [summaryOffset.current, summaryHeight, summaryContentHeight] : [grid.current.offset, gridHeight, gridContentHeight];
    edge.current = { box, x: n.pageX, y: n.pageY, top: o <= 1, bottom: o + h >= full - 1, lastY: n.pageY, lastT: n.timestamp, vy: 0, driving: false };
  };
  const edgeMove = ({ nativeEvent: n }: GestureResponderEvent) => {
    const d = edge.current;
    if (!d || leaving.current || panDriving.current) return;
    const dx = n.pageX - d.x, dy = n.pageY - d.y, now = n.timestamp;
    if (now > d.lastT) { d.vy = (n.pageY - d.lastY) / (now - d.lastT); d.lastY = n.pageY; d.lastT = now; }
    if (!d.driving) {
      const [o, h, full] = d.box === 'summary' ? [summaryOffset.current, summaryHeight, summaryContentHeight] : [grid.current.offset, gridHeight, gridContentHeight];
      const atEnd = dy < 0 ? o + h >= full - 1 : dy > 0 ? o <= 1 : false;
      if (!atEnd) { d.x = n.pageX; d.y = n.pageY; return; }
      if (Math.abs(dy) <= 12 || Math.abs(dy) <= Math.abs(dx) || qaPull?.busy()) return;
      d.driving = true; dragDirection.current = null;
    }
    pageMove({ dx, dy });
  };
  const edgeEnd = ({ nativeEvent: n }: GestureResponderEvent) => {
    const d = edge.current;
    edge.current = null;
    if (d?.driving) pageRelease({ dy: n.pageY - d.y, vy: d.vy });
  };
  const shouldNavigate = (e: GestureResponderEvent, g: PanResponderGestureState) => {
    if (!active || leaving.current || edge.current?.driving || qaPull?.busy() || peekTouch.current || Math.abs(g.dy) <= 12 || Math.abs(g.dy) <= Math.abs(g.dx)) return false;
    const x = (e.nativeEvent.pageX - g.dx - frame.left) / frame.s;
    const y = (e.nativeEvent.pageY - g.dy - frame.top) / frame.s - CONTENT_TOP;
    if (x < CONTENT_INSET || x >= FRAME_W - CONTENT_INSET) return true;
    const atEdge = (offset: number, height: number, fullHeight: number) =>
      g.dy > 0 ? offset <= 1 : offset + height >= fullHeight - 1;
    if (scrollSummary && y >= 0 && y < summaryHeight) return atEdge(summaryOffset.current, summaryHeight, summaryContentHeight);
    const { top, offset } = grid.current;
    if (scrollGrid && top !== null && y >= top && y < top + gridHeight) return atEdge(offset, gridHeight, gridContentHeight);
    return true;
  };
  return <><Enter kind={active?nav.nav:null} duration={PAGE_OPEN_MS} scaleIn={!sharedTitleEntry}><PanView fromTouchStart style={[StyleSheet.absoluteFill,swipeFade]}
    onTouchStart={event => { if (event.nativeEvent.touches.length > 1) closePeek(); }}
    onTouchMove={movePeek} onTouchEnd={releasePeek} onTouchCancel={closePeek}
    onMoveShouldCapture={shouldNavigate}
    onMoveShould={shouldNavigate}
    onGrant={()=>{dragDirection.current=null;edge.current=null;panDriving.current=true;}}
    onMove={(_e,g)=>pageMove(g)}
    onRelease={(_e,g)=>{panDriving.current=false;pageRelease(g);}}
    onTerminate={event=>{panDriving.current=false;dragDirection.current=null;qaPull?.cancel(!!event?.nativeEvent?.touches?.length);if(!leaving.current)resetSwipe();}}>
    <PageSurface hue={model.deck.hue}/>
    <View style={styles.content}>
    <ScrollView testID="overall-review-summary" style={styles.summary} scrollEnabled={scrollSummary} onTouchStart={e => { if (scrollSummary) edgeStart(e, 'summary'); }} onTouchMove={e => edgeMove(e)} onTouchEnd={e => edgeEnd(e)} onTouchCancel={e => edgeEnd(e)}
      onLayout={event => setSummaryHeight(event.nativeEvent.layout.height)}
      onContentSizeChange={(_width, height) => setSummaryContentHeight(height)}
      onScroll={event => { summaryOffset.current = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={16}
      showsVerticalScrollIndicator={scrollSummary} bounces={false} nestedScrollEnabled>
    <View style={styles.header}>
      <Txt testID="overall-review-title" verbatim maxFontSizeMultiplier={sharedTitleEntry ? 1.1 : 0}
        style={[styles.title, {color:c.text}]}>{model.deck.title}</Txt>
      {!!date && <Txt verbatim testID="overall-review-recording-date" style={[styles.recordedDate,{color:c.secondary}]}>{recordedLabel}</Txt>}
    </View>
    <View style={styles.big}><Txt testID="overall-review-score" accessibilityLabel={score.score === null ? undefined : status} numberOfLines={1} adjustsFontSizeToFit style={[styles.bigNumber,{color:score.score===null?c.secondary:scoreLevelColor(score.level,c)}]}>
      {score.score === null ? status : <>{score.score}<Txt style={styles.scoreUnit}>%</Txt></>}
    </Txt>
      {v3?.failures&&!scoringSelection?<Pressable accessibilityRole="button" accessibilityLabel={ui("Retry failed AI feedback")} disabled={v3.busy} onPress={()=>void v3.retry()} style={styles.retry}>
        {v3.budgetRetry&&!v3.busy&&<Txt maxFontSizeMultiplier={0} style={[styles.grade,{color:c.secondary}]}>{scoreStatus}</Txt>}
        <Txt maxFontSizeMultiplier={0} style={[styles.grade,{color:c.accent}]}>{v3.busy?'Retrying…':v3.budgetRetry?'Try again':'Some feedback failed · Tap to retry'}</Txt></Pressable>
      :v3&&!scoringSelection&&(v3.outdated||v3.missing)?<Pressable accessibilityRole="button" accessibilityLabel={ui(v3.outdated?'Update AI feedback for the latest changes':'Get AI feedback for this recording')} disabled={v3.busy||v3.blocked} onPress={()=>void v3.update()} style={styles.retry}>
        <Txt maxFontSizeMultiplier={0} style={[styles.grade,{color:c.accent}]}>{v3.busy?'Requesting…':v3.outdated?'From before your latest changes · Tap to update':'No AI feedback yet · Tap to request'}</Txt></Pressable>
      :<Txt maxFontSizeMultiplier={0} style={[styles.grade,{color:c.secondary}]}>{stale?'Updating saved score…':score.score===null?scoreStatus:scoreLevelLabel(score.level)}</Txt>}</View>
    </ScrollView>
    <View style={styles.stats}>
      <Stat value={hasSlideScores?String(critical):'—'} label="critical"
        indicator={hasSlideScores ? (critical ? 'warning' : 'check') : undefined} />
      <Stat value={`${fmt(total)} / ${fmt(target)}`} label="recorded / planned" wide />
      <Stat value={wpm==null?'—':String(wpm)} label="words per minute" />
    </View>
    <View style={styles.slideHeader}><Txt style={[styles.section,{color:c.text}]}>Slides</Txt><Txt style={[styles.help,{color:c.secondary}]}>Tap to review · Hold to peek</Txt></View>
      <ScrollView testID="overall-review-slides" style={styles.tiles} contentContainerStyle={styles.tileContent} scrollEnabled={scrollGrid && !peek} onTouchStart={e => { if (scrollGrid && !peek) edgeStart(e, 'grid'); }} onTouchMove={e => edgeMove(e)} onTouchEnd={e => edgeEnd(e)} onTouchCancel={e => edgeEnd(e)}
        onLayout={event => { grid.current.top = event.nativeEvent.layout.y; setGridHeight(event.nativeEvent.layout.height); }}
        onScroll={event => { grid.current.offset = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={16}
        showsVerticalScrollIndicator={scrollGrid} bounces={false} nestedScrollEnabled>
      {/* OpenAI Codex, 2026-11-21: keep slide number above its score and fit seven tiles per row. */}
      {Array.from({length:rowCount},(_,row)=><View key={row} style={styles.tileRow}>{tiles.slice(row*7,row*7+7).map((_,i)=>{
        const slideIndex=row*7+i;
        const score=scores.items[slideIndex],isRecorded=(model.times[slideIndex]??0)>0;
        const color=isRecorded&&score?.score!=null?scoreLevelColor(score.level,c):isRecorded?c.surface:c.track;
        const tileProps = {
          accessibilityRole: 'button' as const,
          accessibilityLabel: ui(`Slide ${slideIndex+1}, ${score?.score==null?'not graded':`${score.score} percent`}`),
          onPress: () => openSlide(slideIndex),
          delayLongPress: 380,
          onLongPress: isRecorded ? ({ nativeEvent }: GestureResponderEvent) => {
            if (!active || leaving.current || peekTouch.current || nativeEvent.touches.length > 1) return;
            peekTouch.current = { slide: slideIndex, id: nativeEvent.identifier, startY: nativeEvent.pageY };
            setPeek({ slide: slideIndex, x: (nativeEvent.pageX - frame.left) / frame.s,
              y: (nativeEvent.pageY - frame.top) / frame.s, armed: false });
            playSound('peekOpen');
            haptic('long-press');
          } : undefined,
          style: [styles.tile,{backgroundColor:color,borderColor:isRecorded&&score?.score==null?c.hair:'transparent',borderWidth:isRecorded&&score?.score==null?1:0}],
          children: <>
            <Txt style={[styles.tileNumber,{color:score?.score!=null?c.gradeOnFill:c.secondary}]}>{slideIndex+1}</Txt>
            {score?.score!=null&&<Txt style={[styles.tileScore,{color:c.gradeOnFill}]}>{score.score}</Txt>}
          </>,
        };
        const tile = row === 0 && !fromRehearsal
          ? <ReviewTile {...tileProps} animate={active && !!nav.nav} index={i} />
          : <Pressable {...tileProps} />;
        return <View key={slideIndex} collapsable={false} ref={node => {
          if (node) tileRefs.current.set(slideIndex, node); else tileRefs.current.delete(slideIndex);
        }}>{tile}</View>;
      })}</View>)}
    </ScrollView>
    <ReviewDoor title="Feedback" icon="feedback" onPress={openFeedback}
      subtitle={v3 ? `${v3.aggregate.improvements} way${v3.aggregate.improvements===1?'':'s'} to raise your score`
        : `${feedback.aggregate.findings} verified point${feedback.aggregate.findings===1?'':'s'}`} />
    <ReviewDoor title="Listen back" icon="listen" onPress={openListen}
      subtitle={model.lines.length ? `${fmt(total)} with transcript` : fmt(total)} />
    </View>
    {peek && <PeekCard peek={peek} canvasHeight={frame.compact ? 760 : FRAME_H} spoken={model.times[peek.slide] ?? 0} planned={model.deck.targets?.[peek.slide] ?? 0}
      score={tiles[peek.slide]?.score ?? null}
      color={tiles[peek.slide]?.score != null ? scoreLevelColor(tiles[peek.slide].level, c) : c.surface} />}
  </PanView></Enter>
  {/* OpenAI Codex, 2026-11-20: review content fades without moving its gesture cues. */}
  {footer.visible&&<Animated.View pointerEvents={active ? 'box-none' : 'none'} style={[StyleSheet.absoluteFill,footer.style]}>
    <HintRow hints={[{icon:'h-up',text:'Q&A',nudge:'up',onPress:openQA},{icon:'h-dn',text:nav.from==='rehearse'?'Slide preview':'Home',nudge:'down'}]}/>
  </Animated.View>}
  </>;
}
const AnimatedTile = Animated.createAnimatedComponent(Pressable);

function ReviewTile({ animate, index, style, ...props }: ComponentProps<typeof Pressable> & {
  animate: boolean; index: number;
}) {
  const entrance = useTileEntrance(animate, index);
  return <AnimatedTile {...props} style={[style, entrance]} />;
}

function PeekCard({ peek, canvasHeight, spoken, planned, score, color }: {
  peek: SlidePeek; canvasHeight: number; spoken: number; planned: number; score: number | null; color: string;
}) {
  const { c } = useTheme();
  const anchor: StyleProp<ViewStyle> = {
    left: Math.max(12, Math.min(FRAME_W - PEEK_WIDTH - 12, peek.x - PEEK_WIDTH / 2)),
    ...(peek.y >= 246 ? { bottom: canvasHeight - peek.y + 34 } : { top: peek.y + 34 }),
  };
  return <View pointerEvents="none" accessibilityLiveRegion="polite" style={[styles.peek, anchor, { backgroundColor: c.bg, borderColor: c.hair }]}>
    <View style={[styles.peekFace, { backgroundColor: color }]}>
      <Txt style={[styles.peekScore, { color: score === null ? c.secondary : c.gradeOnFill }]}>{score ?? '—'}</Txt>
    </View>
    <Txt style={[styles.doorTitle, { color: c.text }]}>{`Slide ${peek.slide + 1}`}</Txt>
    <Txt style={[styles.doorSub, { color: c.secondary }]}>{planned > 0 ? `${fmt(spoken)} / ${fmt(planned)}` : fmt(spoken)}</Txt>
    {planned > 0 && <Txt style={[styles.doorSub, { color: c.secondary }]}>recorded / planned</Txt>}
    <Txt style={[styles.peekHint, { color: c.accent }]}>{peek.armed ? 'Release to open' : 'Slide up to open'}</Txt>
  </View>;
}

function ReviewDoor({ title, subtitle, icon, onPress }: {
  title: string; subtitle: string; icon: 'feedback' | 'listen'; onPress: () => void;
}) {
  const { c } = useTheme();
  return <Pressable accessibilityRole="button" onPress={onPress} style={[styles.door, { borderColor: c.hair, backgroundColor: c.surface06 }]}>
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[styles.doorIcon, { backgroundColor: c.accentSoft }]}>
      {icon === 'feedback' ? <UIIcon name="i-flag" size={19} color={c.accent} /> : <Glyph name="p-play" size={17} color={c.accent} />}
    </View>
    <View style={styles.doorText}>
      <Txt style={[styles.doorTitle, { color: c.text }]}>{title}</Txt>
      <Txt style={[styles.doorSub, { color: c.secondary }]}>{subtitle}</Txt>
    </View>
    <UIIcon name="i-arrow" size={16} color={c.secondary} />
  </Pressable>;
}

function Stat({value,label,wide=false,indicator}:{value:string;label:string;wide?:boolean;indicator?:'warning'|'check'}){
  const{c}=useTheme();
  return <View style={[styles.stat,wide&&styles.wideStat]}>
    <View style={styles.statNumber}>
      {indicator && <UIIcon name={indicator==='warning'?'i-warn':'i-check'} size={16} color={indicator==='warning'?c.bad:c.good} />}
      {/* John (2026-12-12): a long value (e.g. 12:34 / 10:00) shrinks to fit one line instead of wrapping below. */}
      <Txt numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.statValue,{color:c.text}]}>{value}</Txt>
    </View>
    <Txt style={[styles.statLabel,{color:c.secondary}]}>{label}</Txt>
  </View>;
}
const styles=StyleSheet.create({
  // OpenAI Codex, 2026-11-24: let translations and larger text use space above the scrollable slide grid.
  content: { position:'absolute',top:CONTENT_TOP,bottom:68,left:CONTENT_INSET,right:CONTENT_INSET },
  summary: { flexGrow:0,maxHeight:SUMMARY_MAX_HEIGHT },
  header: { marginHorizontal:PRESENTATION_TITLE.inset-CONTENT_INSET,alignItems:'center' },
  title: { ...PRESENTATION_TITLE.text,textAlign:'center' },
  recordedDate: { marginTop:4,fontFamily:F.medium,fontSize:13,lineHeight:17,textAlign:'center' },
  big: { marginTop:14,alignItems:'center' },
  retry: { minHeight:44,justifyContent:'center' },
  bigNumber: { fontFamily:F.display,fontSize:64,lineHeight:70,letterSpacing:-2,fontVariant:['tabular-nums'] },
  scoreUnit: { fontSize:28,letterSpacing:0 },
  grade: { fontFamily:F.semibold,fontSize:14,textAlign:'center' },
  stats: { marginTop:18,flexDirection:'row',gap:8 },
  stat: { flex:1,minWidth:0,alignItems:'center',gap:5 },
  wideStat: { flex:1.45 },
  statNumber: { flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4,maxWidth:'100%' },
  statValue: { flexShrink:1,fontFamily:F.display,fontSize:24,lineHeight:29,fontVariant:['tabular-nums'],textAlign:'center' },
  statLabel: { fontFamily:F.medium,fontSize:13.5,textAlign:'center' },
  slideHeader: { marginTop:34,flexDirection:'row',justifyContent:'space-between',alignItems:'center' },
  section: { fontFamily:F.bold,fontSize:15 },
  help: { fontFamily:F.medium,fontSize:13.5 },
  tiles: { marginTop:10,flex:1,minHeight:TILE_ROW_HEIGHT,maxHeight:TILE_GRID_HEIGHT },
  tileContent: { gap:TILE_ROW_GAP },
  tileRow: { height:TILE_ROW_HEIGHT,flexDirection:'row',gap:6 },
  tile:{position:'relative',width:43,height:TILE_ROW_HEIGHT,borderRadius:16,alignItems:'center',justifyContent:'center'},
  tileNumber:{fontFamily:F.bold,fontSize:14,lineHeight:17},
  tileScore:{fontFamily:F.semibold,fontSize:11.5,lineHeight:14},

  door: { marginTop:10,minHeight:62,borderWidth:1,borderRadius:24,paddingHorizontal:14,paddingVertical:8,flexDirection:'row',alignItems:'center',gap:12 },
  doorText: { flex:1,minWidth:0,gap:4 },
  doorTitle: { fontFamily:F.semibold,fontSize:15 },
  doorSub: { fontFamily:F.medium,fontSize:13.5 },
  doorIcon: { width:38,height:38,borderRadius:14,alignItems:'center',justifyContent:'center' },
  peek: { position:'absolute',width:PEEK_WIDTH,padding:12,gap:4,borderWidth:1,borderRadius:20,zIndex:30,
    boxShadow:'0px 12px 28px rgba(0,0,0,0.32)' },
  peekFace: { height:48,borderRadius:10,alignItems:'center',justifyContent:'center',marginBottom:4 },
  peekScore: { fontFamily:F.bold,fontSize:22 },
  peekHint: { fontFamily:F.semibold,fontSize:13.5,marginTop:4 },
});
