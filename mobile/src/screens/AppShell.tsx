import { IncrementalCaptureHost } from '../features/recording/IncrementalCaptureHost';
import { SelectedPreparationHost } from '../features/localization/SelectedPreparationHost';
// Scribe migration: OpenAI Codex, Iteration 2 (2026-10-16); see active collaboration log.
// AI-generated/modified with Claude (Anthropic), Iteration 2 (2026-10-14).
// OpenAI Codex light-mode ambient: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-081
// Attribution: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-043
// OpenAI Codex follow-up: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-047
// OutLoud redesign: one stage for every screen, as in the design prototype.
// The ambient glow and the Home carousel persist across screens so Upload can blur
// the carousel behind it.
// OpenAI Codex immediate navigation: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-111
// OpenAI Codex landscape follow-up: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-053
// OpenAI Codex portrait-only correction: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-080
// OpenAI Codex faster presentation exit: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-112
// OpenAI Codex continuous Home glow and responsive navigation: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-114
// OpenAI Codex stationary forward page fades: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-120
// OpenAI Codex Full review routing: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-122
// OpenAI Codex stable import hue: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-123
import { memo, startTransition, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ContextType } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { pageChangeSound } from '../design/feedback';
import Animated, { Easing, FadeIn, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Frame, MotionActiveContext, Txt, useFrameLayout } from '../design/frame';
// Claude (Anthropic), 2026-12-05 (Jaewon's water drop, PR #76; Build 102 port): review pages open and close with the Motion
// Lab's Water drop (design/WaterLayer.tsx). A closed page stays on top while it shrinks back into its origin; a back drag
// or an upward pull moves it while the finger is down.
import { flickFactor, PageMotionContext, PageOriginContext, releaseVelocity, takeOrigin, TouchTracker, trackedSwipe, UnderlayShade, usePageMotion, useUnderlayDepth } from '../design/pageMotion';
import { BackDragContext, isClosingPage } from '../design/pageClosing';
import type { WaterControl } from '../design/WaterLayer';
import { backLength, fallbackOrigin } from '../design/waterDrop';
import { getHintOrigin } from '../design/hintOrigins';
import { WaterPage } from './waterPage';
import { lazyQaPull } from './qaPullControl';
import { ReportProblemButton } from '../design/ReportProblemButton';
import { ReportViewContext } from '../design/reportView';
import { FRAME_H, FRAME_W } from '../design/tokens';
import type { ReportLocation } from '../services/bugReport';
import { STORE_MODE } from '../services/apiConfig';
import { dismissBudgetNotice, getBudgetNotice, subscribeBudget } from '../services/storeBudget';
import { useTheme } from '../design/theme';
import { LanguageSweepHost } from '../design/LanguageToggle';
import { ThemeFloodHost } from '../design/ThemeFlood';
import { Dialog, GlowLayer } from '../design/ui';
import { carouselGlowWeight, UPLOAD_TO_REHEARSAL_MS } from '../domain/gestures';
import { uploadGlowReturn } from './homeGeometry';
import type { HueName } from '../domain/hues';
import { runAttemptIds } from '../domain/run';
import { AnalysisHost, stageOf, usePlaybackIds, useWorkers } from '../features/rehearsal/analysis';
import { DefaultRequirementsHost } from '../features/presentations/DefaultRequirementsHost';
import { InitialQaHost } from '../features/qa/InitialQaHost';
import { InitialFeedbackHost } from '../features/feedback/InitialFeedbackHost';
// Claude Code, prompted by Seoyeon (2026-11-15): starts feedback v3 right after transcription.
import { FeedbackV3Host } from '../features/feedback/FeedbackV3Host';
import { InitialPresentationScoreHost } from '../features/feedback/InitialPresentationScoreHost';
import { CoachHost, useCoaches } from '../features/rehearsal/coaching';
import { getDeckState, loadPresentations, nextHue, useStore, visibleDecks } from '../features/presentations/store';
import { HomeScreen } from './HomeScreen';
import { UploadScreen } from './UploadScreen';
import { RehearseScreen } from './RehearseScreen';
import { ReviewScreen } from './ReviewScreen';
import { ListenBackKaraokeScreen } from './ListenBackKaraokeScreen';
import { OverviewScreen } from './OverviewScreen';
import { CompareScreen } from './CompareScreen';
import { QAScreen } from './QAScreen';
import { WaitScreen } from './WaitScreen';
import { FeedbackScreen } from './FeedbackScreen';
import { HomeContext, ShellContext, type Go, type HomeShared, type NavState, type QaPull, type RehearsalFrameMode } from './shared';

