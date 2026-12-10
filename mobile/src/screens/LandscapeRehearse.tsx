// Full-screen (landscape) Rehearse — "bottom dock" layout. Drop-in replacement for the inline
// LandscapeRehearse in RehearseScreen.tsx: same props, same behaviour, tidier layout.
//  · Nothing sits in the middle of the slide. One bottom row (the dock): timer + pace on the left,
//    record in the middle, 5/18 · Cues · exit on the right; the slide progress bar sits just above it.
//  · Arrows stay at the side walls. One exit (bottom-right). No top shading.
//  · The ring round record only shows for the 3-2-1 and hold-to-redo-all (the progress bar already shows run progress).
//  · Cues open: the slide shrinks left; prev · record · next line up under it; timer and 5/18 sit above it.
//  · While recording, every control hides after 3 s (tap the slide to show them); a red-dot timer and a thin
//    progress line stay.
// Spec: FULLSCREEN_DOCK_SPEC.md. Reference renders: png/.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useUiText } from '../design/language';
import { controlFeedback } from '../design/feedback';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Txt, useFrame, type FrameInfo } from '../design/frame';
import { REPORT_BUTTON, reportRightClearance } from '../design/reportLayout';
import { UIIcon } from '../design/icons';
import { MiniSlide } from '../design/SlideCard';
import { F } from '../design/tokens';
import { useTheme } from '../design/theme';
import { CueSkeleton } from '../design/motion';
import { Chip, Dialog, RecordButton, RecordRing, type RecordGlyph } from '../design/ui';
import { paceChip } from '../domain/analysis';
import { fmt } from '../domain/format';
import type { DeckModel } from '../features/presentations/useDeckModel';
import { cueState, type ProfileState } from '../features/presentations/slideProfiles';
import { landscapeSlideRect, type SlideRect } from './slideRotation';

// Structural types so this file needs nothing private from RehearseScreen.tsx; its LiveStore and Phase fit them.
type LiveSnapshot = { E: number; recStart: number };
type LiveSource = { get(): LiveSnapshot; subscribe(f: () => void): () => void };

const REC = 56;          // record button in the dock: the 84 dp RecordButton drawn at 2/3
const REC_SCALE = REC / 84;
const ARROW = 48;        // side-wall arrows (unchanged size)
const DOCK_PAD = 12;     // dock row sits this far above the bottom safe area
const BAR_GAP = 10;      // progress bar sits this far above the dock row
const BAR_H = 6;
const SHADE_H = 140;     // the only shading, under the dock
const READOUT_H = 30;
const PANEL_PAD = 20;
const EDGE_GAP = 16;
const PROGRESS = { current: '#D485FC', recorded: '#F1F2F4', pending: '#AEB4BC', outline: '#20242A' };

function BottomShade() {
  return <Svg pointerEvents="none" width="100%" height={SHADE_H} style={styles.shade}>
    <Defs><LinearGradient id="olDockShade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#000000" stopOpacity={0} /><Stop offset="1" stopColor="#000000" stopOpacity={0.74} /></LinearGradient></Defs>
    <Rect x={0} y={0} width="100%" height={SHADE_H} fill="url(#olDockShade)" />
  </Svg>;
}
function ExitIcon() {
  // Exit full screen: four corners pointing in.
  return <Svg width={24} height={24} viewBox="0 0 24 24" accessible={false}>
    <Path d="M9 4v5H4 M15 4v5h5 M9 20v-5H4 M15 20v-5h5" fill="none" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}

