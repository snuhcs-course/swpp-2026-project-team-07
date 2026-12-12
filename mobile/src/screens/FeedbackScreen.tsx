import { useReportView } from '../design/reportView';
import { PagerDot } from '../design/motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { GestureDetector, GestureStateManager, State, useNativeGesture, usePanGesture } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Enter, Txt, useFrame } from '../design/frame';
import { Glyph, UIIcon } from '../design/icons';
import { PanView } from '../design/PanView';
import { EASE_SCREEN, F, FRAME_H, FRAME_W } from '../design/tokens';
import { BACK_FADE_Y, PAGE_TURN, REVIEW_PAGE_SWIPE, PAGE_OPEN_MS } from '../domain/gestures';
import { useTheme } from '../design/theme';
import { useUiText } from '../design/language';
import { HintRow, PageSurface } from '../design/ui';
import { fmt } from '../domain/format';
import type { Run } from '../domain/run';
import { audioOf } from '../features/rehearsal/analysis';
import { useSegmentPlayer } from '../features/rehearsal/useSegmentPlayer';
import { useDeckModel, type DeckModel } from '../features/presentations/useDeckModel';
import { useRunFeedbackStatus } from '../features/feedback/useRunFeedbackStatus';
// Claude Code, prompted by Seoyeon (2026-11-15): v3 priorities and improvements; see docs/ai-feedback-reimplementation.md.
import { useRunScores } from '../features/feedback/useRunFeedbackV3';
import { runCards, unquote, type V3Card } from '../features/feedback/feedbackRun';
import { scoreAudioEvidence } from '../features/feedback/presentationScoreDisplay';
import type { ScoreAdvice, ScoreEvidence } from '../features/feedback/presentationScore';
import type { Finding } from '../features/feedback/slideReview';
import { useBack, useShell } from './shared';
import { useWaterDrag } from './waterGestures';
import { Stagger, useWaterMotion, WaterOverlay, type WaterControl } from '../design/WaterLayer';
import { backLength, dragProgress, releaseCloses, releaseSpeed } from '../design/waterDrop';
import { overlayOpenPoint } from '../design/pageClosing';
import { usePageFooter } from './pageFooter';
import { SWIPE_ENTRY_X, useHorizontalSwipeMotion } from './swipeMotion';
import { navigationSoundNow, pageTick } from '../design/feedback';

// Supplied Claude-generated patch, integrated by OpenAI Codex for Iteration 2 (2026-11-20): two fixed regions (what is wrong + you said ·
// try saying | do this). Text longer than its box ends in "…"; tapping a region opens the whole point full screen.
export function FeedbackScreen({active=true}:{active?:boolean}) {
  const {nav}=useShell();
  const model=useDeckModel(nav.deckId),runScores=useRunScores(model,active,undefined,true),v3=runScores.v3;
  const feedback=useRunFeedbackStatus(model,active&&!v3,v3?undefined:'all'),scores=runScores.v2;
  const run=model?.state.run;
  if(!model||!run)return null;
  const points:FeedbackPoint[]=v3?runCards(v3.items,v3.overall).map(card=>({kind:'v3',card})):[
    ...feedback.items.flatMap(item=>item.findings.map(finding=>({kind:'slide' as const,slide:item.slide,finding})).filter(x=>x.finding.suggestion.trim())),
    ...(scores.overall.result?.feedback.improvements??[]).map(advice=>({kind:'score' as const,advice})),
  ];
  return <FeedbackPager active={active} deck={model.deck} run={run} points={points} hasV3={!!v3} outdated={!!v3?.outdated}/>;
}

