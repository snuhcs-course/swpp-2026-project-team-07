import { useUiText } from '../design/language';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Enter, Txt, useFrame } from '../design/frame';
import { EASE_SCREEN, F, PRESENTATION_TITLE } from '../design/tokens';
import { BACK_FADE_Y, REVIEW_PAGE_SWIPE } from '../domain/gestures';
import { useTheme } from '../design/theme';
import { HintRow, PageSurface } from '../design/ui';
import { useDeckModel } from '../features/presentations/useDeckModel';
import { useRunFeedbackStatus } from '../features/feedback/useRunFeedbackStatus';
// Claude Code, prompted by Seoyeon (2026-11-15): waits on feedback v3 progress when the server offers it.
import { useRunScores } from '../features/feedback/useRunFeedbackV3';
import { scoreLevelColor } from '../features/feedback/presentationScoreDisplay';
import { demoAccess } from '../services/backendFetch';
import { onlineAllowed, subscribePrivacy } from '../services/storePrivacy';
import { useShell } from './shared';
import { useWaterDrag } from './waterGestures';
import { PanView } from '../design/PanView';
import { navigationSoundNow, silenceNextNavigation } from '../design/feedback';

// OpenAI Codex, 2026-11-25: show a brief ready state before opening Overall Review.
const REVIEW_READY_DELAY_MS = 250;
const TILES_PER_ROW = 6;
const TILE_ROW_HEIGHT = 50;
const TILE_ROW_GAP = 8;
const VISIBLE_ROWS = 3;
const TILE_VIEWPORT_HEIGHT = VISIBLE_ROWS * TILE_ROW_HEIGHT + (VISIBLE_ROWS - 1) * TILE_ROW_GAP;

