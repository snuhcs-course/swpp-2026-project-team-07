// Claude (Anthropic), 2026-12-04: where pages open from, and when UI sounds may play.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { resolve, load } from './helpers/library-screen-loader.mjs';

registerHooks({ resolve, load });
const { entryDirFor, originFromTrack, PAGE_SPRING } = await import('../src/design/pageMotion.tsx');
const { takeOrigin, touchEnded, touchOriginMeasured, touchStarted } = await import('../src/design/touchTrack.ts');
const { haptic, playSound, setSoundsEnabled, soundAllowed, stopSound } = await import('../src/design/feedback.ts');
const { useBugReportRecordingGuard } = await import('../src/features/recording/bugReportGuard.ts');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const tap = (x, y, end = 1000) => ({ x0: x, y0: y, x, y, r0: 22, t0: end - 120, end, moves: [[end - 120, x, y]], used: false });
const swipe = (dx, dy, ms = 120) => {
  const moves = Array.from({ length: 7 }, (_, i) => [1000 + (i * ms) / 6, 200 + (dx * i) / 6, 500 + (dy * i) / 6]);
  return { x0: 200, y0: 500, x: 200 + dx, y: 500 + dy, t0: 1000, end: 1000 + ms, moves, used: false };
};

test('a tap opens its page from the nearest edge or bottom corner, or out of the touch itself', () => {
  assert.equal(entryDirFor(40, 80), 'left');
  assert.equal(entryDirFor(350, 80), 'right');
  assert.equal(entryDirFor(338, 716), 'corner-br');
  assert.equal(entryDirFor(60, 716), 'corner-bl');
  assert.equal(entryDirFor(195, 716), 'bottom');
  assert.equal(entryDirFor(195, 400), 'center');
  assert.deepEqual(originFromTrack(tap(338, 716), 1100), { x: 338, y: 716, radius: 22, dir: 'corner-br', v: 0 });
});

test('a navigation origin is the measured control centre and retains its measured radius', () => {
  touchStarted(338, 716);
  touchOriginMeasured(182, 244, 31);
  touchEnded();
  assert.deepEqual(takeOrigin(), { x: 182, y: 244, radius: 31, dir: 'center', v: 0 });
});

test('a swipe hands the next page its direction and speed', () => {
  const up = originFromTrack(swipe(0, -240), 1200);
  assert.equal(up.dir, 'bottom');
  assert.ok(up.v > 0 && up.v <= 6, 'an upward fling raises the page with its speed');
  assert.equal(originFromTrack(swipe(-200, 10), 1200).dir, 'right');
  assert.equal(originFromTrack(swipe(200, 10), 1200).dir, 'left');
  assert.equal(originFromTrack(swipe(0, 200), 1200).dir, 'center');
});

test('only a touch that just ended opens a page from its origin', () => {
  assert.equal(originFromTrack(null, 1000), null);
  assert.equal(originFromTrack(tap(100, 100), 1500), null, 'too long after release');
  assert.equal(originFromTrack({ ...tap(100, 100), used: true }, 1100), null, 'already used by an earlier page');
  const held = { ...tap(195, 716), end: 0, t0: 1000 };
  assert.equal(originFromTrack(held, 2000).dir, 'bottom', 'a hold can open a page while the finger is down');
  assert.equal(originFromTrack(held, 4000), null);
  assert.ok(PAGE_SPRING.stiffness > 150 && PAGE_SPRING.damping > 14, 'the Edges and corners spring');
});

test('UI sounds never play while a microphone is open, except the countdown before it opens', async () => {
  setSoundsEnabled(true);
  assert.equal(soundAllowed(), true);
  function Recorder({ busy }) { useBugReportRecordingGuard(busy); return null; }
  let tree;
  await act(async () => { tree = create(React.createElement(Recorder, { busy: true })); });
  try {
    assert.equal(soundAllowed(), false);
    assert.equal(soundAllowed({ whileBusy: true }), true);
  } finally {
    await act(async () => tree.unmount());
  }
  assert.equal(soundAllowed(), true);
  setSoundsEnabled(false);
  assert.equal(soundAllowed({ whileBusy: true }), false);
  setSoundsEnabled(true);
  // Without the native modules (as in Node), sounds and haptics do nothing and never throw.
  assert.doesNotThrow(() => { playSound('tick'); playSound('open', { quietAfter: 100 }); stopSound('charge'); haptic('segment-tick'); });
});

