// Supplied Claude-generated patch, integrated by OpenAI Codex for Iteration 2 (2026-11-21): S13 Listen back layout and the
// word-by-word karaoke (spoken / current / upcoming words from each word's timestamps, tap a word to replay from it).
// Timing rules live in domain/karaoke.ts; see LISTEN_BACK_SPEC.md in the implementation package.
import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type GestureResponderEvent, type LayoutRectangle, type TextStyle } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useUiText } from '../design/language';
import { Enter, Txt, useFrame } from '../design/frame';
import { Glyph } from '../design/icons';
import { PanView } from '../design/PanView';
import { EASE_SCREEN, F, FRAME_W, type Palette } from '../design/tokens';
import { BACK_FADE_Y, REVIEW_PAGE_SWIPE, PAGE_OPEN_MS } from '../domain/gestures';
import { useTheme } from '../design/theme';
import { HintRow, PageSurface } from '../design/ui';
import { fmt } from '../domain/format';
import { karaokePages, pageAt, runSecondsAt, sourceAt, wordSeekMs, wordState, type KaraokePage, type WordState } from '../domain/karaoke';
import { listenEntryAt, listenTimeline, type ListenVisit } from '../domain/listenTimeline';
import { audioOf } from '../features/rehearsal/analysis';
import { useSegmentPlayer, type Segment } from '../features/rehearsal/useSegmentPlayer';
import { useDeckModel, type DeckModel } from '../features/presentations/useDeckModel';
import { STORE_MODE } from '../services/apiConfig';
import { demoAccess } from '../services/backendFetch';
import { onlineAllowed, subscribePrivacy } from '../services/storePrivacy';
import { useBack, useShell } from './shared';
import { useWaterDrag } from './waterGestures';
import { releaseVelocity } from '../design/touchTrack';
import { Stagger } from '../design/WaterLayer';
import { usePageFooter } from './pageFooter';
import { useFeatureOpen } from '../services/useFeatureOpen';
import { navigationSoundNow, pageTick } from '../design/feedback';

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const TRANSCRIPT_TOP = 195;
const TRANSCRIPT_BOTTOM = 495;
const TRANSCRIPT_DRAG_SLOP = 8;
const PAGE_STEP = 180;
const PAGE_OVERSCROLL = 0.12;
type AudioPlan = ListenVisit & { playbackStartMs: number };
// Claude (Opus 5.5), 2026-12-12: Listen back has two views of the same run, swiped sideways:
// "Line by line" (the karaoke page) and "Full transcript" (every slide's words in one scrolling list).
type ListenView = 'line' | 'full';
const FULL_TOP = 140;
const FULL_BOTTOM = 498;
// Build 102: the two views sit side by side and follow the finger; a flick or a third of the width switches.
const VIEW_SWIPE = FRAME_W / 3;
const VIEW_FLICK = 0.5; // Build 140 (John): firmer, like the page turns
const VIEW_EDGE_RESISTANCE = 0.35;
type TranscriptTouch = { x: number; y: number; transcript: boolean; page: number; position: number; moving: boolean; swipe: boolean; zone: boolean;
  vx?: number; lastX?: number; lastT?: number };
type FullSection = { key: string; slide: number; seconds: number | null; pages: { page: KaraokePage; index: number }[] };