export function WaitScreen({ active = true }: { active?: boolean }) {
  const ui = useUiText();
  const { c } = useTheme();
  const { go, nav } = useShell();
  // OpenAI Codex, 2026-11-19: fade the pending page into Home on a downward swipe.
  const fadeY = useSharedValue(0);
  // Jaewon's water drop (Build 102 port): on a Water drop page a back drag shrinks the page instead of fading it.
  const frame = useFrame();
  const drag = useWaterDrag(fadeY, active, nav.visit);
  const swipeFade = useAnimatedStyle(() => ({ opacity: drag.water ? 1 : Math.max(0, 1 - fadeY.value / BACK_FADE_Y) }));
  const model = useDeckModel(nav.deckId);
  const access = useSyncExternalStore(demoAccess.subscribe, demoAccess.getSnapshot, demoAccess.getSnapshot);
  const allowed = useSyncExternalStore(subscribePrivacy, onlineAllowed, onlineAllowed);
  const canWait = allowed && access.state === 'ready';
  const runScores = useRunScores(model, active && canWait), v3 = runScores.v3, scores = runScores.scores, v2 = runScores.v2;
  const feedback = useRunFeedbackStatus(model, active && canWait && !v3);
  const moved = useRef(false);
  const [timedOut, setTimedOut] = useState(false);
  const scorePending = v3 ? /scoring|pending|outdated/i.test(scores.overall.status) : /grading|scoring|updating|pending/i.test(scores.overall.status);
  const scoreResolved = v3 ? !scorePending : scores.overall.score !== null || /graded|unavailable|incomplete|insufficient|invalid|not applicable|no speech detected|select a complete|combined recordings/i.test(scores.overall.status);
  const slidesPending = v3 ? v3.aggregate.pending : feedback.aggregate.pending;
  const allReady = !!model?.state.run && slidesPending === 0 && !scorePending && scoreResolved;
  const revealTiles = allReady || timedOut;
  const canAutoOpen = canWait && (allReady || (timedOut && !v3?.preparingDisplay));
  useEffect(() => {
    if (!canWait) return;
    const remaining = 180_000;
    const timer = setTimeout(() => setTimedOut(true), remaining);
    return () => clearTimeout(timer);
  }, [canWait]);
  useEffect(() => {
    if (!active || !canAutoOpen || moved.current) return;
    const timer = setTimeout(() => {
      if (!moved.current) {
        moved.current = true;
        // Audit N7: nobody touched anything, so the automatic hand-off to Full review is silent.
        silenceNextNavigation();
        go('full', { deckId: nav.deckId, sel: Math.max(0, nav.sel), from: 'wait', nav: null });
      }
    }, REVIEW_READY_DELAY_MS);
    return () => clearTimeout(timer);
  }, [active, canAutoOpen, go, nav.deckId, nav.sel]);
  if (!model) return null;
  const { deck, times } = model;
  const run = model.state.run;
  if (!run) return null;
  const hintHome = () => { moved.current = true; go('home'); };
  const openListen = () => {
    moved.current = true;
    // OpenAI Codex, 2026-11-19: keep Full Review beneath Listen Back for its downward fade.
    // Audit N9: one open sound for this two-step hand-off.
    silenceNextNavigation();
    go('full', { deckId: deck.id, sel: 0, from: 'wait', nav: null });
    go('listen', { deckId: deck.id, sel: 0, from: 'full' });
  };
  const scrollTiles = times.length > TILES_PER_ROW * VISIBLE_ROWS;
  const terminalCount = v3 ? v3.aggregate.settled : feedback.items.filter(item => ['reviewed','partial','insufficient','unavailable','recovery_needed','outdated','not_analyzed'].includes(item.status)).length;
  return <><Enter kind={nav.nav} scaleIn={false}><PanView fromTouchStart style={[StyleSheet.absoluteFill,swipeFade]}
    onMoveShould={(_e,g)=>!moved.current&&g.dy>12&&g.dy>Math.abs(g.dx)}
    onMove={(_e,g)=>{if(drag.water)drag.move(g.dy/frame.s);else fadeY.set(Math.max(0,Math.min(BACK_FADE_Y,g.dy)));}}
    onRelease={(_e,g)=>{
      if(moved.current)return;
      if(drag.water?drag.closes(g.dy/frame.s,g.vy):g.dy>REVIEW_PAGE_SWIPE.distance){
        // A confirmed swipe wins over the ready timer while the exit animates.
        moved.current=true;
        navigationSoundNow('close');
        if(drag.water)hintHome();
        else fadeY.set(withTiming(BACK_FADE_Y,{duration:460,easing:EASE_SCREEN},done=>{if(done)runOnJS(hintHome)();}));
      }else if(drag.water)drag.reset();else fadeY.set(withTiming(0,{duration:360,easing:EASE_SCREEN}));
    }}
    onTerminate={()=>{if(!moved.current){if(drag.water)drag.reset();else fadeY.set(withTiming(0,{duration:280,easing:EASE_SCREEN}));}}}>
    <PageSurface hue={deck.hue} fullBleed />
    <View style={styles.header}><Txt testID="processing-title" verbatim numberOfLines={1} style={[styles.title,{color:c.text}]}>{deck.title}</Txt></View>
    {canWait&&<View style={styles.score}><Txt style={[styles.ghostScore,{color:c.tertiary}]}>—%</Txt>
      {v3 ? v3.failures && <>
        <Txt style={[styles.scoreError,{color:c.secondary}]}>Some AI feedback failed</Txt>
        <Pressable accessibilityRole="button" accessibilityLabel={ui("Retry failed AI feedback")} disabled={v3.busy} onPress={() => void v3.retry()}
          style={[styles.retry,{borderColor:c.hair,opacity:v3.busy?0.5:1}]}><Txt style={[styles.retryText,{color:c.text}]}>{v3.busy?'Retrying…':'Try again'}</Txt></Pressable>
      </> : /unavailable|failed|invalid/i.test(scores.overall.status)&&<>
        <Txt style={[styles.scoreError,{color:c.secondary}]}>Overall score unavailable</Txt>
        <Pressable accessibilityRole="button" accessibilityLabel={ui(v2.controller.ask?'Confirm overall score retry':'Retry overall score')} disabled={v2.controller.busy || !v2.overall.state?.retry_available}
          onPress={() => void (v2.controller.ask ? v2.controller.confirm() : v2.controller.generate())} style={[styles.retry,{borderColor:c.hair,opacity:v2.controller.busy || !v2.overall.state?.retry_available?0.5:1}]}>
          <Txt style={[styles.retryText,{color:c.text}]}>{v2.controller.busy?'Retrying…':v2.controller.ask?'Retry anyway':'Try again'}</Txt>
        </Pressable>
        {v2.controller.ask&&<Pressable accessibilityRole="button" onPress={()=>void v2.controller.cancel()} style={styles.cancelRetry}><Txt style={[styles.retryText,{color:c.secondary}]}>Cancel retry</Txt></Pressable>}
      </>}</View>}
    <View style={styles.steps}>
      <Step label="Recording saved" detail="Audio is safe on this phone" done icon="✓" />
      {canWait&&<>
        <Step label="Each slide checked" detail={`${terminalCount} of ${times.length} · ${slidesPending ? 'in progress' : 'ready'}`} done={terminalCount >= times.length} icon={terminalCount >= times.length ? '✓' : '···'} />
        <Step label="Full review against the rubric" detail={scorePending ? 'Checking the full presentation' : scores.overall.status} done={!scorePending && scores.overall.status !== 'Not graded'} icon={!scorePending ? '✓' : '···'} />
      </>}
      {(!allowed || access.state === 'locked') && <Txt style={[styles.detail,styles.unavailable,{color:c.secondary}]}>Online feedback unavailable</Txt>}
    </View>
    {canWait&&<><ScrollView testID="processing-slide-tiles" style={styles.tiles} contentContainerStyle={styles.tileRows}
      scrollEnabled={scrollTiles} nestedScrollEnabled showsVerticalScrollIndicator={scrollTiles}>
      {Array.from({length:Math.ceil(times.length/TILES_PER_ROW)},(_,row)=><View key={row} style={styles.tileRow}>{times.slice(row*TILES_PER_ROW,(row+1)*TILES_PER_ROW).map((_,col)=>{
        const i=row*TILES_PER_ROW+col;
        const score=scores.items[i]; const fill=score?.score!=null?scoreLevelColor(score.level,c):c.track;
        const settled=revealTiles&&(v3?v3.items[i]?.settled:feedback.items[i]?.assessed);
        const available=revealTiles&&score?.score!=null;
        return <View key={i} style={[styles.tile,{backgroundColor:available?fill:settled?c.surface:c.track,borderColor:settled&&!available?c.hair:'transparent',borderWidth:settled&&!available?1:0}]}><Txt style={[styles.tileText,{color:available?c.gradeOnFill:settled?c.good:c.secondary}]}>{available?score.score:settled?'✓':i+1}</Txt></View>;
      })}</View>)}
    </ScrollView>
    {timedOut && !allReady && <Txt style={[styles.note,{color:c.secondary}]}>Showing the results available so far. You can refresh the review later.</Txt>}</>}
    <View style={styles.actions}>
      <Pressable accessibilityRole="button" onPress={openListen} style={[styles.primary,{backgroundColor:c.strong}]}><Txt style={[styles.buttonText,{color:c.onAccent}]}>{canWait ? 'Listen back while you wait' : 'Listen back'}</Txt></Pressable>
      <Pressable accessibilityRole="button" onPress={hintHome} style={[styles.secondary,{borderColor:c.hair}]}><Txt style={[styles.buttonText,{color:c.text}]}>Go Home</Txt></Pressable>
    </View>
  </PanView></Enter>
  {/* OpenAI Codex, 2026-11-20: the waiting footer stays put on return. */}
  {active&&<HintRow hints={[{icon:'h-dn',text:'Home',nudge:'down'}]} />}
  </>;
}