// Claude (Anthropic), 2026-12-04: going back plays the opening in reverse, a faster flick moves and sounds faster,
// and a swiped card waits off screen until the next one has been drawn.
const { BackDragContext, closeTarget, closingDuration, closingFrame, closingTransformOrigin, dragRadius, dragShare, isClosingPage, OVERLAY_CLOSED, radiusProgress, rippleClipLayout, useBackDrag } = await import('../src/design/pageClosing.ts');
const { speedFactor } = await import('../src/design/pageMotion.tsx');
const { soundTier } = await import('../src/design/feedback.ts');
const { useHorizontalSwipeMotion } = await import('../src/screens/swipeMotion.ts');
const { setSlideTileOrigin, originForShownSlide } = await import('../src/design/slideTileOrigins.ts');
const { scoreLevelColor } = await import('../src/features/feedback/presentationScoreDisplay.ts');

test('back transitions retain the measured target and use a fixed circular clip', () => {
  assert.deepEqual(closeTarget({ x: 338, y: 716, radius: 31, dir: 'corner-br', ripple: true, color: '#ffc857' }),
    { x: 338, y: 716, radius: 31, dir: 'center', ripple: true, color: '#ffc857' }, 'the target is the control centre, independent of corner direction');
  assert.deepEqual(closeTarget({ x: 40, y: 80, radius: 20, dir: 'left', ripple: true }),
    { x: 40, y: 80, radius: 20, dir: 'center', ripple: true }, 'side entries use the same circle geometry');
  assert.deepEqual(closeTarget(null), { x: 195, y: 804, radius: 22, dir: 'center', ripple: false }, 'without a touch it contracts into the hint row');
  assert.equal(closingTransformOrigin(closeTarget({ x: 338, y: 716, dir: 'corner-br' })), 'left top');
  assert.equal(closingTransformOrigin(closeTarget({ x: 200, y: 300, dir: 'center' })), 'left top');
  const end = closingFrame(1, 1, 200, 300, 0, 0, 390, 844);
  assert.equal(Math.round(end.sx * 390), 44, 'it ends as the 44-point blob it opened from');
  assert.equal(end.tx, 178);
  assert.equal(end.ghost, 1, 'the surface blob covers the page at its close point');
  assert.equal(end.opacity, 0);
  const dragged = closingFrame(0.3, 1, 200, 300, 0, 0, 390, 844);
  assert.equal(dragged.ghost, 0, 'while the finger is down the page keeps its content');
  assert.equal(dragged.opacity, 1, 'and never fades');
  assert.ok(dragged.sx < 1);
  assert.equal(closeTarget({ x: 194, y: 660, dir: 'bottom' }).dir, 'center', 'a bottom-entry page closes as a point ripple');
  const target = closeTarget({ x: 36, y: 284, radius: 28, dir: 'center', ripple: true });
  const bounds = rippleClipLayout(target, 844, 390);
  assert.equal(bounds.left + bounds.outer, target.x);
  assert.equal(bounds.top + bounds.outer, target.y);
  assert.ok(bounds.outer >= Math.hypot(390 - target.x, 844 - target.y), 'the fixed circle reaches the farthest corner');
  assert.equal(dragRadius(150, 28, 700), 550, 'drag distance subtracts directly from radius');
  assert.equal(radiusProgress(dragRadius(150, 28, 700), 28, 700), 150 / (700 - 28));
  assert.equal(dragRadius(1200, 28, 700), 28, 'radius never contracts below the measured control');
  assert.ok(isClosingPage('feedback') && isClosingPage('qa') && !isClosingPage('rehearse') && !isClosingPage('home'));
});