// OpenAI Codex, Iteration 5: keep swipes and text measurement from repeating synchronous feedback reads.
function FeedbackPager({active,deck,run,points,hasV3,outdated}:{active:boolean;deck:DeckModel['deck'];run:Run;
  points:FeedbackPoint[];hasV3:boolean;outdated:boolean}) {
  const {c}=useTheme(),{go,nav}=useShell(),frame=useFrame(),ui=useUiText();
  // OpenAI Codex, 2026-11-19: preserve horizontal point swipes and fade on downward return.
  // OpenAI Codex Q&A-matched feedback swipes: docs/ai-collaboration-prompts-iteration-2.md#match-feedback-swipes-to-qa
  const fadeY=useSharedValue(0);
  const footer=usePageFooter(active,fadeY,'full');
  const swipe=useHorizontalSwipeMotion({slideOnly:true,active});
  // Jaewon's water drop (Build 102 port): on a Water drop page a back drag shrinks the page instead of fading it.
  const drag=useWaterDrag(fadeY,active,nav.visit);
  const swipeFade=useAnimatedStyle(()=>({opacity:drag.water?1:Math.max(0,1-fadeY.value/BACK_FADE_Y)}));
  const leaveBack=()=>{if(drag.water)back();else fadeY.set(withTiming(BACK_FADE_Y,{duration:REVIEW_PAGE_SWIPE.exitMs,easing:EASE_SCREEN},done=>{if(done)runOnJS(back)();}));};
  const player=useSegmentPlayer();
  const [index,setIndex]=useState(0);
  const currentIndex=Math.min(index,Math.max(0,points.length-1));
  const point=points[currentIndex];
  const [detail,setDetail]=useState(false);
  useReportView('feedback', detail ? 'full-feedback-point' : undefined);
  // Drag direction, picked on the first move and kept until release, so a held sideways swipe can't turn into Back.
  const panAxis=useRef<'x'|'y'|null>(null);
  // Claude (Anthropic), 2026-12-05 (Jaewon's water drop, Build 102 port): the whole point grows out of the tapped text as
  // the Motion Lab's Water drop and shrinks back into it; a downward drag pulls it toward that spot.
  const detailWater=useWaterMotion(0);
  const [detailOpenedAt,setDetailOpenedAt]=useState<{x:number;y:number}|null>(null);
  const detailClosing=useSharedValue(false);
  // Which clamped texts on this page did not fit (keyed by field); reset when the point changes.
  const [cut,setCut]=useState<{index:number;keys:string[]}>({index:-1,keys:[]});
  const [quoteMeasure,setQuoteMeasure]=useState<{index:number;lines:number}>({index:-1,lines:0});
  const markCut=(key:string)=>(over:boolean)=>setCut(prev=>{
    const keys=prev.index===currentIndex?prev.keys:[];
    if(over===keys.includes(key))return prev.index===currentIndex?prev:{index:currentIndex,keys};
    return {index:currentIndex,keys:over?[...keys,key]:keys.filter(k=>k!==key)};
  });
  const finishDetail=()=>{setDetail(false);detailClosing.set(false);};
  const closeDetail=(v0=0)=>{
    if(detailClosing.get())return;
    detailClosing.set(true);
    detailWater.animate(0,v0,{onDone:finishDetail});
  };
  const back=()=>{swipe.cancel();player.stop();go('full',{deckId:nav.deckId,sel:nav.sel});};
  // Build 102: the system Back gesture fades out like a downward swipe instead of cutting.
  useBack(active,()=>{if(detail)closeDetail();else{navigationSoundNow('close',{swipe:false});leaveBack();}return true;});
  const turn=(direction:-1|1)=>{
    if(points.length<2){swipe.settle();return;}
    const target=(currentIndex+direction+points.length)%points.length;
    player.stop();
    pageTick();
    swipe.exitTo(-direction*390,()=>{setIndex(target);swipe.enterFrom(direction*SWIPE_ENTRY_X);});
  };
  const playEvidence=(refs:readonly ScoreEvidence[])=>{
    const key=`feedback-score:${currentIndex}`;
    if(player.playingKey===key){player.setPaused(!player.paused);return;}
    const segments=scoreAudioEvidence(refs).flatMap(ref=>{
      const uri=audioOf(ref.attempt_id);
      return uri?[{uri,startMs:ref.start_ms,endMs:ref.end_ms}]:[];
    });
    if(segments.length)void player.playSegments(key,segments);
  };
  const playCard=(card:V3Card)=>{
    const uri=card.attemptId&&audioOf(card.attemptId),e=card.evidence;
    if(!uri||!e)return;
    const key=`feedback-v3:${card.key}`;
    if(player.playingKey===key){player.setPaused(!player.paused);return;}
    void player.playSegments(key,[{uri,startMs:e.start_ms,endMs:e.end_ms}]);
  };
  const play=(finding:Finding,slide:number)=>{
    const part=run.parts[slide],uri=part&&audioOf(part.attemptId);
    if(!part||!uri||finding.end_ms<=finding.start_ms)return;
    const key=`feedback:${part.attemptId}:${finding.start_ms}`;
    if(player.playingKey===key){player.setPaused(!player.paused);return;}
    void player.playSegments(key,[{uri,startMs:finding.start_ms,endMs:finding.end_ms}]);
  };
  const slideLabel=(slide:number|null)=>{
    if(slide===null)return ui('Whole presentation');
    const label=ui('Slide '+(slide+1));
    return label+' · '+(deck.slides[slide]?.title??label);
  };
  const view:PointView|null=!point?null:point.kind==='v3'?{
    chip:`${outdated?ui('Outdated')+' · ':''}${slideLabel(point.card.slide)}`,gain:point.card.gain,headline:point.card.headline||point.card.title,
    category:point.card.criterion,explanation:point.card.explanation,example:point.card.example,steps:point.card.steps,overLimit:point.card.overLimit,
    said:point.card.evidence?{text:point.card.evidence.text,startMs:point.card.evidence.start_ms,key:`feedback-v3:${point.card.key}`,play:()=>playCard(point.card)}:null,
  }:point.kind==='slide'?{
    chip:slideLabel(point.slide),gain:null,headline:ui(headline(point.finding)),category:point.finding.category,explanation:[],example:'',steps:[point.finding.suggestion],overLimit:false,
    said:point.finding.speech_quote?{text:point.finding.speech_quote,startMs:point.finding.start_ms,key:`feedback:${run.parts[point.slide]?.attemptId}:${point.finding.start_ms}`,play:()=>play(point.finding,point.slide)}:null,
  }:{
    chip:ui('Whole presentation · Overall score'),gain:null,headline:ui('One change to make'),category:null,explanation:[],example:'',steps:[point.advice.text],overLimit:false,
    said:scoreQuote(point.advice)?{text:scoreQuote(point.advice)!.quote,startMs:scoreQuote(point.advice)!.start_ms,key:`feedback-score:${currentIndex}`,play:()=>playEvidence(point.advice.evidence)}:null,
  };
  // Beta fix (Build 102): whole-run cards jump between slides by design (biggest gain first), so say so on every card.
  const count=!points.length?'No reviewed points':hasV3?`Priority ${currentIndex+1} of ${points.length}`:`${currentIndex+1} of ${points.length}`;
  const orderNote=point?.kind==='v3'?point.card.priority?'Fix these first':'Ordered by how much your score can rise':null;
  const keys=cut.index===currentIndex?cut.keys:[];
  const maxWhy=view?.said?2:3;
  // OpenAI Codex, 2026-11-20: show the actual feedback title, including legacy detail, within a bounded text area.
  const cardHeadline=view?.headline??'';
  const koreanHeadline=/[\uac00-\ud7a3]/.test(cardHeadline);
  const headlineSize=koreanHeadline
    ? cardHeadline.length<=11?26:cardHeadline.length<=18?23:cardHeadline.length<=28?20:cardHeadline.length<=40?18:16
    : cardHeadline.length<=24?26:cardHeadline.length<=48?23:cardHeadline.length<=80?20:cardHeadline.length<=120?18:16;
  const cardFontSize=frame.compact?Math.min(24,headlineSize):headlineSize;
  const cardLineHeight=cardFontSize+6;
  const truncated=!!view&&(view.overLimit||keys.length>0||view.explanation.length>maxWhy||view.steps.length>2);
  // Beta fix (Build 102): a new card is measured a frame after it appears. Until then keep the last card's Read all state,
  // so swiping between two cards that both have Read all never re-centres the bar. A card with nothing cut leaves
  // Read all out entirely, so the remaining hints stay centred (a hidden slot pushed them right).
  const measured=cut.index===currentIndex;
  const [lastReadAll,setLastReadAll]=useState(false);
  if(measured&&lastReadAll!==truncated)setLastReadAll(truncated);
  const readAllShown=truncated||(!measured&&lastReadAll);
  // Build 102 (John): once any point on this page has needed Read all, its slot stays in the bar (hidden when the current
  // point is not cut), so the hints never shift sideways while swiping between points.
  const [readAllSlot,setReadAllSlot]=useState(false);
  if(readAllShown&&!readAllSlot)setReadAllSlot(true);
  const r=regions(frame.compact?760:844),quoteLines=frame.compact?2:3;
  // Reserve measured quote space and visible explanation bullets before giving the title the remaining lines.
  const headlineLines=view?headlineLineBudget(r.r1[1]-r.r1[0],
    view.said?(quoteMeasure.index===currentIndex?Math.min(quoteLines,quoteMeasure.lines):quoteLines):0,
    Math.min(maxWhy,view.explanation.length),cardLineHeight,frame.compact,!!orderNote):2;
  const playing=(key:string)=>player.playingKey===key&&!player.paused;
  const open=truncated?()=>{setDetailOpenedAt(overlayOpenPoint());detailWater.hold(0);setDetail(true);detailWater.animate(1,0,{stagger:true});}:undefined;
  const showDetail=detail&&!!view;
  return <><Enter kind={nav.nav} duration={PAGE_OPEN_MS}><PanView fromTouchStart style={[StyleSheet.absoluteFill,swipeFade]}
    disabled={showDetail} pointerEvents={showDetail?'none':'auto'} importantForAccessibility={showDetail?'no-hide-descendants':'auto'}
    onMoveShould={(_e,g)=>(Math.abs(g.dx)>18&&Math.abs(g.dx)>Math.abs(g.dy))||(g.dy>12&&g.dy>Math.abs(g.dx))}
    onGrant={()=>{panAxis.current=null;}}
    onMove={(_e,g)=>{if((panAxis.current??=Math.abs(g.dx)>Math.abs(g.dy)?'x':'y')==='x'){swipe.move(g.dx/frame.s);fadeY.set(0);}else{swipe.settle();drag.move(g.dy/frame.s);}}}
    onRelease={(_e,g)=>{const sideways=((panAxis.current??(Math.abs(g.dx)>Math.abs(g.dy)?'x':'y'))==='x');panAxis.current=null;if(sideways&&g.dx/frame.s < -PAGE_TURN)turn(1);else if(sideways&&g.dx/frame.s > PAGE_TURN)turn(-1);else if(!sideways&&drag.closes(g.dy/frame.s,g.vy)){navigationSoundNow('close');leaveBack();}else {swipe.settle();drag.reset();}}}
    onTerminate={()=>{panAxis.current=null;swipe.settle();drag.reset();}}>
    <PageSurface hue={deck.hue}/>
    <Animated.View style={[StyleSheet.absoluteFill,swipe.style]}>
    {view?<>
      {/* Region 1 · what is wrong, with what was said pinned to the bottom. Keyed by point so each text is measured afresh. */}
      <Stagger index={0} style={StyleSheet.absoluteFill} pointerEvents="box-none"><Pressable key={`r1-${currentIndex}`} disabled={!open} onPress={open} accessibilityRole={open?'button':undefined} accessibilityHint={open?ui('Opens the whole point'):undefined}
        style={[styles.region1,frame.compact&&styles.region1Compact,{top:r.r1[0],height:r.r1[1]-r.r1[0],backgroundColor:c.surface06,borderColor:c.hair}]}>
        {!!orderNote&&<Txt numberOfLines={1} style={[styles.orderNote,{color:c.accent}]}>{orderNote}</Txt>}
        <View style={[styles.chipRow,frame.compact&&styles.chipRowCompact]}>
          <View style={[styles.chip,frame.compact&&styles.chipCompact,{backgroundColor:c.surface08}]}><UIIcon name="i-slides" size={16}/><Txt verbatim numberOfLines={1} style={[styles.chipText,{color:c.text}]}>{view.chip}</Txt></View>
          <Txt style={[styles.count,{color:c.tertiary}]}>{count}</Txt>
        </View>
        <View style={styles.topCopy}>
          <Clamp text={cardHeadline} lines={headlineLines}
            style={[styles.headline,frame.compact&&styles.headlineCompact,{color:c.text,fontSize:cardFontSize,lineHeight:cardLineHeight}]} onCut={markCut('headline')}/>
          {view.explanation.length>0&&<View style={[styles.bullets,frame.compact&&styles.bulletsCompact]}>{view.explanation.slice(0,maxWhy).map((t,i)=><Bullet key={i} dot={c.tertiary}>
            <Clamp text={i===maxWhy-1&&view.explanation.length>maxWhy?`${t}…`:t} lines={2} style={[styles.why,{color:c.secondary}]} onCut={markCut(`why${i}`)}/></Bullet>)}</View>}
        </View>
        {view.said&&<View style={[styles.said,frame.compact&&styles.saidCompact,{backgroundColor:c.surface08}]}>
          <View style={[styles.saidHead,frame.compact&&styles.saidHeadCompact]}><Txt style={[styles.kicker,{color:c.tertiary}]}>YOU SAID</Txt>
            <Pressable accessibilityRole="button" accessibilityLabel={ui(`Play the cited audio at ${fmt(view.said.startMs/1000)}`)} onPress={view.said.play} hitSlop={10} style={styles.play}>
              <Glyph name={playing(view.said.key)?'p-pause':'p-play'} size={14} color={c.accent}/><Txt style={[styles.playText,{color:c.accent}]}>{fmt(view.said.startMs/1000)}</Txt></Pressable></View>
          <Clamp text={`“${view.said.text}”`} lines={quoteLines} style={[styles.quote,{color:c.body}]} onCut={markCut('said')}
            onLines={lines=>setQuoteMeasure(prev=>prev.index===currentIndex&&prev.lines===lines?prev:{index:currentIndex,lines})}/>
        </View>}
        <View style={[styles.categoryRow,frame.compact&&styles.categoryRowCompact]}><View style={[styles.categoryTag,{backgroundColor:c.surface08}]}><Txt style={[styles.categoryTagText,{color:c.secondary}]}>{categoryLabel(view.category)}</Txt></View></View>
      </Pressable></Stagger>
      {/* Region 2 · try saying, a split line half-way down, then do this. */}
      <Stagger index={1} style={StyleSheet.absoluteFill} pointerEvents="box-none"><Pressable key={`r2-${currentIndex}`} disabled={!open} onPress={open} accessibilityRole={open?'button':undefined} accessibilityHint={open?ui('Opens the whole point'):undefined}
        style={[styles.region2,{top:r.r2[0],height:r.r2[1]-r.r2[0],backgroundColor:c.accentSoft,borderColor:c.accent}]}>
        {!!view.example&&<View style={[styles.half,{top:14,height:(r.r2[1]-r.r2[0])/2-14}]}>
          <View style={styles.tryHead}><Txt style={[styles.kicker,{color:c.accent}]}>SAY:</Txt>
            {!!view.gain&&<View style={[styles.gain,{backgroundColor:c.accentSoft}]}><Txt style={[styles.gainText,{color:c.accent}]}>{`+${view.gain} pts`}</Txt></View>}</View>
          <Clamp text={`“${unquote(view.example)}”`} lines={3} style={[styles.example,{color:c.text}]} onCut={markCut('example')}/>
        </View>}
        {!!view.example&&<View style={[styles.split,{top:(r.r2[1]-r.r2[0])/2,backgroundColor:c.accent}]}/>}
        <View style={[styles.half,{top:view.example?(r.r2[1]-r.r2[0])/2+12:14,bottom:frame.compact?10:14}]}>
          <View style={styles.tryHead}><Txt style={[styles.kicker,{color:c.accent}]}>TRY:</Txt>
            {!view.example&&!!view.gain&&<View style={[styles.gain,{backgroundColor:c.accentSoft}]}><Txt style={[styles.gainText,{color:c.accent}]}>{`+${view.gain} pts`}</Txt></View>}</View>
          <FitSteps key={currentIndex} steps={view.steps.slice(0,2).map((t,i)=>i===1&&view.steps.length>2?`${t}…`:t)} maxLines={view.example?2:3}
            style={[styles.step,{color:c.text}]} dot={c.accent} onCut={markCut('steps')}/>
        </View>
      </Pressable></Stagger>
    </>:<View style={[styles.empty,{top:r.r1[0],backgroundColor:c.surface06,borderColor:c.hair}]}><Txt style={[styles.count,{color:c.tertiary}]}>{count}</Txt><Txt style={[styles.quote,{color:c.secondary}]}>{hasV3?'Ways to raise your score appear here when the AI review is ready.':'Verified feedback points will appear here when a slide review is available.'}</Txt></View>}
    </Animated.View>
    <View style={styles.dots} pointerEvents="none">{points.map((_,i)=><PagerDot key={i} active={i===currentIndex} color={c.text} offColor={c.dotOff} />)}</View>
  </PanView></Enter>
  {/* OpenAI Codex, 2026-11-20: pin gesture cues while feedback cards swipe or fade. */}
  {/* Supplied Claude patch, Codex integration 2026-11-20: Read all joins pinned cues when text is cut. */}
  {footer.visible&&<Animated.View pointerEvents={active&&!showDetail?'box-none':'none'}
    importantForAccessibility={showDetail?'no-hide-descendants':'auto'} style={[StyleSheet.absoluteFill,footer.style]}>
    <HintRow hints={[...(readAllSlot?[{icon:'h-tap' as const,text:'Read all',onPress:readAllShown?open:undefined,hidden:!readAllShown}]:[]),{icon:'h-spin',text:'Next point'},{icon:'h-dn',text:'Overall Review',nudge:'down'}]}/>
  </Animated.View>}
  {showDetail&&<FeedbackDetail view={view} count={count} playing={playing} water={detailWater} openedAt={detailOpenedAt} closing={detailClosing} onClose={closeDetail}/>}
  </>;
}