export function AppShell() {
  const { c } = useTheme();
  const [frontDeck, setFrontDeck] = useState<string | null>(null);
  const [stack, setStack] = useState<{ layers: NavState[]; epoch: number }>({
    layers: [{ screen: 'home', nav: null, deckId: null, slide: 0, sel: 0, from: null, visit: 0 }],
    epoch: 0,
  });
  const { layers, epoch } = stack;
  const stackRef = useRef(stack);
  const visitRef = useRef(0);
  const reportView = useRef<ReportLocation | null>(null);
  const registerReportView = useCallback((location: ReportLocation) => {
    reportView.current = location;
    return () => { if (reportView.current === location) reportView.current = null; };
  }, []);
  const [retiredRehearse, setRetiredRehearse] = useState<NavState | null>(null);
  const [uploadUnderlay, setUploadUnderlay] = useState<NavState | null>(null);
  const [rehearsalFrameMode, setRehearsalFrameMode] = useState<RehearsalFrameMode>('portrait');
  const [uploadLook, setUploadLook] = useState<{ hue: HueName; order: number } | null>(null);
  const [readingPdf, setReadingPdf] = useState(false);
  const p = useSharedValue(0), vy = useSharedValue(0), gap = useSharedValue(0), hold = useSharedValue(0);
  const uploadBlur = useSharedValue(0), analyzing = useSharedValue(0), setup = useSharedValue(0);
  const uploadReturn = useSharedValue(0);
  const press = useSharedValue(1), picker = useSharedValue(0);
  const titleReturn = useSharedValue(1);
  const footerExit = useSharedValue({ epoch: -1, progress: 0 });
  const reducedMotion = useReducedMotion();
  const pageMotion = usePageMotion();
  const { info: frameInfo } = useFrameLayout(false);
  const pageHeight = frameInfo.compact ? 760 : FRAME_H;
  const under = useUnderlayDepth(pageMotion, pageHeight);
  const dragVisit = useSharedValue(-1), dragX = useSharedValue(0);
  const backDrag = useMemo(() => ({ visit: dragVisit, x: dragX }), [dragVisit, dragX]);
  // Each Water drop page registers its motion by visit, so the shell can close it or finish a pull.
  const water = useRef(new Map<number, WaterControl>());
  const registerWater = useCallback((visit: number, control: WaterControl | null) => {
    if (control) water.current.set(visit, control); else water.current.delete(visit);
  }, []);
  const [closing, setClosing] = useState<{ layer: NavState; key: number } | null>(null);
  const closeKey = useRef(0);
  // Audience Q&A while a finger is still raising it: mounted above the page, not yet navigated to. Its content mounts
  // in a transition, so the finger's first moves keep reaching the blob while Q&A renders.
  const [pulled, setPulled] = useState<NavState | null>(null);
  const [pulledContent, setPulledContent] = useState(-1);
  const pullDy = useSharedValue(0);
  const pageHeightRef = useRef(pageHeight);
  useEffect(() => { pageHeightRef.current = pageHeight; }, [pageHeight]);
  const uploadEntrance = useMemo(() => {
    if (!uploadUnderlay) return undefined;
    const finish = () => setUploadUnderlay(current => current === uploadUnderlay ? null : current);
    // Start on the native mount so the editor remains visible while Rehearsal first lays out.
    return FadeIn.duration(UPLOAD_TO_REHEARSAL_MS).easing(Easing.inOut(Easing.quad))
      .withCallback(() => { 'worklet'; runOnJS(finish)(); });
  }, [uploadUnderlay]);
  const home = useMemo<HomeShared>(() => ({
    p, vy, gap, hold, uploadBlur, uploadReturn, analyzing, setup, press, picker, titleReturn,
  }), [p, vy, gap, hold, uploadBlur, uploadReturn, analyzing, setup, press, picker, titleReturn]);
  const go: Go = useCallback((screen, patch) => {
    const { layers: previous, epoch: previousEpoch } = stackRef.current;
    const top = previous[previous.length - 1];
    if (screen === 'home') titleReturn.set(1);
    else if (screen === 'rehearse' || top.screen === 'rehearse') titleReturn.set(0);
    if (screen === 'upload' && top.screen !== 'upload') {
      setUploadLook({ hue: nextHue(), order: visibleDecks().length + 1 });
      setReadingPdf(false);
    }
    if (top.screen === 'rehearse' && screen === 'home') setRetiredRehearse(top);
    else setRetiredRehearse(null);
    const enteringFromUpload = top.screen === 'upload' && screen === 'rehearse';
    // Keep the saved editor visible only until the incoming Rehearsal frame covers it.
    setUploadUnderlay(enteringFromUpload && !reducedMotion ? top : null);
    const existing = previous.findLastIndex(layer => layer.screen === screen &&
      (screen === 'home' || layer.deckId === (patch?.deckId ?? top.deckId)));
    let next: NavState[];
    // Each navigation starts with the page beneath at rest; an arriving page sets its own depth.
    if (patch?.origin?.initialProgress === undefined) pageMotion.dir.set(0);
    // A faster flick moves the page faster (up to twice as fast) and plays the matching shorter sound.
    const speed = flickFactor();
    // A Water drop page plays its opening sound when its motion starts (waterPage.tsx), not here.
    const opensWater = existing < 0 && isClosingPage(screen);
    if (screen !== top.screen && !opensWater) pageChangeSound(existing >= 0 ? 'close' : 'open', speed);
    // Going back: the page being left shrinks back into its origin on top while the page underneath is already live.
    // It returns to where it opened from (a slide review: the tile of the slide it shows, which the review passes as
    // `origin`). A swipe hands the closing the finger's speed.
    const height = pageHeightRef.current;
    const leaving = existing >= 0 && previous[existing].screen !== top.screen && isWaterLayer(top) ? top : null;
    if (leaving) {
      const len = backLength(height, leaving.screen === 'qa');
      const v0 = trackedSwipe() ? -releaseVelocity().vy / len : 0;
      const closeOrigin = patch?.origin ? { ...patch.origin, water: true, color: patch.transitionColor ?? patch.origin.color ?? leaving.origin?.color } : leaving.origin;
      const key = ++closeKey.current;
      const control = water.current.get(leaving.visit);
      setClosing({ layer: { ...leaving, origin: closeOrigin }, key });
      if (control) control.animate(0, v0, { onDone: () => setClosing(current => current?.key === key ? null : current) });
      else setClosing(null);
    } else setClosing(null);
    if (existing >= 0) {
      // Returning reveals the mounted page underneath, including its local state. A page it returns from may name
      // where it closes into; that is not the returning page's own origin.
      const keep = previous[existing];
      next = [...previous.slice(0, existing), { ...keep, ...patch, screen, nav: null,
        origin: leaving || !patch?.origin ? keep.origin : { ...patch.origin, water: keep.origin?.water },
        swipeFrom: screen === 'review' ? patch?.swipeFrom : undefined }];
    } else {
      // A newly pushed page fades over its mounted underlay; returning to an existing page does not re-enter.
      const layer: NavState = { ...top, ...patch, screen, nav: 'fade', from: patch?.from ?? null,
        swipeFrom: screen === 'review' ? patch?.swipeFrom : undefined, visit: ++visitRef.current, origin: undefined };
      // Review pages open with the Water drop out of the control that was touched (its measured centre), or above the
      // hint row without a touch.
      if (opensWater) {
        const touch = patch?.origin ?? takeOrigin(height);
        const at = touch ?? { ...fallbackOrigin(height, FRAME_W), radius: 22 };
        layer.origin = { x: at.x, y: at.y, radius: at.radius, dir: 'center', v: 0, water: true,
          color: patch?.transitionColor ?? touch?.color, sound: speed };
      }
      // Import setup and resolved comparison must not sit behind their next page.
      next = enteringFromUpload || (top.screen === 'compare' && screen === 'review')
        ? [...previous.slice(0, -1), layer] : [...previous, layer];
    }
    if (screen === 'review' && patch?.sel !== undefined) {
      next = next.map(layer => layer.screen === 'rehearse' ? { ...layer, slide: patch.sel! } : layer);
    }
    // Keep the visible footer's progress until React commits this navigation.
    const updated = { layers: next, epoch: previousEpoch + 1 };
    stackRef.current = updated;
    if (leaving && trackedSwipe()) startTransition(() => setStack(updated));
    else setStack(updated);
  }, [pageMotion, reducedMotion, titleReturn]);
  // An upward swipe raises Audience Q&A under the finger. It is mounted above the page but only becomes the page when
  // the finger lets go past the lab's release rule; otherwise it shrinks back into the hint (see qaPullControl.ts).
  const pullCore = useMemo(() => lazyQaPull(() => ({
    top: () => stackRef.current.layers.at(-1)!,
    nextVisit: () => ++visitRef.current,
    height: () => pageHeightRef.current,
    control: visit => water.current.get(visit),
    setDy: dy => pullDy.set(dy),
    show: layer => {
      setPulled(layer);
      startTransition(() => setPulledContent(layer.visit));
    },
    commit: layer => {
      pageChangeSound('open', flickFactor());
      setRetiredRehearse(null);
      setClosing(null);
      const { layers: previous, epoch: previousEpoch } = stackRef.current;
      const updated = { layers: [...previous, layer], epoch: previousEpoch + 1 };
      stackRef.current = updated;
      setStack(updated);
      setPulled(null);
    },
    drop: visit => setPulled(current => current?.visit === visit ? null : current),
    defer: (run, ms) => { setTimeout(run, ms); },
  })), [pullDy]);
  // The pages' pull interface (distance up in points, speed up in points per ms) drives the Water drop pull. A finger
  // that rested for 80 ms before lifting lets go at speed 0, as in the lab.
  const lastPullMove = useRef(0);
  const qaPull = useMemo<QaPull>(() => ({
    busy: () => pullCore.busy(),
    update: (selection, distance) => {
      if (!pullCore.active()) {
        if (distance <= 0 || pullCore.busy()) return;
        const top = stackRef.current.layers.at(-1);
        if (!top || top.screen !== selection.from || top.deckId !== selection.deckId) return;
        const height = pageHeightRef.current;
        if (!pullCore.start(selection, getHintOrigin('Q&A') ?? { x: FRAME_W / 2, y: height - 40, radius: 22 })) return;
      }
      lastPullMove.current = Date.now();
      pullCore.move(-Math.max(0, distance));
    },
    release: (distance, velocity) => {
      if (!pullCore.active()) return false;
      const still = Date.now() - lastPullMove.current > 80;
      return pullCore.release(-Math.max(0, distance), still || !Number.isFinite(velocity) ? 0 : -velocity * 1000);
    },
    cancel: fingerStillDown => { if (fingerStillDown && pullCore.active()) pullCore.release(0, 0); },
  }), [pullCore]);
  useEffect(() => {
    void loadPresentations();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') void loadPresentations();
      else if (pullCore.active()) pullCore.release(0, 0);
    });
    return () => sub.remove();
  }, [pullCore]);
  const nav = layers[layers.length - 1];
  const ctx = useMemo(() => ({ go, nav, home, setRehearsalFrameMode }), [go, nav, home]);
  const homeCtx = useMemo(() => ({ go, home }), [go, home]);
  const s = nav.screen;
  const reportLocation = () => {
    const location = reportView.current;
    return location?.screen === s ? location : { screen: s };
  };
  const landscape = s === 'rehearse' && rehearsalFrameMode !== 'portrait';
  // Build 102 (John): the bug button is back in its portrait corner as soon as the slide starts turning upright.
  const reportReturning = s === 'rehearse' && rehearsalFrameMode === 'returning-to-portrait';
  useEffect(() => {
    if (s !== 'upload') uploadReturn.set(0);
  }, [s, uploadReturn]);
  useEffect(()=>{
    // Rehearsal chooses portrait or explicit landscape fullscreen itself. Keep
    // the shell from silently unlocking sensor-driven rotation underneath it.
    void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(()=>undefined);
  },[s]);
  useEffect(() => {
    if (s !== 'home' || !retiredRehearse) return;
    // Keep the moved PDF tree hidden until Home has painted, then release it.
    let nextFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      nextFrame = requestAnimationFrame(() => setRetiredRehearse(null));
    });
    return () => { cancelAnimationFrame(firstFrame); cancelAnimationFrame(nextFrame); };
  }, [s, retiredRehearse]);
  // In explicit landscape fullscreen the Home carousel must not show through
  // the safe-area gutters around Frame's scaled landscape canvas.
  // OpenAI Codex, 2026-11-19: Wait and Full Review fade down to Home, not through a stale intermediate page.
  const fullOverRehearse = s === 'full' && nav.from === 'rehearse';
  const fullOverHome = s === 'full' && !fullOverRehearse;
  const homeVisible = (layers.length <= 2 || s === 'wait' || fullOverHome) && !landscape && !uploadUnderlay;
  const homeMode = s === 'home' || s === 'upload' || (s === 'rehearse' && homeVisible) ? s : 'covered';
  // Keep the carousel ready for the back swipe without drawing through the resting presentation.
  const homeReveal = useAnimatedStyle(() => ({ opacity: homeMode === 'rehearse' && titleReturn.value <= 0 ? 0 : 1 }));
  const ambientMode = fullOverHome ? 'home' : homeMode;
  const background = ambientMode === 'covered' ? null : <Ambient screen={ambientMode} home={home} uploadHue={uploadLook?.hue ?? null} />;
  const visibleLayers = layers.slice(1);
  const entryUnderlay = s === 'wait' || fullOverHome ? null : layers.at(-2) ?? null;
  const reviewBack = nav.from === 'full' ? 'full' : 'rehearse';
  const footerHandoff = useMemo(() => ({
    exit: footerExit,
    epoch,
    underlay: s === 'review' || fullOverRehearse
      ? layers.findLast(layer => layer.screen === (fullOverRehearse ? 'rehearse' : reviewBack) && layer.deckId === nav.deckId) ?? null
      : entryUnderlay,
  }), [entryUnderlay, epoch, footerExit, fullOverRehearse, layers, nav.deckId, reviewBack, s]);
  const { underlay } = footerHandoff;
  // Keep the opening page in the crossfade, then expose the actual return destination on drag.
  const entryArtwork = useAnimatedStyle(() => {
    const exit = footerExit.value;
    return { opacity: exit.epoch === epoch && exit.progress > 0 ? 0 : 1 };
  });
  const retainedLayers = retiredRehearse && !visibleLayers.some(layer => layer.visit === retiredRehearse.visit)
    ? [...visibleLayers, retiredRehearse] : visibleLayers;
  const handedOffLayers = uploadUnderlay ? [uploadUnderlay, ...retainedLayers] : retainedLayers;
  const closingLayer = closing && !layers.some(layer => layer.visit === closing.layer.visit) ? closing.layer : null;
  const pulledLayer = pulled && !layers.some(layer => layer.visit === pulled.visit) ? pulled : null;
  const renderedLayers = [...handedOffLayers, ...(closingLayer ? [closingLayer] : []), ...(pulledLayer ? [pulledLayer] : [])];
  // While a Water drop page above it moves, the current page steps back and darkens like any page beneath.
  const waterOver = !!closingLayer || !!pulledLayer;
  const homeBehind = (s !== 'home' && s !== 'upload') || waterOver;
  return (
    <ShellContext.Provider value={ctx}>
      <HomeContext.Provider value={homeCtx}>
      <SelectedPreparationHost deckId={s === 'home' ? frontDeck : s === 'upload' ? null : nav.deckId} />
      <Frame background={background} landscape={landscape} topRight={<ReportProblemButton landscape={landscape && !reportReturning} getLocation={reportLocation} />} topRightPortrait={reportReturning}>
        <PageMotionContext.Provider value={pageMotion}>
        <BackDragContext.Provider value={backDrag}>
        <TouchTracker onTouchesDone={pullCore.fingerUp}>
        <Animated.View style={[homeVisible ? styles.page : styles.hiddenPage, homeReveal, homeBehind && under.depth]}>
          <ReportViewContext.Provider value={s === 'home' ? registerReportView : null}>
            <MotionActiveContext.Provider value={!homeBehind}>
            <HomeScreen mode={homeMode} showCoveredChrome={fullOverHome} uploadLook={uploadLook}
              readingPdf={s === 'upload' && readingPdf} onFrontDeckChange={setFrontDeck} />
            </MotionActiveContext.Provider>
          </ReportViewContext.Provider>
          {homeBehind && <UnderlayShade motion={pageMotion} />}
        </Animated.View>
        {renderedLayers.map(layer => {
          const closed = layer.visit === closingLayer?.visit;
          const isPull = layer.visit === pulledLayer?.visit;
          const active = !closed && !isPull && layer.visit === nav.visit;
          // Keep the score page's own data snapshot fixed while a page above it closes.
          const layerActive = active && !(closing && layer.screen === 'full');
          const interactive = layerActive && !uploadUnderlay;
          const retired = s === 'home' && layer.visit === retiredRehearse?.visit;
          const entryOnly = layer.visit === entryUnderlay?.visit && layer.visit !== underlay?.visit;
          const visible = active || entryOnly || layer.visit === underlay?.visit || layer.visit === uploadUnderlay?.visit || closed || isPull;
          // A page beneath a moving page steps back with it; the moving page itself does not.
          const behind = (!active && !closed && !isPull) || (active && waterOver);
          const content = isPull && pulledContent !== layer.visit ? null : <LayerContent go={go} nav={layer} home={home}
            footerHandoff={footerHandoff} qaPull={qaPull} previewing={isPull}
            setRehearsalFrameMode={setRehearsalFrameMode} active={layerActive} uploadLook={layer.screen === 'upload' ? uploadLook : null}
            onReadingPdf={setReadingPdf} />;
          return <Animated.View key={layer.visit} style={visible && !retired ? [styles.page, !active && layer.screen === 'rehearse' && styles.clippedUnderlay,
            entryOnly && entryArtwork, behind && under.depth] : styles.hiddenPage} entering={active ? uploadEntrance : undefined}
            pointerEvents={interactive ? 'auto' : 'none'} accessibilityElementsHidden={!interactive}
            importantForAccessibility={interactive ? 'auto' : 'no-hide-descendants'}>
            <ReportViewContext.Provider value={active ? registerReportView : null}>
              <MotionActiveContext.Provider value={active}>
              {isWaterLayer(layer) && layer.origin ? <WaterPage visit={layer.visit} origin={layer.origin} opens={!!layer.nav} height={pageHeight}
                surface={c.bg} ghost={layer.origin.color ?? c.raised} fromBottom={layer.screen === 'qa'} active={active}
                drives={closed || isPull || (active && !waterOver)} pull={isPull ? pullDy : null} register={registerWater}>{content}</WaterPage>
                : content}
              </MotionActiveContext.Provider>
            </ReportViewContext.Provider>
            {visible && !retired && behind && <UnderlayShade motion={pageMotion} />}
          </Animated.View>;
        })}
        <Prompts />
        {STORE_MODE && <BudgetNotice />}
        <LanguageSweepHost />
        <ThemeFloodHost />
        </TouchTracker>
        </BackDragContext.Provider>
        </PageMotionContext.Provider>
      </Frame>
      <Workers />
      <IncrementalCaptureHost />
      <CoachHost />
      <DefaultRequirementsHost />
      <InitialFeedbackHost />
      <FeedbackV3Host />
      <InitialPresentationScoreHost openedDeckId={['rehearse','review','wait','full','listen','feedback'].includes(s)?nav.deckId:null} />
      <InitialQaHost />
      </HomeContext.Provider>
    </ShellContext.Provider>
  );
}