export function LandscapeRehearse({model,live,slide,phase,glyph,btnLabel,recording,take:_take,disabled,navigationFrozen,onRecord,onRecordDown,onRecordUp,onExit,onPrevious,onNext,cueState:profile,cueBusy,cueStatus,cueRefreshing,cueRefreshDisabled,onRefreshCues,redoAsk,onConfirmRedo,onCancelRedo,ringProgress,ringVisible,externalCorners=false,cues:controlledCues,onCuesChange,rotationFade,preparingFrame,onPreviewSettled}:{
  model:DeckModel;live:LiveSource;slide:number;phase:string;glyph:RecordGlyph;btnLabel:string;recording:boolean;take:boolean;disabled:boolean;navigationFrozen:boolean;
  onRecord:()=>void;onRecordDown:()=>void;onRecordUp:()=>void;onExit:(preview:SlideRect)=>void;onPrevious:()=>void;onNext:()=>void;
  cueState:ProfileState|null;cueBusy:boolean;cueStatus?:string;cueRefreshing:boolean;cueRefreshDisabled:boolean;onRefreshCues:()=>void;redoAsk:false|'slide'|'all';onConfirmRedo:()=>void;onCancelRedo:()=>void;
  ringProgress:SharedValue<number>;ringVisible:SharedValue<number>;externalCorners?:boolean;cues?:boolean;onCuesChange?:(open:boolean)=>void;rotationFade?:SharedValue<number>;
  preparingFrame?:FrameInfo;onPreviewSettled:(uri:string)=>void;
}){
  const ui=useUiText();
  const {c}=useTheme();
  const currentFrame=useFrame();
  const frame=preparingFrame??currentFrame;
  const {width,height}=frame;
  const portraitInsets=useSafeAreaInsets();
  // Use device insets directly when the window already has landscape dimensions.
  const safe = frame.rotatedPortrait === false ? portraitInsets : {
    left: portraitInsets.top, right: portraitInsets.bottom, top: portraitInsets.right, bottom: portraitInsets.left,
  };
  const horizontalMargin = frame.rotatedPortrait === false ? frame.left : frame.top;
  const verticalMargin = frame.rotatedPortrait === false ? frame.top : frame.left;
  const insets = {
    left: Math.max(0, safe.left - horizontalMargin) / frame.s,
    right: Math.max(0, safe.right - horizontalMargin) / frame.s,
    top: Math.max(0, safe.top - verticalMargin) / frame.s,
    bottom: Math.max(0, safe.bottom - verticalMargin) / frame.s,
  };
  const [controls,setControls]=useState(true),[localCues,setLocalCues]=useState(false);
  const cues=controlledCues??localCues;
  const setCues=(value:boolean)=>{
    if (value === cues) return;
    controlFeedback(value ? 'sheetOpen' : 'sheetClose');
    setLocalCues(value);
    onCuesChange?.(value);
    setControls(true);
  };
  const liveValue=useSyncExternalStore(live.subscribe,live.get);
  useEffect(()=>{
    if(preparingFrame||!recording||cues||!controls)return;
    const timer=setTimeout(()=>setControls(false),3000);
    return()=>clearTimeout(timer);
  },[preparingFrame,recording,slide,cues,controls]);
  const canToggleControls=!cues&&(phase==='idle'||recording);
  const controlsVisible=controls||!canToggleControls;
  const previousDisabled=slide===0||navigationFrozen;
  const nextDisabled=slide>=model.n-1||navigationFrozen;
  const controlsOpacity=useSharedValue(controlsVisible?1:0);
  const controlsMotion=useAnimatedStyle(()=>({opacity:controlsOpacity.value}));
  useEffect(()=>{controlsOpacity.set(withTiming(controlsVisible?1:0,{duration:300,easing:Easing.inOut(Easing.quad)}));},[controlsOpacity,controlsVisible]);
  const must=cueState(profile,slide,'must_cover'),deeper=cueState(profile,slide,'go_deeper');
  const cuePanelWidth = Math.min(width * 0.48, Math.min(width * 0.43, 390) + insets.right);
  const cueHeadingTop = insets.top + REPORT_BUTTON.gap / frame.s;
  const cueHeadingHeight = REPORT_BUTTON.height / frame.s;
  const cueHeadingRight = reportRightClearance(frame.s) - PANEL_PAD;
  const cueProgress=useSharedValue(cues?1:0);
  useEffect(()=>{cueProgress.set(withTiming(cues?1:0,{duration:240,easing:Easing.out(Easing.cubic)}));},[cueProgress,cues]);

  // ── Layout (design units of the rotated frame) ──
  const rowTop = height - insets.bottom - DOCK_PAD - REC;
  const barTop = rowTop - BAR_GAP - BAR_H;
  const topRow = insets.top + 12;
  const sideLeft = insets.left + EDGE_GAP;
  const sideRight = insets.right + EDGE_GAP;
  const {left:cardLeft,top:cardTop,width:cardWidth,height:cardHeight}=landscapeSlideRect(width,height);
  const areaRight = width - cuePanelWidth - EDGE_GAP;
  const openWidth = Math.max(1, areaRight - sideLeft);
  const controlCenter = sideLeft + openWidth / 2;
  const openCardTop = topRow + READOUT_H + 6;
  const openCardWidth = Math.min(openWidth, Math.max(1, barTop - 10 - openCardTop) * 16 / 9);
  const openCardLeft = controlCenter - openCardWidth / 2;
  const openCardHeight = openCardWidth * 9 / 16;
  const exit = () => {
    const progress = cueProgress.get();
    onExit({left:cardLeft+(openCardLeft-cardLeft)*progress,top:cardTop+(openCardTop-cardTop)*progress,
      width:cardWidth+(openCardWidth-cardWidth)*progress,height:cardHeight+(openCardHeight-cardHeight)*progress});
  };
  const recLeft = (width - REC) / 2;
  const arrowTop = cardTop + (cardHeight - ARROW) / 2;
  const openArrowTop = rowTop + (REC - ARROW) / 2;
  const arrowOffset = Math.min(108, openWidth * 0.23);
  const previousLeft = insets.left + 8;
  const nextLeft = width - insets.right - 8 - ARROW;
  const barWidth = Math.max(1, width - sideLeft - sideRight);
  const readoutTop = rowTop + (REC - READOUT_H) / 2;
  const progressGap = Math.min(3, barWidth / (Math.max(1, model.n) * 3));

  // Move the preview as one image while the drawer opens. Keep the PDF thumbnail
  // and the progress segments at their original layout sizes during the motion.
  const slideMotion=useAnimatedStyle(()=>({opacity:Math.max(0,1-(rotationFade?.value??0)/0.1),transform:[
    {translateX:(openCardLeft-cardLeft+(openCardWidth-cardWidth)/2)*cueProgress.value},
    {translateY:(openCardTop-cardTop+(openCardHeight-cardHeight)/2)*cueProgress.value},
    {scale:1+(openCardWidth/cardWidth-1)*cueProgress.value},
  ]}));
  const prevMotion=useAnimatedStyle(()=>({transform:[
    {translateX:(controlCenter-arrowOffset-ARROW/2-previousLeft)*cueProgress.value},
    {translateY:(openArrowTop-arrowTop)*cueProgress.value},
  ]}));
  const nextMotion=useAnimatedStyle(()=>({transform:[
    {translateX:(controlCenter+arrowOffset-ARROW/2-nextLeft)*cueProgress.value},
    {translateY:(openArrowTop-arrowTop)*cueProgress.value},
  ]}));
  const barMotion=useAnimatedStyle(()=>({transform:[
    {translateX:((openWidth-barWidth)/2)*cueProgress.value},
    {scaleX:1+(openWidth/barWidth-1)*cueProgress.value},
  ]}));
  const recordMotion=useAnimatedStyle(()=>({transform:[{translateX:(controlCenter-width/2)*cueProgress.value}]}));
  const readoutMotion=useAnimatedStyle(()=>({transform:[
    {translateY:(topRow-readoutTop)*cueProgress.value},
  ]}));
  const cueCountMotion=useAnimatedStyle(()=>({opacity:cueProgress.value}));
  const dockMotion=useAnimatedStyle(()=>({opacity:1-cueProgress.value}));
  const cueDockMotion=useAnimatedStyle(()=>({opacity:cueProgress.value}));
  const cuePanelMotion=useAnimatedStyle(()=>({opacity:cueProgress.value,transform:[{translateX:cuePanelWidth*(1-cueProgress.value)}]}));
  const pace=recording?paceChip(liveValue.E,slide,liveValue.recStart,model.deck.targets):null;
  const count=`${slide+1}/${model.n}`;
  const segments=preparingFrame?null:model.times.map((seconds,i)=><View key={i}
    style={[styles.segment,{backgroundColor:i===slide?PROGRESS.current:seconds>0?PROGRESS.recorded:PROGRESS.pending}]}/>);
  const page=model.deck.pages[slide];
  const panelText=(items:ReturnType<typeof cueState>)=>items.cues.slice(0,4);


  return <View style={[StyleSheet.absoluteFill,{backgroundColor:'#000000',opacity:preparingFrame?0:undefined}]}
    pointerEvents={preparingFrame?'none':'auto'} accessibilityElementsHidden={!!preparingFrame}
    importantForAccessibility={preparingFrame?'no-hide-descendants':'auto'}>
    {!preparingFrame&&<StatusBar hidden />}
    <Animated.View testID="landscape-slide" style={[{position:'absolute',left:cardLeft,top:cardTop,width:cardWidth,height:cardHeight},slideMotion]}>
      <Pressable android_disableSound accessibilityRole="button" accessibilityLabel={ui("Show or hide rehearsal controls")} disabled={!canToggleControls}
        onPress={()=>{
          if (!canToggleControls) return;
          controlFeedback(controls ? 'tickDown' : 'softTick', controls ? 'toggle-off' : 'toggle-on');
          setControls(!controls);
        }}
        style={[StyleSheet.absoluteFill,{overflow:'hidden',borderRadius:6}]}>
        <MiniSlide hue={model.deck.hue} page={page} title={model.deck.slides[slide]?.title??''}
          width={cardWidth} height={cardHeight} radius={6} keepPdfWhileLoading
          onImageSettled={page ? () => onPreviewSettled(page.uri) : undefined}/>
      </Pressable>
    </Animated.View>

    {!preparingFrame&&<><Animated.View testID="landscape-controls" pointerEvents={controlsVisible?'box-none':'none'} accessibilityElementsHidden={!controlsVisible}
      importantForAccessibility={controlsVisible?'auto':'no-hide-descendants'} style={[StyleSheet.absoluteFill,controlsMotion]}>
      <Animated.View style={[StyleSheet.absoluteFill,dockMotion]} pointerEvents="none"><BottomShade/></Animated.View>
      {/* Arrows: side walls; with cues open they flank record under the slide. */}
      <Animated.View pointerEvents="box-none" style={[styles.arrowAnchor,{left:previousLeft,top:arrowTop},prevMotion]}>
        <Pressable android_disableSound accessibilityRole="button" accessibilityLabel={ui("Previous slide")} disabled={previousDisabled} onPress={onPrevious}
          style={[styles.arrow,{backgroundColor:c.glass,opacity:previousDisabled?0.35:1}]}><Txt style={styles.arrowText}>‹</Txt></Pressable>
      </Animated.View>
      <Animated.View pointerEvents="box-none" style={[styles.arrowAnchor,{right:insets.right+8,top:arrowTop},nextMotion]}>
        <Pressable android_disableSound accessibilityRole="button" accessibilityLabel={ui("Next slide")} disabled={nextDisabled} onPress={onNext}
          style={[styles.arrow,{backgroundColor:c.glass,opacity:nextDisabled?0.35:1}]}><Txt style={styles.arrowText}>›</Txt></Pressable>
      </Animated.View>

      {/* Progress bar just above the dock. */}
      <Animated.View pointerEvents="none" style={[styles.progress,{top:barTop,left:sideLeft,width:barWidth,gap:progressGap},barMotion]}>{segments}</Animated.View>

      {/* Ring only for the 3-2-1 and hold-to-redo-all. */}
      <Animated.View testID="landscape-record-dock" pointerEvents="box-none" style={[StyleSheet.absoluteFill,recordMotion]}>
        {!recording&&<RecordRing progress={ringProgress} visible={ringVisible} size={REC+20} style={{position:'absolute',left:recLeft-10,top:rowTop-10}}/>}
        <RecordButton glyph={glyph} label={btnLabel} onPress={()=>{if(!recording)setControls(true);onRecord();}} onPressIn={onRecordDown} onPressOut={onRecordUp} disabled={disabled}
          style={{position:'absolute',left:recLeft-(84-REC)/2,top:rowTop-(84-REC)/2,width:84,height:84,borderRadius:42,transform:[{scale:REC_SCALE}]}}/>
      </Animated.View>

      {/* Timer + pace: left of the dock, or above the slide when cues are open. */}
      <Animated.View pointerEvents="none" style={[styles.readout,{left:sideLeft,top:readoutTop},readoutMotion]}>
        <Txt style={styles.elapsed}>{`${fmt(liveValue.E)} / ${fmt(model.deck.target)}`}</Txt>
        {pace&&<Chip chip={pace} size={14}/>}
        <Animated.View importantForAccessibility={cues?'auto':'no-hide-descendants'} style={cueCountMotion}>
          <Txt numberOfLines={1} style={styles.count}>{count}</Txt>
        </Animated.View>
      </Animated.View>

      {/* The alternate layouts fade with the drawer while navigation keeps a single touchable dock. */}
      <Animated.View pointerEvents={cues?'box-none':'none'} accessibilityElementsHidden={!cues}
        importantForAccessibility={cues?'auto':'no-hide-descendants'} style={[StyleSheet.absoluteFill,cueDockMotion]}>
        {!externalCorners&&<Pressable android_disableSound accessibilityRole="button" accessibilityLabel={ui("Return to portrait rehearsal")} onPress={exit}
          style={[styles.iconButton,{left:areaRight-48,top:rowTop+(REC-48)/2}]}><ExitIcon/></Pressable>}
      </Animated.View>
      <Animated.View pointerEvents={cues?'none':'box-none'} accessibilityElementsHidden={cues}
        importantForAccessibility={cues?'no-hide-descendants':'auto'} style={[styles.dockRight,{right:sideRight,top:rowTop+(REC-48)/2},dockMotion]}>
        <Txt style={styles.count}>{count}</Txt>
        {!externalCorners&&<Pressable android_disableSound accessibilityRole="button" accessibilityLabel={ui("Open cue panel")} onPress={()=>setCues(true)} style={styles.cuesButton}>
          <Txt style={styles.cuesText}>Cues</Txt></Pressable>}
        {!externalCorners&&<Pressable android_disableSound accessibilityRole="button" accessibilityLabel={ui("Return to portrait rehearsal")} onPress={exit} style={styles.iconButtonInline}><ExitIcon/></Pressable>}
      </Animated.View>
    </Animated.View>

    {/* Controls hidden while recording: red-dot timer and a thin progress line. */}
    {!controlsVisible&&recording&&<>
      <View style={[styles.recordingPill,{left:Math.max(sideLeft,cardLeft)+8,top:insets.top+12}]}><View style={styles.redDot}/><Txt style={styles.pillTime}>{fmt(liveValue.E)}</Txt></View>
      <View pointerEvents="none" style={[styles.thinProgress,{bottom:insets.bottom,left:sideLeft,right:sideRight,gap:Math.min(2,progressGap)}]}>{segments}</View>
    </>}

    <Animated.View testID="landscape-cue-panel" pointerEvents={cues?'auto':'none'}
      accessibilityElementsHidden={!cues} importantForAccessibility={cues?'auto':'no-hide-descendants'}
      style={[styles.cuePanel,{width:cuePanelWidth,paddingTop:cueHeadingTop,paddingBottom:insets.bottom+12,paddingRight:insets.right+PANEL_PAD,backgroundColor:c.dialog,borderColor:c.hair},cuePanelMotion]}>
      <View testID="landscape-cue-heading" style={[styles.cueHeading, { minHeight: cueHeadingHeight, marginRight: cueHeadingRight }]}>
        <Txt numberOfLines={2} style={[styles.cueTitle,{color:c.text}]}>{`Slide ${slide+1} cues`}</Txt>
        <Pressable android_disableSound accessibilityRole="button" accessibilityLabel={ui("Close cues")}
          onPress={()=>setCues(false)} style={[styles.cueClose, { width: REPORT_BUTTON.width / frame.s, height: cueHeadingHeight }]}>
          <Txt style={{color:c.text,fontSize:27,lineHeight:30}}>×</Txt>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.cueContent}>
        <View style={{gap:8}}><Txt style={[styles.cueKind,{color:c.accent}]}>MUST COVER</Txt>
          {panelText(must).map((cue,i)=><View key={i} style={styles.cueRow}><View style={[styles.cueBullet,{backgroundColor:c.accent}]}/><View style={{flex:1,gap:4}}><Txt verbatim style={[styles.cueStrong,{color:c.text}]}>{cue.text}</Txt>{'information_needed' in cue&&!!cue.information_needed&&<Txt verbatim style={[styles.cueText,{color:c.secondary}]}>{cue.information_needed}</Txt>}</View></View>)}
          {!must.cues.length&&<Txt style={[styles.cueText,{color:c.secondary}]}>{cueStatus || (cueBusy ? 'Cues are on the way' : must.message || 'No cues yet')}</Txt>}{!must.cues.length && cueBusy && !cueStatus && <CueSkeleton color={c.muted}/>}</View>
        <View style={{gap:8}}><Txt style={[styles.cueKind,{color:c.secondary}]}>FURTHER INSIGHT</Txt>
          {panelText(deeper).map((cue,i)=><View key={i} style={styles.cueRow}><View style={[styles.cueBullet,{backgroundColor:c.secondary}]}/><View style={{flex:1,gap:4}}><Txt verbatim style={[styles.cueStrong,{color:c.text}]}>{cue.text}</Txt>{'information_needed' in cue&&!!cue.information_needed&&<Txt verbatim style={[styles.cueText,{color:c.secondary}]}>{cue.information_needed}</Txt>}</View></View>)}
          {!deeper.cues.length&&<Txt style={[styles.cueText,{color:c.secondary}]}>{cueStatus || (cueBusy ? 'Cues are on the way' : deeper.message || 'No further cues yet')}</Txt>}{!deeper.cues.length && cueBusy && !cueStatus && <CueSkeleton color={c.muted}/>}</View>
      </ScrollView>
      <Pressable android_disableSound accessibilityRole="button" accessibilityLabel={ui('Refresh cues')}
        accessibilityState={{ disabled: cueRefreshDisabled, busy: cueRefreshing }}
        disabled={cueRefreshDisabled} onPress={onRefreshCues}
        style={({ pressed }) => [styles.refresh, { borderColor: c.hair, backgroundColor: c.glass,
          opacity: cueRefreshDisabled || pressed ? 0.6 : 1 }]}>
        <UIIcon name="i-loop" size={18} color={c.text} />
        <Txt style={[styles.refreshText, { color: c.text }]}>{cueRefreshing ? 'Refreshing…' : 'Refresh cues'}</Txt>
      </Pressable>
    </Animated.View>
    {/* OpenAI Codex, 2026-11-23: use Dialog's existing centered landscape width. */}
    {redoAsk&&<Dialog placement="sheet" title={redoAsk==='all'?'Redo all slides?':`Redo slide ${slide+1}?`}
      body={redoAsk==='all'?'Your current take stays, so you can compare and keep either one.':'Your old take stays, so you can compare.'}
      confirm={redoAsk==='all'?'Redo all':`Redo slide ${slide+1}`} onConfirm={onConfirmRedo} onCancel={onCancelRedo} />}</>}
  </View>;
}

