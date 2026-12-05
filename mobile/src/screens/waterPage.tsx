// Claude (Anthropic), 2026-12-05: one page of the shell in the Motion Lab's Water drop. The page opens out of the
// control that opened it, follows a back drag (p = 1 − distance / length) or an upward pull while the finger is down,
// springs back open when the finger lets go short of the lab's release rule, and closes back into its origin. While it
// moves it drives the page beneath (it steps back and darkens). See design/WaterLayer.tsx and design/waterDrop.ts.
import { useContext, useEffect, useLayoutEffect, type ReactNode } from 'react';
import * as Reanimated from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { FRAME_W } from '../design/tokens';
import { playSound } from '../design/feedback';
import { BackDragContext } from '../design/pageClosing';
import { DIR_CODE, PageMotionContext, releaseVelocity } from '../design/pageMotion';
import { useWaterMotion, WaterFrame, type WaterControl } from '../design/WaterLayer';
import { backLength, dragProgress, farthestCorner, pullHolds, pullProgress } from '../design/waterDrop';

const R = Reanimated as Partial<typeof Reanimated>;
const useAnimatedReaction: typeof Reanimated.useAnimatedReaction = R.useAnimatedReaction ?? (() => undefined);
const useSharedValue: typeof Reanimated.useSharedValue = R.useSharedValue ?? (((value: unknown) => ({ value, get: () => value, set: () => undefined })) as unknown as typeof Reanimated.useSharedValue);
const runOnJS: typeof Reanimated.runOnJS = R.runOnJS ?? (fn => fn) as typeof Reanimated.runOnJS;

const NOT_DRIVING = -10, AT_REST = -20;

export function WaterPage({ visit, origin, opens, height, surface, ghost, fromBottom, active, drives, pull, register, children }: {
  visit: number; origin: { x: number; y: number; v?: number; initialProgress?: number; sound?: number }; opens: boolean; height: number;
  surface: string; ghost: string; fromBottom: boolean; active: boolean; drives: boolean;
  /** The finger's vertical travel (points, negative is up) while it is still raising this page; null otherwise. */
  pull: SharedValue<number> | null;
  register: (visit: number, control: WaterControl | null) => void; children: ReactNode;
}) {
  const control = useWaterMotion(opens ? origin.initialProgress ?? 0 : 1);
  const { motion } = control;
  const drag = useContext(BackDragContext);
  const pageMotion = useContext(PageMotionContext);
  const dragging = useSharedValue(0);
  const len = backLength(height, fromBottom);
  useLayoutEffect(() => {
    register(visit, control);
    return () => register(visit, null);
  }, [register, visit, control]);
  // A tapped page opens at once, with its sound; a pulled page waits for the finger to let go (the shell plays its sound
  // when it commits).
  useEffect(() => {
    if (!opens || pull) return;
    playSound('open', { quietAfter: 140, speed: origin.sound ?? 1 });
    control.animate(1, origin.v ?? 0, { stagger: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // An upward pull holds the page where the finger is, until the finger lets go.
  const wake = control.wake;
  useAnimatedReaction(
    () => { 'worklet'; return pull ? pull.get() : NaN; },
    dy => {
      'worklet';
      if (!pullHolds(dy, motion.anim.get(), motion.closing.get())) return;
      if (!motion.moving.get()) runOnJS(wake)();
      motion.anim.set(0); motion.stag.set(0); motion.v.set(0); motion.moving.set(1);
      motion.p.set(pullProgress(dy, height));
    },
    [pull, height],
  );
  // A back drag on this page pulls it toward its origin; letting go short of the release rule springs it back open.
  const springBack = () => { control.animate(1, -releaseVelocity().vy / len); };
  useAnimatedReaction(
    () => { 'worklet'; return !drag || !active ? -1 : drag.visit.get() === visit ? drag.x.get() : -1; },
    x => {
      'worklet';
      if (x < 0 || motion.closing.get()) return;
      if (x > 0) {
        if (!dragging.get()) runOnJS(wake)();
        dragging.set(1);
        motion.anim.set(0); motion.stag.set(0); motion.v.set(0); motion.moving.set(1);
        motion.p.set(dragProgress(1, x, len));
      } else if (dragging.get()) {
        dragging.set(0);
        runOnJS(springBack)();
      }
    },
    [active, visit, len],
  );
  // While it moves, the page beneath steps back with it.
  useAnimatedReaction(
    () => { 'worklet'; return !drives || !pageMotion ? NOT_DRIVING : motion.moving.get() ? motion.p.get() : AT_REST; },
    (now, before) => {
      'worklet';
      if (!pageMotion) return;
      if (now > -5) { pageMotion.p.set(now); pageMotion.dir.set(DIR_CODE.center); }
      else if (now === AT_REST && before !== null && before !== undefined && before > -5) pageMotion.dir.set(0);
    },
    [drives],
  );
  return <WaterFrame motion={motion} live={control.live} ox={origin.x} oy={origin.y} rmax={farthestCorner(origin.x, origin.y, FRAME_W, height)}
    width={FRAME_W} height={height} surface={surface} ghost={ghost} pointerEvents="box-none">{children}</WaterFrame>;
}