type PointView={chip:string;gain:number|null;headline:string;category:string|null;explanation:string[];example:string;steps:string[];overLimit:boolean;
  said:{text:string;startMs:number;key:string;play:()=>void}|null};
type FeedbackPoint = {kind:'slide';slide:number;finding:Finding}|{kind:'score';advice:ScoreAdvice}|{kind:'v3';card:V3Card};

const ORDER_NOTE_H=24;
/** Region 1 takes 54% of the space between the top (46) and the page dots; region 2 the rest. */
export function regions(frameHeight:number){
  const top=46,bottom=frameHeight-86-6-16,avail=bottom-top-12,r1=Math.round(avail*0.54);
  return {r1:[top,top+r1] as const,r2:[top+r1+12,bottom] as const};
}

function headlineLineBudget(regionHeight:number,quoteLines:number,bullets:number,lineHeight:number,compact:boolean,orderNote=false){
  // Include the actual visible bullet count, quote, category tag and gaps; overflow stays inside topCopy.
  const reserved=compact
    ? 14+10+28+6+4+20+(quoteLines?16+18+4+quoteLines*22:0)
    : 16+12+30+8+4+24+(quoteLines?20+18+6+quoteLines*22:0);
  const bulletHeight=bullets?bullets*40+(bullets-1)*(compact?4:6)+(compact?2:4):0;
  return Math.max(2,Math.floor((regionHeight-reserved-bulletHeight-(orderNote?ORDER_NOTE_H:0))/lineHeight));
}

