import { useAnimatedReaction, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { BACK_FADE_Y, REVIEW_PAGE_SWIPE } from '../domain/gestures';
import { useSwipeThreshold } from '../design/pageMotion';
import { useFrame } from '../design/frame';
import { FRAME_H } from '../design/tokens';
import { backLength } from '../design/waterDrop';
import { useShell, type ScreenName } from './shared';

/** Hand off pinned hints with the page fade. Incoming hints belong to the actual visible return destination. */
export function usePageFooter(active: boolean, distance?: SharedValue<number>, destination?: ScreenName) {
  const { nav, footerHandoff } = useShell();
  const exit = footerHandoff?.exit;
  const epoch = footerHandoff?.epoch;
  const visit = nav.visit;
  const underlay = footerHandoff?.underlay;
  const incoming = !active && !!underlay && underlay.visit === visit;
  const outgoing = active && !!underlay && underlay.screen === destination && underlay.deckId === nav.deckId;
  // Claude (Anthropic), 2026-12-04: one tick where releasing the swipe would commit it, and one if it falls back. A Water
  // drop page commits where the Motion Lab does: once it is pulled 28% of the way back (2026-12-05).
  const frame = useFrame();
  const water = !!nav.origin?.water;
  const commitAt = water ? 0.28 * backLength(frame.compact ? 760 : FRAME_H, nav.screen === 'qa') : REVIEW_PAGE_SWIPE.distance;
  useSwipeThreshold(distance, active, commitAt);
  useAnimatedReaction(
    () => outgoing && distance ? Math.max(0, Math.min(1, distance.value / BACK_FADE_Y)) : 0,
    progress => {
      if (exit && outgoing && epoch !== undefined && epoch >= exit.value.epoch) exit.set({ epoch, progress });
    },
  );
  const style = useAnimatedStyle(() => {
    // A page that shrinks back into its origin keeps its hints, as in the Motion Lab.
    if (active) return { opacity: nav.origin?.ripple || water ? 1 : Math.max(0, 1 - 2 * Math.max(0, distance?.value ?? 0) / BACK_FADE_Y) };
    const transition = exit?.value;
    const progress = incoming && transition?.epoch === epoch ? transition?.progress ?? 0 : 0;
    return { opacity: Math.max(0, 2 * progress - 1) };
  });
  return { visible: active || incoming, style };
}