const styles = StyleSheet.create({
  page: { ...StyleSheet.absoluteFill },
  clippedUnderlay: { overflow: 'hidden' },
  hiddenPage: { ...StyleSheet.absoluteFill, display: 'none' },
  budgetNotice: { position: 'absolute', bottom: 60, left: 20, right: 20, zIndex: 120, padding: 16, borderWidth: 1, borderRadius: 14 },
  dismissNotice: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-end', paddingHorizontal: 12 },
});

function BudgetNotice() {
  const notice = useSyncExternalStore(subscribeBudget, getBudgetNotice);
  const { c } = useTheme();
  if (!notice) return null;
  return <View style={[styles.budgetNotice, { backgroundColor: c.bg, borderColor: c.track }]}>
    <Txt accessibilityRole="alert" style={{ color: c.text }}>{notice}</Txt>
    <Pressable accessibilityRole="button" onPress={dismissBudgetNotice} style={styles.dismissNotice}><Txt style={{ color: c.strong }}>OK</Txt></Pressable>
  </View>;
}

// PR #76: keep a mounted page's provider stable when only its parent renders.
const LayerContent = memo(function LayerContent({ go, nav, home, footerHandoff, qaPull, setRehearsalFrameMode, active, previewing, uploadLook, onReadingPdf }:
  NonNullable<ContextType<typeof ShellContext>> & {
    active: boolean; previewing: boolean; uploadLook: { hue: HueName; order: number } | null; onReadingPdf: (value: boolean) => void;
  }) {
  const context = useMemo(() => ({ go, nav, home, footerHandoff, qaPull, setRehearsalFrameMode }),
    [go, nav, home, footerHandoff, qaPull, setRehearsalFrameMode]);
  return <ShellContext.Provider value={context}>
    <PageOriginContext.Provider value={nav.origin ?? null}>
      <LayerScreen screen={nav.screen} active={active} previewing={previewing} uploadLook={uploadLook} onReadingPdf={onReadingPdf} />
    </PageOriginContext.Provider>
  </ShellContext.Provider>;
});
/** Pages that open and close with the Water drop: the review pages, once the shell has given them a water origin. */
const isWaterLayer = (layer: NavState) => isClosingPage(layer.screen) && !!layer.origin?.water;