/** Text clamped to `lines`, ending in "…"; a hidden unclamped copy reports whether it was cut. */
function Clamp({text,lines,style,onCut,onLines}:{text:string;lines:number;style:StyleProp<TextStyle>;onCut:(cut:boolean)=>void;onLines?:(lines:number)=>void}){
  const last=useRef<boolean|null>(null);
  const lastLines=useRef<number|null>(null);
  const report=(n:number)=>{
    const over=n>lines;
    if(last.current!==over){last.current=over;onCut(over);}
    const shown=Math.min(n,lines);
    if(onLines&&lastLines.current!==shown){lastLines.current=shown;onLines(shown);}
  };
  return <View>
    <Txt verbatim numberOfLines={lines} ellipsizeMode="tail" style={style}>{text}</Txt>
    <Txt verbatim aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none"
      style={[style,styles.measure]} onTextLayout={e=>report(e.nativeEvent.lines.length)}>{text}</Txt>
  </View>;
}
/** Build 102 (John: the TRY card was sometimes cut mid-line): the steps get only as many whole lines as the card's
 * measured space holds, at the phone's real line height (font size setting included). A step that does not fit ends in
 * "…" or is left out, and the card offers Read all. */
function FitSteps({steps,maxLines,style,dot,onCut}:{steps:string[];maxLines:number;style:StyleProp<TextStyle>;dot:string;onCut:(cut:boolean)=>void}){
  const [box,setBox]=useState(0);
  const [measured,setMeasured]=useState<({lines:number;h:number}|undefined)[]>([]);
  const measure=(i:number,lines:{height:number}[])=>{
    const next={lines:lines.length,h:lines[0]?.height??0};
    setMeasured(prev=>prev[i]&&prev[i]!.lines===next.lines&&Math.abs(prev[i]!.h-next.h)<0.5?prev:Object.assign([...prev],{[i]:next}));
  };
  const ready=box>0&&steps.every((_,i)=>measured[i]?.h);
  const lineH=Math.max(...steps.map((_,i)=>measured[i]?.h??0),1);
  const {shown,cut}=fitLines(steps.map((_,i)=>measured[i]?.lines??maxLines),maxLines,ready?box:null,lineH,STEP_GAP);
  const last=useRef<boolean|null>(null);
  useEffect(()=>{if(ready&&last.current!==cut){last.current=cut;onCut(cut);}},[ready,cut,onCut]);
  return <View style={styles.stepList} onLayout={e=>setBox(e.nativeEvent.layout.height)}>{steps.map((t,i)=>shown[i]>0&&<Bullet key={i} dot={dot}>
    <Txt verbatim numberOfLines={shown[i]} ellipsizeMode="tail" style={style}>{t}</Txt>
    <Txt verbatim aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none"
      style={[style,styles.measure]} onTextLayout={e=>measure(i,e.nativeEvent.lines)}>{t}</Txt>
  </Bullet>)}</View>;
}
const STEP_GAP=8;
/** Whole lines per text that fit `box` points (null: not measured yet, so each gets up to `maxLines`). */
export function fitLines(lines:number[],maxLines:number,box:number|null,lineH:number,gap:number){
  const shown:number[]=[];
  let room=box??Infinity,cut=false;
  for(let i=0;i<lines.length;i++){
    const want=Math.min(maxLines,lines[i]);
    if(i>0)room-=gap;
    const give=Math.max(0,Math.min(want,Math.floor((room+0.5)/lineH)));
    room-=give*lineH;
    if(box!==null&&give<lines[i])cut=true;
    shown.push(give);
  }
  return {shown,cut};
}
function Bullet({dot,children}:{dot:string;children:ReactNode}){
  return <View style={styles.bullet}><View style={[styles.dotMark,{backgroundColor:dot}]}/><View style={styles.flex}>{children}</View></View>;
}

