import { useUiText } from '../design/language';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type GestureResponderEvent, type PanResponderGestureState } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Enter, Txt, useFrame } from '../design/frame';
import { UIIcon } from '../design/icons';
import { EASE_SCREEN, F, FRAME_W } from '../design/tokens';
import { BACK_FADE_Y, REVIEW_PAGE_SWIPE } from '../domain/gestures';
import { useTheme } from '../design/theme';
import { HintRow, PageSurface } from '../design/ui';
import { POP_EASE, Reveal, RollingNumber } from '../design/motion';
// Claude (Anthropic), 2026-12-04: score reveal, slide peek and their sounds (Upgrade Lab); presentation only.
import { haptic, playSound } from '../design/feedback';
// Claude (Anthropic), 2026-12-04: a back drag shrinks the page into where it came from instead of fading it.
import { useBackDrag } from '../design/pageClosing';
import type { IconKey } from '../domain/analysis';
import { fmt, relativeDay } from '../domain/format';
import { useDeckModel } from '../features/presentations/useDeckModel';
import { useRunFeedbackStatus } from '../features/feedback/useRunFeedbackStatus';
// Claude Code, prompted by Seoyeon (2026-11-15): feedback v3 in Full Review; see docs/ai-feedback-reimplementation.md.
import { useRunScores } from '../features/feedback/useRunFeedbackV3';
import { scoreLevelColor } from '../features/feedback/presentationScoreDisplay';
import { runAttemptIds, runLabel } from '../domain/run';
import { useBack, useNow, useShell } from './shared';
import { useQaPull, useWaterBack } from './waterGestures';
import { keepIfSame } from './keepIfSame';
import { usePageFooter } from './pageFooter';
import { PanView } from '../design/PanView';
import { SmoothPressable } from '../design/squircle';
import { setSlideTileOrigin } from '../design/slideTileOrigins';
import { Stagger } from '../design/WaterLayer';

const TILE_ROW_HEIGHT = 46;
const TILE_ROW_GAP = 8;
const TILE_GRID_HEIGHT = TILE_ROW_HEIGHT * 4 + TILE_ROW_GAP * 3;
const CONTENT_TOP = 46;
const CONTENT_INSET = 24;
/** What Overall review shows from its scores. */
const scoresShown = (r: ReturnType<typeof useRunScores>) => [r.kind, r.scores, r.v3 && {
  failures: r.v3.failures, busy: r.v3.busy, budgetRetry: r.v3.budgetRetry, outdated: r.v3.outdated, missing: r.v3.missing,
  blocked: r.v3.blocked, aggregate: r.v3.aggregate }];
const SUMMARY_MAX_HEIGHT = 270;