function LayerScreen({ screen, active, previewing, uploadLook, onReadingPdf }: {
  screen: NavState['screen']; active: boolean; previewing: boolean; uploadLook: { hue: HueName; order: number } | null; onReadingPdf: (value: boolean) => void;
}) {
  if (screen === 'upload') return <UploadScreen active={active} hue={uploadLook?.hue} empty={uploadLook?.order === 1} onReadingPdf={onReadingPdf} />;
  if (screen === 'rehearse') return <RehearseScreen active={active} />;
  if (screen === 'review') return <ReviewScreen active={active} />;
  if (screen === 'wait') return <WaitScreen active={active} />;
  if (screen === 'full') return <OverviewScreen active={active} />;
  if (screen === 'listen') return <ListenBackKaraokeScreen active={active} />;
  if (screen === 'feedback') return <FeedbackScreen active={active} />;
  if (screen === 'compare') return <CompareScreen />;
  if (screen === 'qa') return <QAScreen active={active} previewing={previewing} />;
  return null;
}

/** Takes that still need upload or transcription, for every presentation (runs and pending compares). */
function Workers() {
  const version = useStore(s => s.version);
  const playbackIds = usePlaybackIds();
  const ids = useMemo(() => {
    void version;
    const out: string[] = [...playbackIds];
    for (const deck of visibleDecks()) {
      const st = getDeckState(deck.id);
      out.push(...runAttemptIds(st.run));
      if (st.compare) out.push(...runAttemptIds(st.compare.next), ...runAttemptIds(st.compare.prev));
    }
    return [...new Set(out)].filter(id => !['done', 'no_speech', 'missing'].includes(stageOf(id)));
  }, [version, playbackIds]);
  return <AnalysisHost ids={ids} />;
}