function Step({label,detail,done,icon}:{label:string;detail:string;done:boolean;icon:string}) {
  const {c}=useTheme();return <View style={styles.step}>
    <View style={[styles.check,{backgroundColor:done?c.good:c.surface06,borderColor:done?c.good:c.hair}]}><Txt style={[styles.checkText,{color:done?c.onAccent:c.secondary}]}>{icon}</Txt></View>
    <View style={styles.copy}><Txt style={[styles.label,{color:c.text}]}>{label}</Txt><Txt style={[styles.detail,{color:c.secondary}]}>{detail}</Txt></View>
  </View>;
}

const styles=StyleSheet.create({
  unavailable:{marginLeft:46},
  header:{position:'absolute',top:PRESENTATION_TITLE.top,left:PRESENTATION_TITLE.inset,right:PRESENTATION_TITLE.inset,alignItems:'center'},title:{...PRESENTATION_TITLE.text},
  score:{position:'absolute',left:24,right:24,top:104,alignItems:'center'},ghostScore:{fontFamily:F.display,fontSize:58,lineHeight:66,letterSpacing:-2,fontVariant:['tabular-nums']},scoreError:{marginTop:2,fontFamily:F.medium,fontSize:13.5},retry:{minHeight:34,minWidth:100,marginTop:4,paddingHorizontal:14,borderRadius:17,borderWidth:1,alignItems:'center',justifyContent:'center'},retryText:{fontFamily:F.semibold,fontSize:13.5},cancelRetry:{minHeight:30,justifyContent:'center'},steps:{position:'absolute',left:40,right:24,top:200,gap:14},step:{minHeight:48,flexDirection:'row',alignItems:'center',gap:14},check:{width:32,height:32,borderRadius:16,borderWidth:1,alignItems:'center',justifyContent:'center'},checkText:{fontFamily:F.bold,fontSize:15},copy:{flex:1,gap:3},label:{fontFamily:F.semibold,fontSize:15},detail:{fontFamily:F.medium,fontSize:13.5,lineHeight:18},
  tiles:{position:'absolute',top:388,left:24,right:24,maxHeight:TILE_VIEWPORT_HEIGHT},tileRows:{gap:TILE_ROW_GAP},tileRow:{height:TILE_ROW_HEIGHT,flexDirection:'row',justifyContent:'space-between',gap:8},tile:{width:50,height:50,borderRadius:18,alignItems:'center',justifyContent:'center'},tileText:{fontFamily:F.bold,fontSize:14},note:{position:'absolute',left:24,right:24,top:562,fontFamily:F.medium,fontSize:14,lineHeight:20},actions:{position:'absolute',left:24,right:24,top:618,height:52,flexDirection:'row',gap:10},primary:{flex:1,minWidth:0,height:52,borderRadius:26,alignItems:'center',justifyContent:'center',paddingHorizontal:8},secondary:{flex:1,minWidth:0,height:52,borderWidth:1,borderRadius:26,alignItems:'center',justifyContent:'center',paddingHorizontal:8},buttonText:{fontFamily:F.semibold,fontSize:14,textAlign:'center'}
});