/** The whole point, nothing cut: opened by tapping a region whose text ends in "…". */
function FeedbackDetail({view,count,playing,water,openedAt,closing,onClose}:{view:PointView;count:string;playing:(key:string)=>boolean;
  water:WaterControl;openedAt:{x:number;y:number}|null;closing:SharedValue<boolean>;onClose:(v0?:number)=>void}){
  const {c}=useTheme(),ui=useUiText(),{s,compact}=useFrame();
  const scrollY=useSharedValue(0);
  const origin=useSharedValue<{x:number;y:number}|null>(null);
  const onScroll=useAnimatedScrollHandler(event=>{scrollY.value=event.contentOffset.y;});
  const height=compact?760:FRAME_H,len=backLength(height);
  const {p,v,anim,stag,moving}=water.motion;
  // The drag runs on the UI thread, so it holds the drop there; the release rule is decided on the JS side.
  const release=(dy:number,vy:number)=>{
    const prog=dragProgress(1,Math.max(0,dy),len),vp=releaseSpeed(vy,s,len);
    if(releaseCloses(prog,vp))onClose(vp);else if(!closing.get())water.animate(1,vp);
  };
  const settle=()=>{if(!closing.get())water.animate(1,0);};
  const nativeScroll=useNativeGesture({});
  const dismiss=usePanGesture({
    block:nativeScroll,
    manualActivation:true,
    maxPointers:1,
    onTouchesDown:event=>{
      // A drag that starts inside the scroll range belongs to the scroll view through release.
      const touch=event.allTouches[0];
      if(!touch||event.allTouches.length!==1||scrollY.value>1||closing.value){
        GestureStateManager.fail(event.handlerTag);
        return;
      }
      origin.value={x:touch.absoluteX,y:touch.absoluteY};
    },
    onTouchesMove:event=>{
      const start=origin.value,touch=event.allTouches[0];
      if(!start||!touch||event.state===State.ACTIVE)return;
      const dx=Math.abs(touch.absoluteX-start.x),dy=touch.absoluteY-start.y;
      if(Math.max(dx,Math.abs(dy))<=12)return;
      if(dy>dx){GestureStateManager.activate(event.handlerTag);runOnJS(water.wake)();}
      else GestureStateManager.fail(event.handlerTag);
    },
    onUpdate:event=>{
      if(closing.value||!origin.value)return;
      const along=Math.max(0,(event.absoluteY-origin.value.y)/s);
      anim.set(0);stag.set(0);v.set(0);moving.set(1);
      p.set(dragProgress(1,along,len));
    },
    onDeactivate:event=>{
      if(closing.value)return;
      if(!event.canceled&&origin.value)runOnJS(release)((event.absoluteY-origin.value.y)/s,event.velocityY/1000); // px/s → px/ms, as PanResponder reports
      else runOnJS(settle)();
    },
    onFinalize:()=>{origin.value=null;},
  });
  return <WaterOverlay control={water} origin={openedAt??{x:FRAME_W/2,y:height-48}} surface={c.bg} ghost={c.raised}
    style={[StyleSheet.absoluteFill,styles.detail]} size={{w:FRAME_W,h:height}}>
  <GestureDetector gesture={dismiss}>
    <Animated.View collapsable={false} style={[StyleSheet.absoluteFill,{backgroundColor:c.bg}]} accessibilityViewIsModal>
      <GestureDetector gesture={nativeScroll}>
      <Animated.ScrollView style={StyleSheet.absoluteFill} contentContainerStyle={styles.detailBody} onScroll={onScroll} scrollEventThrottle={16}>
        <View style={styles.chipRow}>
          <View style={[styles.chip,{backgroundColor:c.surface08}]}><UIIcon name="i-slides" size={16}/><Txt verbatim style={[styles.chipText,{color:c.text}]}>{view.chip}</Txt></View>
          <Txt style={[styles.count,{color:c.tertiary}]}>{count}</Txt>
        </View>
        <Txt verbatim style={[styles.headline,{color:c.text}]}>{view.headline}</Txt>
        {view.explanation.length>0&&<View style={styles.bullets}>{view.explanation.map((t,i)=><Bullet key={i} dot={c.tertiary}><Txt verbatim style={[styles.why,{color:c.secondary}]}>{t}</Txt></Bullet>)}</View>}
        {view.said&&<View style={[styles.said,styles.detailBlock,{backgroundColor:c.surface08}]}>
          <View style={styles.saidHead}><Txt style={[styles.kicker,{color:c.tertiary}]}>YOU SAID</Txt>
            <Pressable accessibilityRole="button" accessibilityLabel={ui(`Play the cited audio at ${fmt(view.said.startMs/1000)}`)} onPress={view.said.play} hitSlop={10} style={styles.play}>
              <Glyph name={playing(view.said.key)?'p-pause':'p-play'} size={14} color={c.accent}/><Txt style={[styles.playText,{color:c.accent}]}>{fmt(view.said.startMs/1000)}</Txt></Pressable></View>
          <Txt verbatim style={[styles.quote,{color:c.body}]}>{`“${view.said.text}”`}</Txt>
        </View>}
        <View style={[styles.detailTry,styles.detailBlock,{backgroundColor:c.accentSoft,borderColor:c.accent}]}>
          {!!view.example&&<><View style={styles.tryHead}><Txt style={[styles.kicker,{color:c.accent}]}>SAY:</Txt>
            {!!view.gain&&<View style={[styles.gain,{backgroundColor:c.accentSoft}]}><Txt style={[styles.gainText,{color:c.accent}]}>{`+${view.gain} pts`}</Txt></View>}</View>
            <Txt verbatim style={[styles.example,{color:c.text}]}>{`“${unquote(view.example)}”`}</Txt>
            <View style={[styles.detailSplit,{backgroundColor:c.accent}]}/></>}
          <Txt style={[styles.kicker,{color:c.accent}]}>TRY:</Txt>
          <View style={styles.bullets}>{view.steps.map((t,i)=><Bullet key={i} dot={c.accent}><Txt verbatim style={[styles.step,{color:c.text}]}>{t}</Txt></Bullet>)}</View>
        </View>
      </Animated.ScrollView>
      </GestureDetector>
      <HintRow hints={[{icon:'h-dn',text:'Close',nudge:'down',onPress:()=>onClose()}]}/>
    </Animated.View>
  </GestureDetector>
  </WaterOverlay>;
}