/** First-use disclosures and charge acknowledgements raised by background work. */
function Prompts() {
  const workers = useWorkers();
  const coaches = useCoaches();
  const analysis = [...workers.values()].find(w => w.prompt);
  const coach = [...coaches.values()].find(c => c.prompt);
  if (analysis) {
    const disclosure = analysis.prompt === 'disclosure';
    const continueAll = () => {
      // One OK covers every take waiting for the same first-use disclosure.
      if (disclosure) { for (const w of workers.values()) if (w.prompt === 'disclosure') w.continuePrompt?.(); }
      else analysis.continuePrompt?.();
    };
    return (
      <Dialog icon="i-mic" tone="neutral" title={disclosure ? 'Transcribe with ElevenLabs?' : 'Retry may charge again'}
        body={disclosure
          ? 'Transcription sends your saved audio and vocabulary hints extracted from the recorded slides through your OutLoud server to ElevenLabs for Scribe v2 transcription. Audio and results stay available on this phone. Continue to allow automatic transcription after future recordings, or Cancel.'
          : 'The previous transcription request may already have been charged. Retrying may send the audio again and incur another charge. There is no guarantee of exactly one provider request.'}
        confirm="Continue" onConfirm={continueAll} onCancel={() => analysis.cancelPrompt?.()} />
    );
  }
  if (coach?.prompt) {
    const p = coach.prompt;
    return (
      <Dialog icon="i-chart" tone="neutral" title={p.kind === 'disclosure' ? 'AI suggestions from ' + p.provider + '?' : 'Request again?'}
        body={p.kind === 'disclosure'
          ? `AI suggestions send slide images and text, slide descriptions, this take's transcript and audience context through your OutLoud server to ${p.provider} (${p.model}). No audio is sent. Requests may incur provider charges.`
          : 'A previous request may already have been charged. Another request may incur another charge. Continue only if you accept this.'}
        confirm="Continue" onConfirm={() => coach.continuePrompt?.()} onCancel={() => coach.cancelPrompt?.()} />
    );
  }
  return null;
}