const styles=StyleSheet.create({
  shade:{position:'absolute',left:0,right:0,bottom:0},
  arrowAnchor:{position:'absolute',width:ARROW,height:ARROW},
  arrow:{flex:1,borderRadius:ARROW/2,alignItems:'center',justifyContent:'center'},
  arrowText:{fontFamily:F.medium,fontSize:38,lineHeight:42,color:'#FFFFFF'},
  progress:{position:'absolute',height:BAR_H,flexDirection:'row'},
  segment:{flex:1,borderRadius:3,borderTopWidth:1,borderBottomWidth:1,borderColor:PROGRESS.outline},
  readout:{position:'absolute',height:READOUT_H,flexDirection:'row',alignItems:'center',gap:8},
  elapsed:{fontFamily:F.display,fontSize:16,color:'#FFFFFF',fontVariant:['tabular-nums']},
  count:{fontFamily:F.semibold,fontSize:15,color:'rgba(255,255,255,0.9)',fontVariant:['tabular-nums']},
  dockRight:{position:'absolute',height:48,flexDirection:'row',alignItems:'center',gap:8},
  cuesButton:{height:44,minWidth:62,paddingHorizontal:12,borderRadius:22,alignItems:'center',justifyContent:'center',
    backgroundColor:'rgba(255,255,255,0.16)',borderWidth:1,borderColor:'rgba(255,255,255,0.22)'},
  cuesText:{color:'#FFFFFF',fontFamily:F.semibold,fontSize:14.5},
  iconButton:{position:'absolute',width:48,height:48,alignItems:'center',justifyContent:'center'},
  iconButtonInline:{width:48,height:48,alignItems:'center',justifyContent:'center'},
  recordingPill:{position:'absolute',height:34,paddingHorizontal:12,borderRadius:17,backgroundColor:'rgba(0,0,0,0.58)',flexDirection:'row',alignItems:'center',gap:8},
  redDot:{width:9,height:9,borderRadius:5,backgroundColor:'#E0414B'},
  pillTime:{fontFamily:F.semibold,fontSize:16,color:'#FFFFFF',fontVariant:['tabular-nums']},
  thinProgress:{position:'absolute',height:4,flexDirection:'row'},
  cuePanel:{position:'absolute',right:0,top:0,bottom:0,paddingLeft:PANEL_PAD,borderLeftWidth:1},
  cueHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,marginBottom:8},
  cueTitle:{fontFamily:F.display,fontSize:18,lineHeight:24,flex:1,minWidth:0},
  cueContent:{gap:18,paddingBottom:12},
  cueClose:{alignSelf:'flex-start',alignItems:'center',justifyContent:'center'},
  cueKind:{fontFamily:F.bold,fontSize:13.5,letterSpacing:0.7},
  cueRow:{flexDirection:'row',alignItems:'flex-start',gap:12},
  cueBullet:{width:8,height:8,borderRadius:4,marginTop:7},
  cueStrong:{fontFamily:F.semibold,fontSize:15.5,lineHeight:21},
  cueText:{fontFamily:F.medium,fontSize:14.5,lineHeight:20},
  refresh:{minHeight:44,marginTop:8,paddingHorizontal:12,borderRadius:12,borderWidth:1,
    flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},
  refreshText:{fontFamily:F.semibold,fontSize:14,flexShrink:1},
});