export function ListenBackKaraokeScreen({ active = true }: { active?: boolean }) {
  useFeatureOpen('transcript_view', active);
  const ui = useUiText();
  const { c } = useTheme();
  const frame = useFrame();
  const { go, nav } = useShell();
  const reducedMotion = useReducedMotion();
  // OpenAI Codex, 2026-11-19: let the review beneath show through a downward swipe.
  const fadeY = useSharedValue(0);
  const returnScreen = nav.from === 'wait' || nav.from === 'full' ? 'full'
    : nav.from === 'review' || nav.from === 'rehearse' ? nav.from : 'home';
  const footer = usePageFooter(active, fadeY, returnScreen);
  // Jaewon's water drop (Build 102 port): on a Water drop page a back drag shrinks the page instead of fading it.
  const drag = useWaterDrag(fadeY, active, nav.visit);
  const swipeFade = useAnimatedStyle(() => ({ opacity: drag.water ? 1 : Math.max(0, 1 - fadeY.value / BACK_FADE_Y) }));
  const model = useDeckModel(nav.deckId);
  const player = useSegmentPlayer();
  const [selectedSlide, setSelectedSlide] = useState(Math.max(0, nav.sel));
  const [selectedPosition, setSelectedPosition] = useState<number | null>(null);
  // OpenAI Codex, 2026-11-21: keep arrow navigation independent of the audio clock between taps.
  const selectedChapter = useRef<number | null>(null);
  const [selectedChapterIndex, setSelectedChapterIndex] = useState<number | null>(null);
  // OpenAI Codex, 2026-11-21: transcript swipes browse pages without starting audio; word taps choose playback.
  const [browsedPage, setBrowsedPage] = useState<number | null>(null);
  const browseTouch = useRef<TranscriptTouch | null>(null);
  const [dragPage, setDragPage] = useState<number | null>(null);
  const leaving = useRef(false);
  const [view, setView] = useState<ListenView>('line');
  const viewX = useSharedValue(0);
  const [fullMounted, setFullMounted] = useState(false);
  const [following, setFollowing] = useState(true);
  const [scrub, setScrub] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  // Natural ends already acted on; a newer end keeps the last words on screen until the next action.
  const [seenEnds, setSeenEnds] = useState(player.ends ?? 0);
  const run = model?.state.run ?? null;
  const times = useMemo(() => model?.times ?? [], [model?.times]);
  const timeline = useMemo(() => listenTimeline(run, times, model?.lines ?? []), [run, times, model?.lines]);
  const { chapters, lines, total, chronological, visits } = timeline;
  const pages = useMemo(() => karaokePages(lines), [lines]);
  const sections = useMemo(() => fullSections(pages, visits), [pages, visits]);
  const hideTranscriptHints = STORE_MODE && !pages.length;
  const key = `listen:${model?.deck.id ?? ''}`;
  const audio = useMemo(() => {
    const segments: Segment[] = [], plan:AudioPlan[]=[];
    let playbackStartMs=0;
    for (const visit of timeline.visits) {
      const uri = audioOf(visit.attemptId);
      if (!uri) continue;
      plan.push({ ...visit, playbackStartMs });
      segments.push({ uri, startMs: visit.startMs, endMs: visit.endMs });
      playbackStartMs += visit.durationMs;
    }
    return {segments,plan};
  }, [timeline.visits]);
  const {segments,plan}=audio;
  const playing = active && player.playingKey === key;
  const ended = !playing && (player.ends ?? 0) > seenEnds;
  // OpenAI Codex, 2026-11-21: a missing final take is not played; keep its chapter unfilled at natural EOF.
  const audibleEnd = plan.length ? plan[plan.length - 1].runStart + plan[plan.length - 1].durationMs / 1000 : 0;
  const endedPosition = audibleEnd >= total - 0.001 ? total : Math.max(plan[plan.length - 1]?.runStart ?? 0, audibleEnd - 0.001);
  const idlePosition = selectedChapterIndex !== null && selectedPosition !== null ? selectedPosition
    : ended ? endedPosition : selectedPosition ?? (chronological ? 0 : chapters.find(chapter => chapter.slide === selectedSlide)?.runStart ?? 0);
  const playedSeconds = playing ? positionOnRun(player.elapsedMs,plan) : idlePosition;
  const position = scrub ?? playedSeconds;
  const chapter = listenEntryAt(position, chapters);
  const browseIndex = browsedPage !== null && pages.length ? clamp(browsedPage, 0, pages.length - 1) : null;
  const manualSlide = selectedChapterIndex !== null && !playing && scrub === null ? chapters[selectedChapterIndex]?.slide : undefined;
  const activeSlide = browseIndex !== null ? pages[browseIndex].slide : manualSlide ?? chapter?.slide ?? selectedSlide;

  // ── Karaoke: one clock (the run position) → the take and ms in it → the page and the word lit on it. ──
  const live = browseIndex === null && (playing || scrub !== null);
  const found = browseIndex !== null ? { index: browseIndex, word: -1 }
    : manualSlide !== undefined ? firstPageOf(manualSlide, pages)
      : pageAt(sourceAt(position, visits), pages) ?? firstPageOf(activeSlide, pages);
  const pageIndex = dragPage ?? found?.index ?? null;
  const lit = live && found?.index === pageIndex ? found.word : null;
  const previousIndex = pageIndex === null ? -1 : pageIndex - 1;
  const nextIndex = pageIndex === null ? pages.length : pageIndex + 1;
  const trackPage = useSharedValue(pageIndex ?? 0);
  const landingPage = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (dragPage !== null) return;
    if (landingPage.current !== pageIndex) trackPage.set(pageIndex ?? 0);
    landingPage.current = null;
  }, [dragPage, pageIndex, trackPage]);
  const peekMotion = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - 6 * Math.abs(trackPage.value - (pageIndex ?? 0))),
  }));

  const back = () => {
    player.stop();
    // OpenAI Codex, 2026-11-19: listening is always allowed to return to the available full review.
    if (nav.from === 'wait') go('full', { deckId: nav.deckId, sel: nav.sel, from: 'wait' });
    else if (nav.from === 'review') go('review', { deckId: nav.deckId, sel: nav.sel });
    else if (nav.from === 'full') go('full', { deckId: nav.deckId, sel: nav.sel });
    else if (nav.from === 'rehearse') go('rehearse', { nav: null, deckId: nav.deckId, slide: nav.sel });
    else go('home');
  };
  const leaveEnd = () => setSeenEnds(player.ends ?? 0);
  const jump = (delta: number) => {
    const current = selectedChapter.current ?? (chapter ? chapters.indexOf(chapter) : 0);
    const currentSlide = chapters[current]?.slide ?? activeSlide;
    // OpenAI Codex, 2026-11-21: skip to another slide even if this slide has several recorded visits.
    const nextIndex = delta > 0
      ? chapters.findIndex((entry, index) => index > current && entry.slide !== currentSlide)
      : chapters.findLastIndex((entry, index) => index < current && entry.slide !== currentSlide);
    if (nextIndex < 0) return;
    const next = chapters[nextIndex];
    leaveEnd();
    player.stop();
    setNotice('');
    setBrowsedPage(null);
    selectedChapter.current = nextIndex;
    setSelectedChapterIndex(nextIndex);
    setSelectedSlide(next.slide);
    setSelectedPosition(next.runStart);
    setScrub(null);
  };
  const browse = (nextIndex: number, message = '') => {
    const next = pages[nextIndex];
    const seconds = runSecondsAt(next.attemptId, next.startMs, visits)
      ?? chapters.find(entry => entry.slide === next.slide)?.runStart ?? position;
    leaveEnd();
    player.stop();
    setNotice(message);
    setScrub(null);
    setBrowsedPage(nextIndex);
    const chapterIndex = chapters.findIndex(entry => entry.slide === next.slide &&
      seconds >= entry.runStart && seconds < entry.runStart + entry.durationMs / 1000);
    const selectedIndex = chapterIndex >= 0 ? chapterIndex : chapters.findIndex(entry => entry.slide === next.slide);
    selectedChapter.current = selectedIndex >= 0 ? selectedIndex : null;
    setSelectedChapterIndex(selectedChapter.current);
    setSelectedSlide(next.slide);
    setSelectedPosition(seconds);
  };
  const seek = (seconds: number, paused: boolean, onUnavailable: (message: string) => void = setNotice) => {
    leaveEnd();
    if (!segments.length) { onUnavailable('No saved audio is available on this phone.'); return; }
    const slide=listenEntryAt(seconds,chapters)?.slide??selectedSlide,entry=listenEntryAt(seconds,plan);
    if(!entry||entry.slide!==slide){onUnavailable(`Audio for slide ${slide+1} is not on this phone.`);return;}
    setNotice('');
    setBrowsedPage(null);
    selectedChapter.current = null;
    setSelectedChapterIndex(null);
    setSelectedSlide(slide);
    setSelectedPosition(seconds);
    setScrub(null);
    const elapsed=entry.playbackStartMs+clamp(seconds-entry.runStart,0,entry.durationMs/1000)*1000;
    void player.seekSegments(key, segments, elapsed, paused);
  };
  const toggle = () => {
    if (!segments.length) { setNotice('No saved audio is available on this phone.'); return; }
    if (ended) { seek(plan[0]?.runStart ?? 0, false); return; }
    // OpenAI Codex, 2026-11-21: a scrub/accessible seek to EOF retains a paused player key; Play must restart it.
    if (playing && player.paused && position >= total - 0.05) { seek(plan[0]?.runStart ?? 0, false); return; }
    if (playing) { player.setPaused(!player.paused); return; }
    // At the end of the run, Play starts again from the beginning.
    seek(idlePosition >= total - 0.05 ? plan[0]?.runStart ?? 0 : idlePosition, false);
  };
  // Tap a word: play from just before it, keeping pause state out of it (a tap always plays).
  // The handler is kept in a ref so the memoised karaoke text does not re-render on every clock tick.
  const tapWord = useRef<(page: KaraokePage, index: number) => void>(() => undefined);
  useEffect(() => {
    tapWord.current = (tapped, index) => {
      const word = tapped.tokens[index]?.word;
      const visit = word && visits.find(item => item.attemptId === tapped.attemptId && word.start_ms >= item.startMs && word.start_ms < item.endMs);
      if (!word || !visit) return;
      const seconds = runSecondsAt(tapped.attemptId, wordSeekMs(word, visit), visits);
      if (seconds !== null) seek(seconds, false);
    };
  });
  const onWord = useCallback((tapped: KaraokePage, index: number) => tapWord.current(tapped, index), []);
  const scrubAt = (pageX: number) => {
    const x = (pageX - frame.left) / frame.s;
    setScrub(clamp((x - 24) / (FRAME_W - 48), 0, 1) * total);
  };
  const inTranscript = (pageY: number) => {
    const startY = (pageY - frame.top) / frame.s;
    return view === 'full' ? startY >= FULL_TOP && startY <= FULL_BOTTOM : startY >= TRANSCRIPT_TOP && startY <= TRANSCRIPT_BOTTOM;
  };
  // The sideways swipe between the two views starts anywhere between the header and the scrubber.
  const inSwipeZone = (pageY: number) => {
    const startY = (pageY - frame.top) / frame.s;
    return startY >= FULL_TOP - 12 && startY <= FULL_BOTTOM;
  };
  const showView = (next: ListenView) => {
    if (next === 'full') { setFullMounted(true); setFollowing(true); }
    if (next !== view) pageTick();
    setView(next);
    // Same timing as turning a slide-feedback page.
    viewX.set(withTiming(next === 'full' ? 1 : 0, { duration: reducedMotion ? 0 : 220, easing: EASE_SCREEN }));
  };
  const lineMotion = useAnimatedStyle(() => ({ transform: [{ translateX: -viewX.value * FRAME_W }] }));
  const fullMotion = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - viewX.value) * FRAME_W }] }));
  // Past either end the drag meets resistance instead of stopping dead.
  const viewPosition = (dx: number) => { const raw = (view === 'full' ? 1 : 0) - dx / (frame.s * FRAME_W);
    return raw < 0 ? raw * VIEW_EDGE_RESISTANCE : raw > 1 ? 1 + (raw - 1) * VIEW_EDGE_RESISTANCE : raw; };
  // Sideways swipes are claimed before the full transcript's scroll can take them (Android cancels the touch otherwise).
  const claimSideways = (e: GestureResponderEvent) => { const start = browseTouch.current;
    if (!start?.zone || start.moving || leaving.current) return false;
    const dx = e.nativeEvent.pageX - start.x, dy = e.nativeEvent.pageY - start.y;
    return start.swipe || (Math.abs(dx) >= TRANSCRIPT_DRAG_SLOP * frame.s && Math.abs(dx) > Math.abs(dy) * 1.2); };
  const onFullWord = useCallback((tapped: KaraokePage, index: number) => { setFollowing(true); onWord(tapped, index); }, [onWord, setFollowing]);
  const settleTranscript = (index: number) => {
    landingPage.current = index;
    trackPage.set(withTiming(index, { duration: reducedMotion ? 0 : 180, easing: EASE_SCREEN }));
    setDragPage(null);
  };
  const playPreview = (index: number, event: GestureResponderEvent) => {
    // A swipe that ends inside the same Pressable can still dispatch onPress.
    const start = browseTouch.current;
    if (start && (start.moving || Math.max(Math.abs(event.nativeEvent.pageX - start.x),
      Math.abs(event.nativeEvent.pageY - start.y)) >= TRANSCRIPT_DRAG_SLOP * frame.s)) return;
    const preview = pages[index];
    const seconds = runSecondsAt(preview.attemptId, preview.startMs, visits);
    if (seconds === null) browse(index, `Audio for slide ${preview.slide + 1} is not on this phone.`);
    else seek(seconds, false, message => browse(index, message));
    settleTranscript(index);
  };
  const fadeBack = (swipe = true) => {
    if (leaving.current) return;
    leaving.current = true;
    navigationSoundNow('close', { swipe });
    if (drag.water) { back(); return; }
    fadeY.set(withTiming(BACK_FADE_Y, { duration: REVIEW_PAGE_SWIPE.exitMs, easing: EASE_SCREEN }, done => {
      if (done) runOnJS(back)();
    }));
  };
  // Build 102: the system Back gesture fades out like a downward swipe instead of cutting.
  useBack(active, () => { fadeBack(false); return true; });
  if (!model || !run) return null;

  return <><Enter kind={nav.nav} duration={PAGE_OPEN_MS}><PanView fromTouchStart style={[StyleSheet.absoluteFill, swipeFade]}
    // OpenAI Codex, 2026-11-21: capture a downward drag from controls, including the scrubber, while transcript drags keep browsing.
    onMoveShouldCapture={(e, g) => {
      // PanResponder's y0 is populated only after grant, too late for capture.
      const startY = typeof e.nativeEvent?.pageY === 'number' ? e.nativeEvent.pageY - g.dy : g.y0;
      return !(browseTouch.current?.transcript ?? inTranscript(startY)) && g.dy > 12 && g.dy > Math.abs(g.dx);
    }}
    onMove={(_e, g) => drag.move(g.dy / frame.s)}
    onRelease={(_e, g) => { if (drag.closes(g.dy / frame.s, g.vy)) fadeBack(); else drag.reset(); }}
    onTerminate={() => { if (!leaving.current) drag.reset(); }}>
    <PageSurface hue={model.deck.hue} />
    <View testID="listenTranscriptTouchArea" style={StyleSheet.absoluteFill}
      // OpenAI Codex, 2026-11-21: track both regions here so child touches cannot steal the outside exit gesture.
      onMoveShouldSetResponderCapture={claimSideways}
      onResponderTerminationRequest={() => !browseTouch.current?.swipe}
      onTouchStart={e => {
        const { pageX: x, pageY: y } = e.nativeEvent, transcript = inTranscript(y);
        const page = found?.index ?? 0;
        browseTouch.current = { x, y, transcript, page, position: transcript ? trackPage.get() : page, moving: false, swipe: false, zone: pages.length > 0 && inSwipeZone(y) };
      }}
      onTouchMove={e => { const start = browseTouch.current;
        if (!start || leaving.current) return;
        const dx = e.nativeEvent.pageX - start.x, dy = e.nativeEvent.pageY - start.y, time = e.nativeEvent.timestamp;
        if (typeof time === 'number') {
          if (start.lastT !== undefined && time > start.lastT) start.vx = (e.nativeEvent.pageX - start.lastX!) / (time - start.lastT);
          start.lastX = e.nativeEvent.pageX; start.lastT = time;
        }
        if (start.zone && !start.moving && !start.swipe && Math.abs(dx) >= TRANSCRIPT_DRAG_SLOP * frame.s && Math.abs(dx) > Math.abs(dy) * 1.2) {
          start.swipe = true;
          setFullMounted(true);
        }
        if (start.swipe) {
          if (!reducedMotion) viewX.set(viewPosition(dx));
          return;
        }
        if (view === 'full') return;
        if (start.transcript) {
          if (!pages.length || (!start.moving && (Math.abs(dy) < TRANSCRIPT_DRAG_SLOP * frame.s || Math.abs(dy) <= Math.abs(dx)))) return;
          if (!start.moving) { start.moving = true; setDragPage(start.page); }
          if (reducedMotion) return;
          const position = start.position - dy / (frame.s * PAGE_STEP);
          trackPage.set(clamp(position, Math.max(-PAGE_OVERSCROLL, start.page - 1),
            Math.min(pages.length - 1 + PAGE_OVERSCROLL, start.page + 1)));
        } else if (dy > Math.abs(dx)) drag.move(dy / frame.s);
      }}
      onTouchEnd={e => { const start = browseTouch.current; browseTouch.current = null;
        if (!start) return;
        const dx = e.nativeEvent.pageX - start.x, dy = e.nativeEvent.pageY - start.y;
        if (start.swipe) {
          const flick = Math.abs(start.vx ?? 0) >= VIEW_FLICK * frame.s && Math.sign(start.vx ?? 0) === Math.sign(dx);
          showView(flick || Math.abs(dx) > VIEW_SWIPE * frame.s ? (dx < 0 ? 'full' : 'line') : view);
          return;
        }
        if (view === 'full') {
          if (!start.transcript && dy > Math.abs(dx) && drag.closes(dy / frame.s, releaseVelocity().vy, true)) fadeBack();
          else if (!start.transcript) drag.reset();
          return;
        }
        if (start.transcript) {
          if (pages.length && Math.abs(dy) > 45 * frame.s && Math.abs(dy) > Math.abs(dx)) {
            const next = clamp(start.page + (dy > 0 ? -1 : 1), 0, pages.length - 1);
            browse(next);
            settleTranscript(next);
          } else if (start.moving) settleTranscript(found?.index ?? start.page);
        } else if (dy > Math.abs(dx) && drag.closes(dy / frame.s, releaseVelocity().vy, true)) fadeBack();
        else drag.reset();
      }}
      onTouchCancel={() => { const start = browseTouch.current; browseTouch.current = null;
        if (start?.swipe) showView(view);
        if (start?.moving) settleTranscript(found?.index ?? start.page);
        if (!leaving.current) drag.reset(); }}>
      <Stagger index={0} style={styles.header} pointerEvents="none">
        <Txt numberOfLines={1} style={[styles.title, { color: c.text }]}>Listen back</Txt>
        <Txt style={[styles.subtitle, { color: c.secondary }]}>{`Whole run · ${fmt(total)}`}</Txt>
      </Stagger>
      {pages.length > 0 && <View style={[styles.switch, { backgroundColor: c.ink05, borderColor: c.line }]} accessibilityRole="tablist">
        {(['line', 'full'] as const).map(option => <Pressable key={option} accessibilityRole="tab" accessibilityState={{ selected: view === option }}
          accessibilityLabel={ui(option === 'line' ? 'Line by line' : 'Full transcript')} onPress={() => showView(option)}
          style={[styles.switchOption, view === option && { backgroundColor: c.accent }]}>
          <Txt numberOfLines={1} style={[styles.switchText, { color: view === option ? c.onAccent : c.secondary }]}>{option === 'line' ? 'Line by line' : 'Full transcript'}</Txt>
        </Pressable>)}
      </View>}
      <Animated.View pointerEvents={view === 'line' ? 'box-none' : 'none'} accessibilityElementsHidden={view !== 'line'}
        importantForAccessibility={view === 'line' ? 'auto' : 'no-hide-descendants'} style={[StyleSheet.absoluteFill, lineMotion]}>
      <Stagger index={1} style={styles.chipRow} pointerEvents="none">
        <View style={[styles.slideChip, { backgroundColor: c.ink05, borderColor: c.line }]}>
          <Txt verbatim numberOfLines={1} style={[styles.slideChipText, { color: c.text }]}>{ui(`Slide ${activeSlide + 1}`) + ' · ' + (model.deck.slides[activeSlide]?.title ?? ui(`Slide ${activeSlide + 1}`))}</Txt>
        </View>
      </Stagger>
      {lines.length ? <Stagger index={2} style={styles.transcript} pointerEvents="box-none">
        <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, peekMotion]}>
          {[previousIndex, nextIndex].map(index => pages[index] && <Pressable key={pages[index].key}
            accessibilityRole="button" accessibilityLabel={pages[index].text}
            accessibilityHint={ui('Play from this part of the transcript')}
            disabled={dragPage !== null} pressRetentionOffset={0} onPress={event => playPreview(index, event)}
            style={[styles.preview, index === previousIndex ? styles.previous : styles.next]}>
            <Txt verbatim numberOfLines={index === previousIndex ? 1 : 2} ellipsizeMode={index === previousIndex ? 'head' : 'tail'}
              style={[styles.previewText, { color: c.tertiary }]}>{pages[index].text}</Txt>
          </Pressable>)}
        </Animated.View>
        {pageIndex !== null ? [-1, 0, 1].map(offset => {
          const index = pageIndex + offset;
          const page = pages[index];
          return page && <TranscriptPage key={page.key} page={page} index={index} trackPage={trackPage}
            lit={offset === 0 ? lit : null} onWord={offset === 0 ? onWord : undefined} />;
        }) : <View style={styles.current}>
          <Txt style={[styles.currentText, { color: c.secondary }]}>{live ? '…' : 'Tap play to listen to your run.'}</Txt>
        </View>}
      </Stagger> : <EmptyTranscript pending={model.pending} stages={model.stages} />}
      </Animated.View>
      {fullMounted && pages.length > 0 && <Animated.View pointerEvents={view === 'full' ? 'box-none' : 'none'} accessibilityElementsHidden={view !== 'full'}
        importantForAccessibility={view === 'full' ? 'auto' : 'no-hide-descendants'} style={[StyleSheet.absoluteFill, fullMotion]}>
        <FullTranscript sections={sections} slides={model.deck.slides} current={found?.index ?? null}
          lit={live ? found?.word ?? -1 : null} live={live} shown={view === 'full'} following={following}
          onFollow={setFollowing} onWord={onFullWord} />
        {view === 'full' && live && !following && <Pressable accessibilityRole="button" onPress={() => setFollowing(true)}
          style={[styles.backPill, { backgroundColor: c.accent, boxShadow: `0px 6px 16px ${c.accent}4D` }]}>
          <Txt style={[styles.backPillText, { color: c.onAccent }]}>{`Back to ${fmt(position)}`}</Txt>
        </Pressable>}
      </Animated.View>}
      {!!(notice || player.error) && <Txt accessibilityRole="alert" style={[styles.notice, { color: c.secondary }]}>{notice || player.error}</Txt>}
      <PanView style={styles.scrubberHit} accessibilityRole="adjustable" accessibilityLabel={ui("Run audio position")}
        accessibilityValue={{ min: 0, max: total, now: position, text: ui(`${fmt(position)} of ${fmt(total)}`) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={e => seek(clamp(position + (e.nativeEvent.actionName === 'increment' ? 5 : -5), 0, total), player.paused || !playing)}
        onStartShould={() => segments.length > 0}
        onGrant={e => { setBrowsedPage(null); player.setPaused(true); scrubAt(e.nativeEvent.pageX); }}
        onMove={e => scrubAt(e.nativeEvent.pageX)}
        onRelease={() => { if (scrub !== null) seek(scrub, false); }}
        onTerminate={() => setScrub(null)}
        onTerminationRequest={(_e, g) => g.dy > 12 && g.dy > Math.abs(g.dx)}>
        <View style={styles.trackRow}>
          {chapters.map((entry, i) => {
            const end = entry.runStart + entry.durationMs / 1000, done = position >= end, now = !done && position >= entry.runStart;
            return <View key={i} style={[styles.trackSegment, { flexGrow: Math.max(0.06, entry.durationMs / 1000), backgroundColor: done ? c.body : c.ink20 }]}>
              {now && entry.durationMs > 0 && <View style={[styles.trackFill, { width: `${clamp((position - entry.runStart) * 1000 / entry.durationMs, 0, 1) * 100}%`, backgroundColor: c.accent }]} />}
            </View>;
          })}
        </View>
        <View style={styles.times}><Txt style={[styles.timeText, { color: c.secondary }]}>{fmt(position)}</Txt><Txt style={[styles.timeText, { color: c.secondary }]}>{fmt(total)}</Txt></View>
      </PanView>
      <View style={styles.controls}>
        <Pressable accessibilityRole="button" accessibilityLabel={ui('Previous slide')} onPress={() => jump(-1)} style={styles.skip}><Chevron d="M14.5 5.5 L8 12 L14.5 18.5" color={c.text} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={ui(playing && !player.paused ? 'Pause whole run' : 'Play whole run')} onPress={toggle}
          style={[styles.play, { backgroundColor: c.accent, boxShadow: `0px 10px 24px ${c.accent}59` }]}>
          <Glyph name={playing && !player.paused ? 'p-pause' : 'p-play'} size={30} color={c.onAccent} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={ui('Next slide')} onPress={() => jump(1)} style={styles.skip}><Chevron d="M9.5 5.5 L16 12 L9.5 18.5" color={c.text} /></Pressable>
      </View>
    </View>
  </PanView></Enter>
  {/* OpenAI Codex, 2026-11-20: playback gestures do not animate the footer. */}
  {footer.visible && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, footer.style]}>
    <HintRow gap={16} style={{ bottom: frame.compact ? 42 : 58 }} hints={view === 'full' ? [
      { icon: 'h-vert', text: 'Browse text' },
      { icon: 'h-tap', text: 'Tap a word' },
      { icon: 'h-right', text: 'Line by line' },
    ] : [
      { icon: 'h-vert', text: 'Browse text', hidden: hideTranscriptHints },
      { icon: 'h-tap', text: 'Tap a word', hidden: hideTranscriptHints },
      { icon: 'h-left', text: 'Full transcript', hidden: hideTranscriptHints },
    ]} />
    {/* Build 102: down hints name where the swipe goes, the same names on every screen. */}
    <HintRow hints={[{ icon: 'h-dn', text: nav.from === 'full' || nav.from === 'wait' ? 'Overall Review' : nav.from === 'review' ? 'Slide feedback' : nav.from === 'rehearse' ? 'Slide preview' : 'Home', nudge: 'down' }]} />
  </Animated.View>}
  </>;
}