/** Ambient hue glow follows the Home carousel continuously. */
function Ambient({ screen, home, uploadHue }: { screen: 'home' | 'upload' | 'rehearse'; home: HomeShared; uploadHue: HueName | null }) {
  const snapshot = useStore(s => s);
  const hues = useMemo(() => visibleDecks(snapshot).map(deck => deck.hue), [snapshot]);
  const distinctHues = useMemo(() => [...new Set(hues)], [hues]);
  const fresh = screen === 'upload' && uploadHue ? uploadHue : nextHue();
  // The glow extends outside the scaled rehearsal canvas, so it needs its own matching fade.
  const reveal = useAnimatedStyle(() => ({ opacity: screen === 'rehearse' ? home.titleReturn.value : 1 }));
  if (!snapshot.loaded) return null;
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, reveal]}>
      {distinctHues.map(hue => <DeckGlow key={hue} hue={hue} hues={hues} uploading={screen === 'upload'} home={home} />)}
      <NewGlow hue={fresh} uploading={screen === 'upload'} home={home} empty={!hues.length} />
    </Animated.View>
  );
}
function DeckGlow({ hue, hues, uploading, home }: { hue: HueName; hues: readonly HueName[]; uploading: boolean; home: HomeShared }) {
  const style = useAnimatedStyle(() => {
    const weight = carouselGlowWeight(hues, hue, home.p.value, uploading);
    if (uploading) {
      // The pull already revealed the Add glow. Blend back only when leaving Upload.
      const t = uploadGlowReturn(home.uploadReturn.value);
      return { opacity: weight * t };
    }
    const pull = home.vy.value < 0 ? Math.min(1, -home.vy.value / 90) : 0;
    const hs = Math.max(pull, home.gap.value);
    return { opacity: weight * (1 - hs) };
  });
  return <GlowLayer hue={hue} style={style} />;
}
function NewGlow({ hue, uploading, home, empty }: { hue: HueName; uploading: boolean; home: HomeShared; empty: boolean }) {
  const style = useAnimatedStyle(() => {
    if (empty) return { opacity: 1 };
    if (uploading) return { opacity: 1 - uploadGlowReturn(home.uploadReturn.value) };
    const pull = home.vy.value < 0 ? Math.min(1, -home.vy.value / 90) : 0;
    return { opacity: Math.max(pull, home.gap.value) };
  });
  return <GlowLayer hue={hue} style={style} />;
}