test('active pages publish the responder distance directly to the shell closer', async () => {
  const drag = { visit: { current: 17, get() { return this.current; }, set(value) { this.current = value; } },
    x: { current: 0, get() { return this.current; }, set(value) { this.current = value; } } };
  let update;
  function Probe({ active, visit }) { update = useBackDrag(undefined, active, visit); return null; }
  let tree;
  await act(async () => { tree = create(React.createElement(BackDragContext.Provider, { value: drag },
    React.createElement(Probe, { active: true, visit: 17 }))); });
  update(164);
  assert.equal(drag.visit.current, 17);
  assert.equal(drag.x.current, 164);
  await act(async () => tree.update(React.createElement(BackDragContext.Provider, { value: drag },
    React.createElement(Probe, { active: false, visit: 17 }))));
  update(220);
  assert.equal(drag.x.current, 0, 'deactivating the page clears its abandoned drag before the next page uses the shell');
  await act(async () => tree.unmount());
  assert.equal(drag.x.current, 0, 'unmounting a replaced page clears its abandoned drag');
});

test('a faster flick finishes sooner, at most twice as fast, with a matching shorter sound', () => {
  const target = closeTarget({ x: 200, y: 300, dir: 'center' });
  assert.equal(closingDuration(target), 380);
  assert.equal(closingDuration(target, 0.3), 266, 'a back drag already played part of it');
  assert.equal(closingDuration(target, 0, 2), 190);
  assert.equal(closingDuration(target, 0, 5), 190, 'never more than twice the usual speed');
  assert.deepEqual([600, 1000, 1750, 2500, 9000].map(speedFactor), [1, 1, 1.5, 2, 2]);
  assert.deepEqual([1, 1.4, 1.8, 2].map(soundTier), [0, 1, 2, 2]);
  assert.equal(dragShare(target), 0.3);
  assert.equal(OVERLAY_CLOSED, 600);
});

test('slide ripples use the slide grade colour and close into the currently shown slide tile', () => {
  const palette = { bad: '#f66', warn: '#fa3', gold: '#fd5', good: '#3c9', secondary: '#aaa' };
  const expected = { beginning: palette.bad, emerging: palette.warn, competent: palette.gold, advanced: palette.good };
  for (const [level, color] of Object.entries(expected)) {
    const tile = { x: 76, y: 310, radius: 24, dir: 'center', v: 0, ripple: true };
    setSlideTileOrigin('deck', 4, tile);
    const origin = originForShownSlide('deck', 4, { x: 20, y: 20, radius: 22, dir: 'center', v: 0, ripple: true },
      scoreLevelColor(level, palette));
    assert.equal(origin.color, color);
    assert.deepEqual([origin.x, origin.y, origin.radius], [tile.x, tile.y, tile.radius]);
  }
  const fallback = originForShownSlide('deck', 9, { x: 20, y: 20, radius: 22, dir: 'center', v: 0, ripple: true });
  assert.deepEqual(fallback, { x: 20, y: 20, radius: 22, dir: 'center', v: 0, ripple: true }, 'an unmeasured tile uses the opening tile');
});

test('a swiped card waits off screen until the next card has been drawn, then slides in', async () => {
  let motion;
  function Probe() { motion = useHorizontalSwipeMotion({ slideOnly: true }); return null; }
  const frames = [], raf = globalThis.requestAnimationFrame, caf = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = callback => { frames.push(callback); return frames.length; };
  globalThis.cancelAnimationFrame = () => {};
  let tree;
  try {
    await act(async () => { tree = create(React.createElement(Probe)); });
    await act(async () => motion.exitTo(-390, () => motion.enterFrom(72)));
    assert.equal(motion.x.get(), -390, 'the outgoing card is off screen when the next card is committed');
    await act(async () => frames.shift()());
    assert.equal(motion.x.get(), -390, 'and stays there for the next card\'s first frame');
    await act(async () => frames.shift()());
    assert.equal(motion.x.get(), 0, 'then the next card slides in');
  } finally {
    globalThis.requestAnimationFrame = raf; globalThis.cancelAnimationFrame = caf;
    if (tree) await act(async () => tree.unmount());
  }
});