const EmptyTranscript = memo(function EmptyTranscript({ pending, stages }: Pick<DeckModel, 'pending' | 'stages'>) {
  const { c } = useTheme();
  const access = useSyncExternalStore(demoAccess.subscribe, demoAccess.getSnapshot, demoAccess.getSnapshot);
  const allowed = useSyncExternalStore(subscribePrivacy, onlineAllowed, onlineAllowed);
  const processing = pending && allowed && access.state === 'ready' && (!STORE_MODE || [...stages.values()].includes('processing'));
  const message = processing ? 'Transcript is still processing.' : 'No transcript for this run';
  return <View style={styles.noTranscript}><Txt style={[styles.noTranscriptText, { color: c.secondary }]}>{message}</Txt></View>;
});

/** The current page: one Text with a nested span per word, so wrapping, centring and font fitting stay native.
 * Colour is the only thing that changes per word (no weight or size change), so the text never reflows while it plays.
 * Re-renders only when the page or the lit word changes, not on every 50 ms clock tick. */
const TranscriptPage = memo(function TranscriptPage({ page, index, trackPage, lit, onWord }: {
  page: KaraokePage; index: number; trackPage: SharedValue<number>; lit: number | null; onWord?: (page: KaraokePage, index: number) => void;
}) {
  const motion = useAnimatedStyle(() => {
    const offset = index - trackPage.value;
    return { transform: [{ translateY: offset * PAGE_STEP }], opacity: Math.max(0, 1 - offset * offset) };
  });
  return <Animated.View pointerEvents={onWord ? 'box-none' : 'none'} accessibilityElementsHidden={!onWord}
    importantForAccessibility={onWord ? 'auto' : 'no-hide-descendants'} style={[styles.current, motion]}>
    <KaraokeText page={page} lit={lit} onWord={onWord} />
  </Animated.View>;
});