function scoreQuote(advice:ScoreAdvice){
  const speech=scoreAudioEvidence(advice.evidence).find(ref=>ref.kind==='speech');
  return speech?{quote:speech.quote,start_ms:speech.start_ms}:null;
}

function headline(f:Finding){
  if(f.category==='timing')return 'Trim this slide';
  if(f.category==='fillers')return 'Fewer filler words';
  if(f.category==='audience')return 'Clearer for your audience';
  if(f.category==='graph')return 'Explain the visual';
  if(f.category==='delivery')return 'Stronger delivery here';
  if(f.category==='repetition')return 'Same point twice';
  return 'Add the missing point';
}
// OpenAI Codex, 2026-11-20: classify existing rubric/finding IDs without another model call.
const CATEGORY:Record<string,string>={
  essential_coverage:'Coverage',explanation_depth:'Explanation',clarity_relevance:'Clarity',
  structure:'Structure',coherence:'Flow',audience_suitability:'Audience',delivery:'Delivery',
  opening_hook:'Opening',opening_orientation:'Opening',opening_clarity:'Opening',
  closing_synthesis:'Ending',closing_takeaway:'Ending',closing_end:'Ending',
  timing:'Timing',fillers:'Fillers',audience:'Audience',graph:'Visuals',repetition:'Repetition',
};
function categoryLabel(category:string|null){return category?CATEGORY[category]??'Feedback':'Overall';}
const styles=StyleSheet.create({
  flex:{flex:1},
  region1:{position:'absolute',left:24,right:24,borderRadius:28,borderWidth:1,paddingTop:16,paddingHorizontal:20,paddingBottom:12,overflow:'hidden'},
  region1Compact:{paddingTop:14,paddingBottom:10},
  topCopy:{flex:1,minHeight:0,overflow:'hidden',marginBottom:4},
  region2:{position:'absolute',left:24,right:24,borderRadius:28,borderWidth:1.5,overflow:'hidden'},
  chipRow:{height:30,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
  chipRowCompact:{height:28},
  chip:{flexShrink:1,minHeight:30,borderRadius:15,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:7},chipCompact:{minHeight:28},chipText:{flexShrink:1,fontFamily:F.semibold,fontSize:14},
  count:{fontFamily:F.semibold,fontSize:13.5,fontVariant:['tabular-nums']},
  headline:{marginTop:8,fontFamily:F.display,fontSize:26,lineHeight:32,letterSpacing:-.3},
  headlineCompact:{marginTop:6},
  bullets:{marginTop:4,gap:6},bulletsCompact:{marginTop:2,gap:4},bullet:{flexDirection:'row',alignItems:'flex-start',gap:10},dotMark:{width:5,height:5,borderRadius:3,marginTop:7.5},
  why:{fontFamily:F.medium,fontSize:15,lineHeight:20},
  said:{borderRadius:18,paddingHorizontal:14,paddingVertical:10},saidCompact:{paddingVertical:8},saidHead:{height:18,flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:6},saidHeadCompact:{marginBottom:4},
  categoryRow:{height:20,marginTop:4,alignItems:'flex-end',justifyContent:'center'},categoryRowCompact:{height:18,marginTop:2},categoryTag:{minHeight:16,paddingHorizontal:8,borderRadius:10,justifyContent:'center'},categoryTagText:{fontFamily:F.semibold,fontSize:11.5,includeFontPadding:false},
  kicker:{fontFamily:F.bold,fontSize:13.5,letterSpacing:1.1},orderNote:{fontFamily:F.semibold,fontSize:13,lineHeight:18,marginBottom:6},quote:{fontFamily:F.medium,fontSize:16,lineHeight:22},
  play:{flexDirection:'row',alignItems:'center',gap:6},playText:{fontFamily:F.semibold,fontSize:13.5,fontVariant:['tabular-nums']},
  half:{position:'absolute',left:16,right:16,overflow:'hidden'},tryHead:{height:20,flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:4},
  stepList:{flex:1,gap:STEP_GAP,overflow:'hidden'},
  // Build 102 (John): the pill is a View, so the text is centred and a larger system font cannot clip descenders.
  gain:{paddingHorizontal:9,paddingVertical:3,borderRadius:999,alignItems:'center',justifyContent:'center'},
  gainText:{fontFamily:F.bold,fontSize:13,includeFontPadding:false,textAlignVertical:'center'},
  example:{fontFamily:F.semibold,fontSize:18,lineHeight:24},step:{fontFamily:F.medium,fontSize:15,lineHeight:20},
  split:{position:'absolute',left:16,right:16,height:1,opacity:.35},
  measure:{position:'absolute',left:0,right:0,top:0,opacity:0},
  empty:{position:'absolute',left:24,right:24,minHeight:140,borderRadius:28,borderWidth:1,padding:20,gap:12,justifyContent:'center'},
  dots:{position:'absolute',left:0,right:0,bottom:86,flexDirection:'row',justifyContent:'center',gap:6},
  detail:{zIndex:20,overflow:'hidden'},detailBody:{paddingTop:46,paddingHorizontal:24,paddingBottom:96},detailBlock:{marginTop:16},
  detailTry:{borderRadius:24,borderWidth:1.5,padding:16},detailSplit:{height:1,opacity:.35,marginVertical:14},
});
