// Claude (Anthropic), 2026-12-05: the Motion Lab's release rule for back drags and its upward pull that raises Audience
// Q&A, for the review pages (see design/waterDrop.ts). Presentation only: where each gesture goes is unchanged.
import { BACK_T } from '../domain/gestures';
import { useContext, useState } from 'react';
import { withTiming, type SharedValue } from 'react-native-reanimated';
import { useFrame } from '../design/frame';
import { useBackDrag } from '../design/pageClosing';
import { PageOriginContext } from '../design/frameContext';
import { BACK_FADE_Y, REVIEW_PAGE_SWIPE } from '../domain/gestures';
import { EASE_SCREEN, FRAME_H } from '../design/tokens';
import { backLength, backReleaseCloses } from '../design/waterDrop';

/** A PanResponder speed (pixels per millisecond) in design points per second. */
export const pointsPerSecond = (vy: number, scale: number) => vy * 1000 / Math.max(0.01, scale);

/** Whether letting go of a back drag of `distance` design points at `vy` (pixels per millisecond, + is down) closes the
 * page. Audience Q&A, which rises from the bottom, measures the drag over its full height. */
export function useWaterBack(fromBottom = false) {
  const frame = useFrame();
  const len = backLength(frame.compact ? 760 : FRAME_H, fromBottom);
  return (distance: number, vy: number, inPoints = false) => {
    const speed = Number.isFinite(vy) ? inPoints ? vy : pointsPerSecond(vy, frame.s) : 0;
    return backReleaseCloses(Math.max(0, distance), speed, len);
  };
}

/** Claude (Anthropic), Build 102 port of Jaewon's water drop: a page's downward back drag. On a Water drop page the
 * page follows the finger (the shell shrinks it toward its origin), letting go uses the lab's release rule, and a
 * confirmed back closes at once with the Water drop; elsewhere the page keeps its fade (90 points, faded over 180). */
export function useWaterDrag(fadeY: SharedValue<number>, active: boolean, visit: number, fromBottom = false) {
  const origin = useContext(PageOriginContext);
  const [water] = useState(() => !!origin?.water);
  const update = useBackDrag(fadeY, active, visit);
  const rule = useWaterBack(fromBottom);
  return {
    water,
    /** Follow the finger, `distance` design points down. */
    move: (distance: number) => {
      const d = Math.max(0, distance);
      if (water) { fadeY.set(d); update(d); } else fadeY.set(Math.min(BACK_FADE_Y, d));
    },
    /** Whether letting go after `distance` design points at `vy` (pixels per ms, or points per second with `inPoints`)
     * goes back. */
    closes: (distance: number, vy: number, inPoints = false) => water ? rule(distance, vy, inPoints) : distance > BACK_T,
    /** The finger let go short: the page springs back open. */
    reset: () => {
      fadeY.set(withTiming(0, { duration: REVIEW_PAGE_SWIPE.resetMs, easing: EASE_SCREEN }));
      if (water) update(0);
    },
  };
}