export function OverviewScreen({active=true}:{active?:boolean}) {
  const ui = useUiText(), frame = useFrame();
  const {c}=useTheme(),{go,nav}=useShell();
  const [entryLocked,setEntryLocked]=useState(()=>active&&!!nav.nav);
  const dataActive=active&&!entryLocked;
  const model=useDeckModel(nav.deckId,dataActive),liveNow=useNow();
  useEffect(()=>{
    if(!entryLocked)return;
    const timer=setTimeout(()=>setEntryLocked(false),1100);
    return ()=>clearTimeout(timer);
  },[entryLocked]);
  // The score underlay keeps its clock label while covered; it becomes live again on reveal.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now=useMemo(()=>liveNow,[dataActive,dataActive?liveNow:nav.visit]);
  // OpenAI Codex, 2026-11-19: fade Full Review over the page that opened it.
  const fadeY=useSharedValue(0);
  const footer=usePageFooter(active,fadeY,nav.from==='rehearse'?'rehearse':'home');
  const leaving=useRef(false);
  // Keep all review content ready and still beneath the opening ripple.
  const reveal=false;
  // Hold a slide tile to peek at its score and time; slide up to open it, let go to close.
  const [peek,setPeek]=useState<{i:number;x:number;y:number;armed:boolean}|null>(null);
  const peekStart=useRef<number|null>(null);
  const peekArmed=useRef(false);
  const [gridHeight, setGridHeight] = useState(TILE_GRID_HEIGHT);
  const [summaryHeight, setSummaryHeight] = useState(SUMMARY_MAX_HEIGHT);
  const [summaryContentHeight, setSummaryContentHeight] = useState(0);
  const summaryOffset = useRef(0);
  const grid = useRef<{ top: number | null; offset: number }>({ top: null, offset: 0 });
  const tileScroll = useRef<ScrollView>(null);
  const tileRefs = useRef(new Map<number, View>());
  const scrollSummary = summaryContentHeight > summaryHeight + 1;
  const updateBackDrag=useBackDrag(fadeY,active,nav.visit);
  // Claude (Anthropic), 2026-12-05: the Motion Lab's release rule and its finger-driven pull of Audience Q&A.
  const waterBack=useWaterBack();
  const qaPull=useQaPull('Audience Q&A',()=>({deckId:nav.deckId,sel:nav.sel,from:'full'}));
  const gesture=useRef<'pull'|'back'|null>(null);
  useEffect(()=>{if(!active){leaving.current=false;if(fadeY.get()>0)fadeY.set(0);}},[active,fadeY]);
  useEffect(() => {
    if (active || nav.sel == null) return;
    const row = Math.floor(nav.sel / 7);
    tileScroll.current?.scrollTo({ y: row * (TILE_ROW_HEIGHT + TILE_ROW_GAP), animated: false });
  }, [active, nav.sel]);
  const liveRunScores=useRunScores(model,dataActive);
  const [scoreSnapshot,setScoreSnapshot]=useState(liveRunScores);
  // The copy is replaced only when what the page shows changed (see keepIfSame.ts).
  useEffect(()=>{if(dataActive)setScoreSnapshot(previous=>keepIfSame(previous,liveRunScores,scoresShown))},[dataActive,liveRunScores]); // eslint-disable-line react-hooks/set-state-in-effect
  const runScores=dataActive?liveRunScores:scoreSnapshot;
  const liveFeedback=useRunFeedbackStatus(model,dataActive&&!liveRunScores.v3);
  const [feedbackSnapshot,setFeedbackSnapshot]=useState(liveFeedback);
  useEffect(()=>{if(dataActive)setFeedbackSnapshot(previous=>keepIfSame(previous,liveFeedback))},[dataActive,liveFeedback]); // eslint-disable-line react-hooks/set-state-in-effect
  const feedback=dataActive?liveFeedback:feedbackSnapshot;
  const v3=runScores.v3,scores=runScores.scores;
  const run=model?.state.run;
  const toBack=()=>nav.from==='rehearse'
    ? go('rehearse',{deckId:nav.deckId,slide:nav.sel,sel:nav.sel})
    : go('home');
  useBack(active,()=>{if(!leaving.current)toBack();return true;});
  if(!model||!run)return null;
  const total=model.total,target=model.targetSum;
  const score=scores.overall;
  const wpm=model.stats?.wpm;
  const stale=!!score.state?.stale||/outdated|updating/i.test(score.status);
  const scoreStatus=score.status==='Combined recordings'?'Overall score unavailable':score.status;
  const scoringSelection = runAttemptIds(run).length > 1 &&
    ['Scoring selected takes…', 'Transcript pending', 'Transcript changes pending', 'Settings sync pending', 'Overall score sync pending'].includes(scoreStatus);
  // Long statuses ("Record the whole presentation…") go on the line below, not in the 58 px number slot.
  const status=score.score===null?(stale?'Updating…':scoreStatus.length>14?'—':scoreStatus):`${score.score}%`;
  const critical=scores.items.filter(item=>item.level==='beginning'||item.level==='emerging').length;
  const hasSlideScores=scores.items.some(item=>item.score!==null);
  const tiles=Array.from({length:model.n},(_,i)=>scores.items[i]);
  const rowCount = Math.ceil(tiles.length / 7);
  const gridContentHeight = rowCount * TILE_ROW_HEIGHT + Math.max(0, rowCount - 1) * TILE_ROW_GAP;
  const scrollGrid = gridContentHeight > gridHeight + 1;
  const openFeedback=()=>go('feedback',{deckId:model.deck.id,sel:nav.sel,from:'full'});
  // OpenAI Codex, 2026-11-19: Listen Back returns to this screen, regardless of how Full Review was opened.
  const openListen=()=>go('listen',{deckId:model.deck.id,sel:nav.sel,from:'full'});
  const measureTiles=()=>{
    for (const [index, node] of tileRefs.current) node.measureInWindow((left, top, width, height) => {
      if (width > 0 && height > 0 && model) setSlideTileOrigin(model.deck.id, index, { x: (left + width / 2 - frame.left) / frame.s,
        y: (top + height / 2 - frame.top) / frame.s, radius: Math.min(width, height) / (2 * frame.s), dir: 'center', v: 0, ripple: true });
    });
  };
  const resetSwipe=()=>{fadeY.set(withTiming(0,{duration:REVIEW_PAGE_SWIPE.resetMs,easing:EASE_SCREEN}));updateBackDrag(0);};
  const enterDuration = nav.from === 'rehearse' ? 150 : REVIEW_PAGE_SWIPE.enterMs;
  const shouldNavigate = (e: GestureResponderEvent, g: PanResponderGestureState) => {
    if (!active || leaving.current || peekStart.current !== null || Math.abs(g.dy) <= 12 || Math.abs(g.dy) <= Math.abs(g.dx)) return false;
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
  return <><Enter kind={active?nav.nav:null} duration={enterDuration}><PanView fromTouchStart style={StyleSheet.absoluteFill}
    onMoveShouldCapture={shouldNavigate}
    onMoveShould={shouldNavigate}
    onGrant={()=>{gesture.current=null;qaPull.reset();}}
    onMove={(_e,g)=>{
      const distance=g.dy/frame.s;
      // The first movement decides: up raises Audience Q&A under the finger, down pulls this page back.
      if(gesture.current===null)gesture.current=distance<0?'pull':'back';
      if(gesture.current==='pull'){qaPull.move(distance);return;}
      fadeY.set(Math.min(BACK_FADE_Y,Math.max(0,distance)));
      updateBackDrag(Math.max(0,distance));
    }}
    onRelease={(_e,g)=>{
      const distance=g.dy/frame.s;
      const mode=gesture.current;gesture.current=null;
      if(mode==='pull'){if(qaPull.release(distance,g.vy))leaving.current=true;return;}
      if (waterBack(distance,g.vy)) {
        if(leaving.current)return;
        leaving.current=true;
        updateBackDrag(Math.max(0,distance));
        toBack();
      } else if(!leaving.current) resetSwipe();
    }}
    onTerminate={()=>{const mode=gesture.current;gesture.current=null;if(mode==='pull'&&qaPull.cancel())leaving.current=true;if(!leaving.current)resetSwipe();}}>
    <PageSurface hue={model.deck.hue}/>
    <Animated.View style={styles.content}>
    <ScrollView testID="overall-review-summary" style={styles.summary} scrollEnabled={scrollSummary}
      onLayout={event => setSummaryHeight(event.nativeEvent.layout.height)}
      onContentSizeChange={(_width, height) => setSummaryContentHeight(height)}
      onScroll={event => { summaryOffset.current = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={16}
      showsVerticalScrollIndicator={scrollSummary} bounces={false} nestedScrollEnabled>
    <Stagger index={0}><View style={styles.header}><Txt verbatim maxFontSizeMultiplier={0} style={[styles.title,{color:c.text}]}>{model.deck.title}</Txt><Txt maxFontSizeMultiplier={0} style={[styles.sub,{color:c.secondary}]}>{`Overall feedback · ${runLabel(run,now,relativeDay)}`}</Txt></View></Stagger>
    {/* Claude (Anthropic), 2026-12-03: S10 — a 64 pt score with a small "%" whose digits roll in. */}
    <Stagger index={1}><View style={styles.big}>{score.score!==null&&!stale
      ?<View accessible accessibilityLabel={`${score.score}%`} style={styles.scoreRow}><RollingNumber value={score.score} animate={false} style={[styles.bigNumber,{color:scoreLevelColor(score.level,c)}]}/><Txt style={[styles.unit,{color:scoreLevelColor(score.level,c)}]}>%</Txt></View>
      :<Txt numberOfLines={1} adjustsFontSizeToFit style={[styles.bigNumber,{color:score.score===null?c.secondary:scoreLevelColor(score.level,c)}]}>{status}</Txt>}
      {v3?.failures&&!scoringSelection?<Pressable accessibilityRole="button" accessibilityLabel={ui("Retry failed AI feedback")} disabled={v3.busy} onPress={()=>void v3.retry()} style={styles.retry}>
        {v3.budgetRetry&&!v3.busy&&<Txt maxFontSizeMultiplier={0} style={[styles.grade,{color:c.secondary}]}>{scoreStatus}</Txt>}
        <Txt maxFontSizeMultiplier={0} style={[styles.grade,{color:c.accent}]}>{v3.busy?'Retrying…':v3.budgetRetry?'Try again':'Some feedback failed · Tap to retry'}</Txt></Pressable>
      :v3&&!scoringSelection&&(v3.outdated||v3.missing)?<Pressable accessibilityRole="button" accessibilityLabel={ui(v3.outdated?'Update AI feedback for the latest changes':'Get AI feedback for this recording')} disabled={v3.busy||v3.blocked} onPress={()=>void v3.update()} style={styles.retry}>
        <Txt maxFontSizeMultiplier={0} style={[styles.grade,{color:c.accent}]}>{v3.busy?'Requesting…':v3.outdated?'From before your latest changes · Tap to update':'No AI feedback yet · Tap to request'}</Txt></Pressable>
      :<Txt maxFontSizeMultiplier={0} style={[styles.grade,{color:c.secondary}]}>{stale?'Updating saved score…':score.score===null?scoreStatus:''}</Txt>}</View></Stagger>
    </ScrollView>
    {/* Claude (Anthropic), 2026-12-03: S10 stats — one short line each, ruled like Home. */}
    <Stagger index={2} style={styles.stats}>
      <Stat icon={hasSlideScores?critical?'i-warn':'i-check':undefined} iconColor={critical?c.bad:c.good} value={hasSlideScores?String(critical):'—'} roll={hasSlideScores?critical:undefined} label="critical" />
      <Stat value={fmt(total)} color={target&&total>target?c.warn:undefined} label={target?`of ${fmt(target)}`:'duration'} ruled />
      <Stat value={wpm==null?'—':String(wpm)} roll={wpm??undefined} label="wpm" />
    </Stagger>
    <Stagger index={3}><View style={styles.slideHeader}><Txt style={[styles.section,{color:c.text}]}>Slides</Txt><Txt style={[styles.help,{color:c.secondary}]}>Tap one to review</Txt></View></Stagger>
      <ScrollView ref={tileScroll} testID="overall-review-slides" style={styles.tiles} contentContainerStyle={styles.tileContent} scrollEnabled={scrollGrid&&!peek}
        onLayout={event => { grid.current.top = event.nativeEvent.layout.y; setGridHeight(event.nativeEvent.layout.height); }}
        onScroll={event => { grid.current.offset = event.nativeEvent.contentOffset.y; measureTiles(); }} scrollEventThrottle={16}
        showsVerticalScrollIndicator={scrollGrid} bounces={false} nestedScrollEnabled>
      {/* OpenAI Codex, 2026-11-21: keep slide number above its score and fit seven tiles per row. */}
      {Array.from({length:rowCount},(_,row)=><Stagger key={row} index={4} style={styles.tileRow}>{tiles.slice(row*7,row*7+7).map((_,i)=>{
        const slideIndex=row*7+i;
        const score=scores.items[slideIndex],isRecorded=(model.times[slideIndex]??0)>0;
        const color=isRecorded&&score?.score!=null?scoreLevelColor(score.level,c):isRecorded?c.surface:c.track;
        // Claude (Anthropic), 2026-12-05: measure the tiles while this page rests, so a slide review closes into the
        // tile of the slide it shows (tiles measured during this page's own opening are scaled with it).
        const openSlide=()=>{measureTiles();go('review',{deckId:model.deck.id,sel:slideIndex,from:'full',transitionColor:score?.score!=null?scoreLevelColor(score.level,c):c.surface});};
        return <Reveal key={slideIndex} index={slideIndex} play={reveal}><View ref={node=>{
          if (!node) { tileRefs.current.delete(slideIndex); return; }
          tileRefs.current.set(slideIndex,node);
          node.measureInWindow((left,top,width,height)=>{
            if(width>0&&height>0)setSlideTileOrigin(model.deck.id,slideIndex,{x:(left+width/2-frame.left)/frame.s,
              y:(top+height/2-frame.top)/frame.s,radius:Math.min(width,height)/(2*frame.s),dir:'center',v:0,ripple:true});
          });
        }} onTouchMove={event=>{
          if(peekStart.current===null)return;
          const touch=event.nativeEvent.changedTouches?.[0]??event.nativeEvent;
          const armed=(touch.pageY-peekStart.current)/frame.s<-40;
          if(armed===peekArmed.current)return;
          peekArmed.current=armed;
          playSound(armed?'tick':'tickDown');haptic('segment-tick');
          setPeek(current=>current&&{...current,armed});
        }}><SmoothPressable accessibilityRole="button" accessibilityLabel={ui(`Slide ${slideIndex+1}, ${score?.score==null?'not graded':`${score.score} percent`}`)} onPress={openSlide}
          delayLongPress={380} pressRetentionOffset={PEEK_RETENTION}
          onLongPress={event=>{
            if(!active||!isRecorded)return;
            peekStart.current=event.nativeEvent.pageY;peekArmed.current=false;
            setPeek({i:slideIndex,x:(event.nativeEvent.pageX-frame.left)/frame.s,y:(event.nativeEvent.pageY-frame.top)/frame.s,armed:false});
            playSound('peekOpen');haptic('long-press');
          }}
          onPressOut={()=>{
            if(peekStart.current===null)return;
            peekStart.current=null;
            const armed=peekArmed.current;
            peekArmed.current=false;
            setPeek(null);
            if(armed){haptic('gesture-end');openSlide();}
            else playSound('peekClose');
          }}
          style={[styles.tile,{backgroundColor:color,borderColor:isRecorded&&score?.score==null?c.hair:'transparent',borderWidth:isRecorded&&score?.score==null?1:0}]}>
          <Txt style={[styles.tileNumber,{color:score?.score!=null?c.gradeOnFill:c.secondary}]}>{slideIndex+1}</Txt>
          {score?.score!=null&&<Txt style={[styles.tileScore,{color:c.gradeOnFill}]}>{score.score}</Txt>}
          {score?.level==='beginning'&&<Txt style={[styles.tileWarning,{color:c.gradeOnFill}]}>!</Txt>}
        </SmoothPressable></View></Reveal>;
      })}</Stagger>)}
    </ScrollView>
    <Stagger index={5}><SmoothPressable accessibilityRole="button" onPress={openFeedback} style={[styles.door,{borderColor:c.hair,backgroundColor:c.surface06}]}>
      <DoorIcon name="i-flag" size={19} />
      <View style={styles.doorText}><Txt style={[styles.doorTitle,{color:c.text}]}>Feedback</Txt><Txt style={[styles.doorSub,{color:c.secondary}]}>{v3?`${v3.aggregate.improvements} way${v3.aggregate.improvements===1?'':'s'} to raise your score`:`${feedback.aggregate.findings} verified point${feedback.aggregate.findings===1?'':'s'}`}</Txt></View><UIIcon name="i-chev" size={18} color={c.secondary}/>
    </SmoothPressable></Stagger>
    <Stagger index={6}><SmoothPressable accessibilityRole="button" onPress={openListen} style={[styles.door,{borderColor:c.hair,backgroundColor:c.surface06}]}>
      <DoorIcon name="i-play" size={16} />
      <View style={styles.doorText}><Txt style={[styles.doorTitle,{color:c.text}]}>Listen back</Txt><Txt style={[styles.doorSub,{color:c.secondary}]}>{model.lines.length?`${fmt(total)} with transcript`:fmt(total)}</Txt></View><UIIcon name="i-chev" size={18} color={c.secondary}/>
    </SmoothPressable></Stagger>
    </Animated.View>
  </PanView></Enter>
  {peek&&<SlidePeek slide={peek.i} x={peek.x} y={peek.y} armed={peek.armed} score={scores.items[peek.i]?.score??null}
    color={scores.items[peek.i]?.score!=null?scoreLevelColor(scores.items[peek.i]!.level,c):c.surface}
    spoken={model.times[peek.i]??0} planned={model.deck.targets?.[peek.i]??0}/>}
  {/* OpenAI Codex, 2026-11-20: review content fades without moving its gesture cues. */}
  {footer.visible&&<Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,footer.style]}>
    <HintRow hints={[{icon:'h-up',text:'Audience Q&A',nudge:'up'},{icon:'h-dn',text:nav.from==='rehearse'?'Slide preview':'Home',nudge:'down'}]}/>
  </Animated.View>}
  </>;
}
const PEEK_RETENTION={top:160,bottom:60,left:60,right:60};
/** Claude (Anthropic), 2026-12-04: a card above a held tile with its score and its spoken and planned time. */
function SlidePeek({slide,x,y,armed,score,color,spoken,planned}:{slide:number;x:number;y:number;armed:boolean;score:number|null;color:string;spoken:number;planned:number}){
  const{c}=useTheme();
  const reduced=useReducedMotion();
  const shown=useSharedValue(reduced?1:0);
  useEffect(()=>{if(!reduced)shown.set(withTiming(1,{duration:300,easing:POP_EASE}));},[reduced,shown]);
  const below=y-196<70;
  const pop=useAnimatedStyle(()=>({opacity:Math.min(1,shown.value*1.6),transform:[{translateY:(1-shown.value)*(below?-12:12)},{scale:0.6+0.4*shown.value}]}));
  return <Animated.View pointerEvents="none" accessibilityLiveRegion="polite" style={[styles.peek,{left:Math.max(12,Math.min(FRAME_W-232,x-110)),top:below?y+40:y-196,
    transformOrigin:below?'center top':'center bottom',backgroundColor:c.dialog,borderColor:c.hair},pop]}>
    <View style={[styles.peekFace,{backgroundColor:color}]}>{score!==null&&<View style={[styles.peekBadge,{backgroundColor:c.bg}]}><Txt verbatim style={[styles.peekBadgeText,{color:c.text}]}>{String(score)}</Txt></View>}</View>
    <Txt style={[styles.peekTitle,{color:c.text}]}>{`Slide ${slide+1}`}</Txt>
    <Txt verbatim style={[styles.peekSub,{color:c.secondary}]}>{planned?`${fmt(spoken)} / ${fmt(planned)}`:fmt(spoken)}</Txt>
    {planned>0&&<Txt style={[styles.peekLabel,{color:c.secondary}]}>recorded / planned</Txt>}
    <Txt style={[styles.peekAct,{color:c.accent}]}>{armed?'Release to open':'Release to close · slide up to open'}</Txt>
  </Animated.View>;
}
function Stat({value,label,icon,iconColor,color,ruled=false,roll}:{value:string;label:string;icon?:IconKey;iconColor?:string;color?:string;ruled?:boolean;roll?:number}){
  const{c}=useTheme();
  return <View style={[styles.stat,ruled&&{borderLeftWidth:1,borderRightWidth:1,borderColor:c.hair}]}>
    <View style={styles.statValueRow}>{icon&&<UIIcon name={icon} size={22} color={iconColor}/>}{roll!==undefined
      ?<View accessible accessibilityLabel={value}><RollingNumber value={roll} animate={false} style={{...styles.statValue,color:color??c.text}}/></View>
      :<Txt style={[styles.statValue,{color:color??c.text}]}>{value}</Txt>}</View>
    <Txt style={[styles.statLabel,{color:c.secondary}]}>{label}</Txt></View>;
}
/** S10: a lilac 38 pt disc on the left of each door row. */
function DoorIcon({name,size}:{name:IconKey;size:number}){const{c}=useTheme();return <View style={[styles.doorIcon,{backgroundColor:c.accentSoft}]}><UIIcon name={name} size={size} color={c.accent}/></View>;}
const styles=StyleSheet.create({
  // OpenAI Codex, 2026-11-24: let translations and larger text use space above the scrollable slide grid.
  content: { position:'absolute',top:CONTENT_TOP,bottom:68,left:CONTENT_INSET,right:CONTENT_INSET },
  summary: { flexGrow:0,maxHeight:SUMMARY_MAX_HEIGHT },
  header: { marginHorizontal:16,alignItems:'center' },
  title: { fontFamily:F.display,fontSize:18,lineHeight:23,textAlign:'center' },
  sub: { fontFamily:F.medium,fontSize:14,lineHeight:18,textAlign:'center' },
  big: { marginTop:18,alignItems:'center' },
  retry: { minHeight:44,justifyContent:'center' },
  bigNumber: { fontFamily:F.display,fontSize:64,lineHeight:68,letterSpacing:-2,fontVariant:['tabular-nums'] },
  scoreRow: { flexDirection:'row',alignItems:'flex-end',justifyContent:'center' },
  unit: { marginLeft:2,marginBottom:9,fontFamily:F.display,fontSize:26,lineHeight:30 },
  grade: { minHeight:18,fontFamily:F.semibold,fontSize:14,textAlign:'center' },
  stats: { marginTop:18,flexDirection:'row' },
  stat: { flex:1,minWidth:0,alignItems:'center',gap:7 },
  statValueRow: { height:29,flexDirection:'row',alignItems:'center',gap:6 },
  statValue: { fontFamily:F.display,fontSize:24,lineHeight:29,fontVariant:['tabular-nums'],textAlign:'center' },
  statLabel: { fontFamily:F.medium,fontSize:14.5,lineHeight:18,textAlign:'center' },
  slideHeader: { marginTop:34,flexDirection:'row',justifyContent:'space-between',alignItems:'center' },
  section: { fontFamily:F.bold,fontSize:15 },
  help: { fontFamily:F.medium,fontSize:13.5 },
  tiles: { marginTop:10,flex:1,minHeight:TILE_ROW_HEIGHT,maxHeight:TILE_GRID_HEIGHT },
  tileContent: { gap:TILE_ROW_GAP },
  tileRow: { height:TILE_ROW_HEIGHT,flexDirection:'row',gap:6 },
  tile:{position:'relative',width:43,height:TILE_ROW_HEIGHT,borderRadius:13,alignItems:'center',justifyContent:'center'},
  tileNumber:{fontFamily:F.bold,fontSize:14,lineHeight:17},
  tileScore:{fontFamily:F.semibold,fontSize:11.5,lineHeight:14},
  tileWarning:{position:'absolute',top:2,right:3,fontFamily:F.bold,fontSize:12},
  door: { marginTop:10,minHeight:64,borderWidth:1,borderRadius:18,paddingHorizontal:16,paddingVertical:8,flexDirection:'row',alignItems:'center',gap:14 },
  doorIcon: { width:38,height:38,borderRadius:19,alignItems:'center',justifyContent:'center' },
  doorText: { flex:1,gap:2 },
  doorTitle: { fontFamily:F.bold,fontSize:16 },
  doorSub: { fontFamily:F.medium,fontSize:14 },
  peek: { position:'absolute',width:220,padding:12,borderWidth:1,borderRadius:18,borderCurve:'continuous',zIndex:30,boxShadow:'0px 18px 40px rgba(0,0,0,0.45)' },
  peekFace: { height:64,borderRadius:10,borderCurve:'continuous',alignItems:'flex-end',padding:6 },
  peekBadge: { minWidth:30,height:22,borderRadius:11,paddingHorizontal:7,alignItems:'center',justifyContent:'center' },
  peekBadgeText: { fontFamily:F.bold,fontSize:13 },
  peekTitle: { marginTop:10,fontFamily:F.bold,fontSize:15 },
  peekSub: { marginTop:2,fontFamily:F.semibold,fontSize:14,fontVariant:['tabular-nums'] },
  peekLabel: { fontFamily:F.medium,fontSize:12.5 },
  peekAct: { marginTop:6,fontFamily:F.semibold,fontSize:12.5 },
});
