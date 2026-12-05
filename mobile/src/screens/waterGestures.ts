// Claude (Anthropic), 2026-12-05: the Motion Lab's release rule for back drags and its upward pull that raises Audience
// Q&A, for the review pages (see design/waterDrop.ts). Presentation only: where each gesture goes is unchanged.
import { useRef } from 'react';
import { useFrame } from '../design/frame';
import { getHintOrigin } from '../design/hintOrigins';
import { FRAME_H, FRAME_W } from '../design/tokens';
import { backLength, backReleaseCloses } from '../design/waterDrop';
import { useShell, type NavState } from './shared';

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

/** A finger that has not moved for this long before it lifts has stopped: its release speed is 0, whatever speed the
 * gesture last reported. */
export const STILL_MS = 80;
/** Movement smaller than this (design points) is the finger resting, not moving. */
const STILL_POINTS = 2;

/** An upward swipe that raises Audience Q&A out of the page's "↑" hint while the finger moves. `move` returns true once
 * the swipe is a pull; `release` returns null when it was not, otherwise whether Q&A opened. Every pull ends open or
 * back in the hint: a terminated gesture (`cancel`) decides from where the finger was, and `reset` (call it when a new
 * gesture is granted) forgets a pull whose release never came, which the shell has settled itself. */
export function useQaPull(hint: string, patch: () => Partial<Omit<NavState, 'screen' | 'visit'>>, now: () => number = Date.now) {
  const { pull } = useShell();
  const frame = useFrame();
  const pulling = useRef(false);
  // The finger's latest travel, and where and when it last really moved.
  const last = useRef({ distance: 0, anchor: 0, at: 0 });
  const settle = (distance: number, speed: number) => {
    pulling.current = false;
    return !!pull && pull.release(Math.min(0, distance), speed);
  };
  return {
    move: (distance: number) => {
      if (!pull) return false;
      if (!pulling.current) {
        if (distance >= 0) return false;
        // An earlier pull is still shrinking back: this swipe catches the next one once it has.
        if (pull.busy()) return true;
        const height = frame.compact ? 760 : FRAME_H;
        if (!pull.start(patch(), getHintOrigin(hint) ?? { x: FRAME_W / 2, y: height - 40, radius: 22 })) return true;
        pulling.current = true;
        last.current = { distance, anchor: distance, at: now() };
      } else if (!pull.active()) return true;
      last.current.distance = distance;
      if (Math.abs(distance - last.current.anchor) >= STILL_POINTS) { last.current.anchor = distance; last.current.at = now(); }
      pull.move(Math.min(0, distance));
      return true;
    },
    release: (distance: number, vy: number) => {
      if (!pulling.current || !pull) return null;
      const still = now() - last.current.at > STILL_MS;
      return settle(distance, still || !Number.isFinite(vy) ? 0 : pointsPerSecond(vy, frame.s));
    },
    cancel: () => {
      if (!pulling.current || !pull) return null;
      return settle(last.current.distance, 0);
    },
    reset: () => { pulling.current = false; },
    isPulling: () => pulling.current,
  };
}