const KaraokeText = memo(function KaraokeText({ page, lit, onWord }: { page: KaraokePage; lit: number | null; onWord?: (page: KaraokePage, index: number) => void }) {
  const { c } = useTheme();
  const ui = useUiText();
  return <Txt verbatim numberOfLines={4} adjustsFontSizeToFit minimumFontScale={0.8} accessibilityLabel={onWord ? page.text : undefined}
    accessibilityHint={onWord ? ui('Tap a word to play from it') : undefined}
    style={[styles.currentText, { color: c.text }]}>
    {page.tokens.map((token, i) => {
      // The trailing space sits outside the word's span so a filler's underline and tint stop at the word.
      const core = token.text.trimEnd(), space = token.text.slice(core.length);
      return <Fragment key={i}><Txt verbatim suppressHighlighting onPress={onWord && (() => onWord(page, i))}
        style={wordStyle(wordState(i, lit), token.filler, c)}>{core}</Txt>{space}</Fragment>;
    })}
  </Txt>;
});

/** Full transcript: one section per slide visit, every word tappable, the current word lit while it plays.
 * Following keeps the current sentence about a third of the way down; a manual scroll stops it until "Back to" is pressed. */
function FullTranscript({ sections, slides, current, lit, live, shown, following, onFollow, onWord }: {
  sections: readonly FullSection[]; slides: DeckModel['deck']['slides']; current: number | null; lit: number | null; live: boolean;
  shown: boolean; following: boolean; onFollow: (following: boolean) => void; onWord: (page: KaraokePage, index: number) => void;
}) {
  const scroll = useRef<ScrollView>(null);
  const layouts = useRef(new Map<string, LayoutRectangle>());
  const scrollY = useRef(0);
  const viewH = FULL_BOTTOM - FULL_TOP;
  const pendingJump = useRef(true);
  const currentSection = current === null ? -1 : sections.findIndex(section => section.pages.some(item => item.index === current));
  const targetY = () => {
    const section = sections[currentSection], layout = section && layouts.current.get(section.key);
    if (!section || !layout) return null;
    let before = 0, count = 0;
    for (const item of section.pages) {
      if (item.index < (current ?? 0)) before += item.page.tokens.length;
      count += item.page.tokens.length;
    }
    const fraction = count ? (before + Math.max(0, lit ?? 0)) / count : 0;
    return layout.y + FULL_HEAD + fraction * Math.max(0, layout.height - FULL_HEAD);
  };
  const follow = (animated: boolean, always: boolean) => {
    const y = targetY();
    if (y === null) return false;
    const onScreen = y - scrollY.current;
    if (always || onScreen < viewH * 0.15 || onScreen > viewH * 0.6) scroll.current?.scrollTo({ y: Math.max(0, y - viewH / 3), animated });
    return true;
  };
  useEffect(() => { if (!shown) pendingJump.current = true; }, [shown]);
  useEffect(() => {
    if (!shown || !following) return;
    if (pendingJump.current) { if (follow(false, true) || currentSection < 0) pendingJump.current = false; return; }
    if (live) follow(true, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, following, current, lit, live]);
  return <ScrollView ref={scroll} style={styles.full} contentContainerStyle={styles.fullContent} showsVerticalScrollIndicator={false}
    scrollEventThrottle={32} onScroll={e => { scrollY.current = e.nativeEvent.contentOffset.y; }}
    onScrollBeginDrag={() => onFollow(false)}>
    {sections.map((section, i) => <FullSectionView key={section.key} section={section} title={slides[section.slide]?.title}
      relation={i < currentSection ? 'before' : i > currentSection ? 'after' : 'in'} live={live}
      current={i === currentSection ? current : null} lit={i === currentSection ? lit : null} onWord={onWord}
      onLayout={layout => {
        layouts.current.set(section.key, layout);
        if (i === currentSection && pendingJump.current && shown && following && follow(false, true)) pendingJump.current = false;
      }} />)}
  </ScrollView>;
}

const FULL_HEAD = 34;
const FullSectionView = memo(function FullSectionView({ section, title, relation, live, current, lit, onWord, onLayout }: {
  section: FullSection; title?: string; relation: 'before' | 'in' | 'after'; live: boolean; current: number | null; lit: number | null;
  onWord: (page: KaraokePage, index: number) => void; onLayout: (layout: LayoutRectangle) => void;
}) {
  const { c } = useTheme();
  const ui = useUiText();
  const label = ui(`Slide ${section.slide + 1}`) + ' · ' + (title ?? ui(`Slide ${section.slide + 1}`));
  const stateOf = (index: number, word: number): WordState => {
    if (!live) return 'plain';
    if (relation === 'before' || (relation === 'in' && current !== null && index < current)) return 'spoken';
    if (relation === 'after' || (current !== null && index > current)) return 'upcoming';
    return wordState(word, lit ?? -1);
  };
  return <View style={styles.fullSection} onLayout={e => onLayout(e.nativeEvent.layout)}>
    <View style={styles.fullHead}>
      <View style={[styles.slideChip, styles.fullChip, { backgroundColor: c.ink05, borderColor: c.line }]}>
        <Txt verbatim numberOfLines={1} style={[styles.fullChipText, { color: c.text }]}>{label}</Txt>
      </View>
      {section.seconds !== null && <Txt style={[styles.timeText, { color: c.tertiary }]}>{fmt(section.seconds)}</Txt>}
    </View>
    <Txt verbatim accessibilityHint={ui('Tap a word to play from it')} style={[styles.fullText, { color: c.text }]}>
      {section.pages.map(({ page, index }) => page.tokens.map((token, i) => {
        const core = token.text.trimEnd(), space = token.text.slice(core.length) || ' ';
        return <Fragment key={`${page.key}:${i}`}><Txt verbatim suppressHighlighting onPress={() => onWord(page, i)}
          style={wordStyle(stateOf(index, i), token.filler, c)}>{core}</Txt>{space}</Fragment>;
      }))}
    </Txt>
  </View>;
});

/** spoken = text colour · current = accent · upcoming = 45% ink; fillers stay amber and underlined in every state. */
export function wordStyle(state: WordState, filler: boolean, c: Palette): TextStyle {
  if (filler) return { color: state === 'upcoming' ? `${c.warn}8C` : c.warn, textDecorationLine: 'underline',
    backgroundColor: state === 'current' ? `${c.warn}2E` : undefined };
  return { color: state === 'current' ? c.accent : state === 'upcoming' ? c.ink45 : c.text };
}

function Chevron({ d, color }: { d: string; color: string }) {
  return <Svg width={30} height={30} viewBox="0 0 24 24"><Path d={d} fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}

/** Consecutive pages of the same slide form one section, headed by that slide and the run time it starts at. */
function fullSections(pages: readonly KaraokePage[], visits: readonly ListenVisit[]): FullSection[] {
  const sections: FullSection[] = [];
  pages.forEach((page, index) => {
    const last = sections[sections.length - 1];
    if (last && last.slide === page.slide) { last.pages.push({ page, index }); return; }
    sections.push({ key: page.key, slide: page.slide, seconds: runSecondsAt(page.attemptId, page.startMs, visits), pages: [{ page, index }] });
  });
  return sections;
}

function firstPageOf(slide: number, pages: readonly KaraokePage[]) {
  const index = pages.findIndex(page => page.slide === slide);
  return index >= 0 ? { index, word: -1 } : null;
}

function positionOnRun(elapsedMs:number,plan:readonly AudioPlan[]) {
  for(const entry of plan)if(elapsedMs<entry.playbackStartMs+entry.durationMs)return entry.runStart+Math.max(0,elapsedMs-entry.playbackStartMs)/1000;
  const last=plan[plan.length-1];return last?last.runStart+last.durationMs/1000:0;
}

const styles = StyleSheet.create({
  header: { position: 'absolute', left: 40, right: 40, top: 46, alignItems: 'center' },
  title: { fontFamily: F.display, fontSize: 18, lineHeight: 23 }, subtitle: { marginTop: 3, fontFamily: F.medium, fontSize: 14, lineHeight: 18 },
  switch: { position: 'absolute', top: 102, alignSelf: 'center', left: 85, right: 85, height: 32, flexDirection: 'row', padding: 3, borderRadius: 999, borderWidth: 1 },
  switchOption: { flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  switchText: { fontFamily: F.semibold, fontSize: 13, lineHeight: 17 },
  full: { position: 'absolute', top: FULL_TOP, height: FULL_BOTTOM - FULL_TOP, left: 0, right: 0 },
  fullContent: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: (FULL_BOTTOM - FULL_TOP) * 0.55 },
  fullSection: { marginBottom: 22 },
  fullHead: { height: FULL_HEAD, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  fullChip: { flexShrink: 1, paddingVertical: 4 },
  fullChipText: { fontFamily: F.semibold, fontSize: 13.5, lineHeight: 18 },
  fullText: { marginTop: 8, fontFamily: F.medium, fontSize: 19, lineHeight: 29 },
  backPill: { position: 'absolute', top: FULL_BOTTOM - 52, alignSelf: 'center', paddingHorizontal: 16, height: 38, borderRadius: 19, justifyContent: 'center' },
  backPillText: { fontFamily: F.semibold, fontSize: 14, lineHeight: 18 },
  chipRow: { position: 'absolute', top: 146, left: 24, right: 24, alignItems: 'center' },
  slideChip: { maxWidth: '100%', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  slideChipText: { fontFamily: F.semibold, fontSize: 14.5, lineHeight: 19 },
  transcript: { position: 'absolute', top: TRANSCRIPT_TOP, left: 0, right: 0, height: TRANSCRIPT_BOTTOM - TRANSCRIPT_TOP, overflow: 'hidden' },
  preview: { position: 'absolute', left: 28, right: 28 },
  previous: { top: 2, height: 44, paddingTop: 9 },
  current: { position: 'absolute', top: 63, left: 28, right: 28, height: 156, alignItems: 'center', justifyContent: 'center' },
  currentText: { fontFamily: F.display, fontSize: 28, lineHeight: 36.4, letterSpacing: -0.3, textAlign: 'center' },
  next: { top: 230, height: 62, paddingTop: 5 },
  previewText: { fontFamily: F.medium, fontSize: 18, lineHeight: 26, textAlign: 'center' },
  noTranscript: { position: 'absolute', top: 270, left: 32, right: 32, minHeight: 140, alignItems: 'center', justifyContent: 'center' },
  noTranscriptText: { fontFamily: F.medium, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  notice: { position: 'absolute', left: 24, right: 24, top: 500, minHeight: 34, fontFamily: F.medium, fontSize: 13.5, textAlign: 'center' },
  scrubberHit: { position: 'absolute', left: 24, right: 24, top: 548, height: 50, gap: 8 },
  trackRow: { height: 24, flexDirection: 'row', gap: 3, alignItems: 'center' },
  trackSegment: { flex: 1, minWidth: 2, height: 4, borderRadius: 2, overflow: 'hidden' }, trackFill: { height: 4, borderRadius: 2 },
  times: { flexDirection: 'row', justifyContent: 'space-between' }, timeText: { fontFamily: F.semibold, fontSize: 14.5, lineHeight: 18, fontVariant: ['tabular-nums'] },
  controls: { position: 'absolute', left: 0, right: 0, top: 610, height: 72, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 44 },
  skip: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  play: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
});
