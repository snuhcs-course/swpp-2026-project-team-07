// Claude (Anthropic), 2026-12-05: the Motion Lab's Water drop, checked against the lab's own numbers
// (outloud-motion-lab.html: RENDER.water, stepSpring, springAt, stagger, depth, drag and release).
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { resolve, load } from './helpers/library-screen-loader.mjs';

registerHooks({ resolve, load });
const w = await import('../src/design/waterDrop.ts');
const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);

test('the spring steps like the lab and agrees with its closed form', () => {
  // The lab steps at 240 Hz; from rest it follows springAt.
  let p = 0, v = 0;
  for (let i = 0; i < 60; i++) ({ p, v } = w.stepSpring(p, v, 1, w.WATER.zeta, w.WATER.resp, 1 / 60));
  close(p, w.springAt(1, w.WATER.zeta, w.WATER.resp), 2e-3);
  // It overshoots (bounce 0.55) and then settles by the lab's rule.
  let peak = 0; p = 0; v = 0;
  for (let i = 0; i < 240; i++) { ({ p, v } = w.stepSpring(p, v, 1, w.WATER.zeta, w.WATER.resp, 1 / 120)); peak = Math.max(peak, p); }
  assert.ok(peak > 1.1 && peak < 1.2, `overshoot ${peak}`);
  assert.ok(w.settled(p, v, 1));
  // A closing spring is stiffer and quicker.
  assert.deepEqual(w.closingParams(0.55, 0.62), { zeta: 0.77, resp: 0.62 * 0.82 });
  assert.deepEqual(w.closingParams(0.9, 0.5), { zeta: 1, resp: 0.41 });
  assert.equal(w.springAt(0, 0.55, 0.62), 0);
  close(w.springAt(5, 1, 0.5), 1, 1e-9);
});

test('the edge grows past the farthest corner, ripples with speed and calms as it fills', () => {
  const rmax = w.farthestCorner(314, 726.5, 390, 844);
  close(rmax, Math.hypot(314, 726.5));
  assert.deepEqual(w.waterEdge(0, 0, rmax), { r: 0, amp: 0 });
  const open = w.waterEdge(1, 0, rmax);
  close(open.r, rmax * 1.05);
  close(open.amp, 5 * 0.25);
  const fast = w.waterEdge(0.3, 3, rmax), slow = w.waterEdge(0.3, 0, rmax);
  close(fast.amp, 35 * (1 - 0.75 * 0.3));
  close(slow.amp, 5 * (1 - 0.75 * 0.3));
  // A small circle ripples less (amp × r / 40).
  const tiny = w.waterEdge(0.02, 3, rmax);
  close(tiny.amp, 35 * (1 - 0.015) * Math.min(1, tiny.r / 40));
  const path = w.waterPath(100, 200, 50, 5, 0);
  assert.match(path, /^M /);
  assert.match(path, / Z$/);
  assert.equal(path.split(' L ').length, w.WATER_POINTS);
  // Its first point lies on the edge at angle 0.
  const [x, y] = path.slice(2).split(' L ')[0].split(' ').map(Number);
  close(x, 100 + w.waterRadiusAt(50, 5, 0, 0), 0.05);
  close(y, 200, 0.05);
  assert.equal(w.waterRadiusAt(1, 50, Math.PI / 12, 0), Math.max(0, 1 + 50 * (0.62 * Math.sin(Math.PI / 2) + 0.38 * Math.sin(Math.PI / 4))));
  assert.equal(w.waterRadiusAt(0, 5, 3 * Math.PI / 12, 0), 0, 'the edge never turns inside out');
});

test('the control colour gives way to the page while the page squashes with its speed', () => {
  assert.equal(w.waterGhost(0), 1);
  assert.equal(w.waterGhost(0.04), 1);
  close(w.waterGhost(0.265), 0.5);
  assert.equal(w.waterGhost(0.49), 0);
  assert.equal(w.waterContent(0.2), 0);
  close(w.waterContent(0.425), 0.5);
  assert.equal(w.waterContent(0.65), 1);
  assert.equal(w.waterContent(1.1), 1);
  close(w.waterSquash(2), 0.036);
  assert.equal(w.waterSquash(10), 0.05);
  assert.equal(w.waterSquash(-10), -0.05);
});

test('the page behind steps back and darkens, less under a sheet', () => {
  close(w.underScale(1), 0.94);
  close(w.underScale(2), 1 - 0.06 * 1.15);
  close(w.underScale(1, true), 0.965);
  close(w.underShade(0.5), 0.225);
  close(w.underShade(1, true), 0.6);
});

test('content follows a tapped opening in a ripple, 30 ms apart', () => {
  assert.equal(w.staggers(0, 0), true);
  assert.equal(w.staggers(0, 0.5), false, 'a flicked opening does not stagger');
  assert.equal(w.staggers(0.3, 0), false, 'a pulled page does not stagger');
  assert.deepEqual(w.staggerFrame(0.05, 0, 0.55, 0.62), { translateY: 26, scale: 0.94, opacity: 0 });
  const later = w.staggerFrame(0.2, 1, 0.55, 0.62), sooner = w.staggerFrame(0.2, 0, 0.55, 0.62);
  assert.ok(sooner.translateY < later.translateY, 'each block follows the one before');
  const landed = w.staggerFrame(3, 6, 0.55, 0.62);
  close(landed.translateY, 0, 0.01);
  assert.equal(landed.opacity, 1);
  close(w.staggerEnd(7, 0.62), 0.05 + 0.21 + 1.612);
});

test('drags and pulls follow the lab: 70% of the page back, the full height for Q&A, 80% to raise it', () => {
  assert.equal(w.backLength(844), 844 * 0.7);
  assert.equal(w.backLength(844, true), 844);
  assert.equal(w.backLength(844, false, 400), 400);
  close(w.dragProgress(1, 590.8 * 0.28, 590.8), 0.72);
  close(w.dragProgress(1, -100, 500), 1 + 0.2 * 0.22, 1e-9);
  assert.equal(w.dragProgress(1, 2000, 500), -0.02);
  // Slow releases commit once 28% back; a flick up keeps the page, a hard flick down closes it from anywhere.
  assert.equal(w.releaseCloses(0.71, 0), true);
  assert.equal(w.releaseCloses(0.73, 0), false);
  assert.equal(w.releaseCloses(0.5, 0.95), false);
  assert.equal(w.releaseCloses(0.95, -1.8), true);
  assert.equal(w.backReleaseCloses(170, 0, 590.8), true);
  assert.equal(w.backReleaseCloses(160, 0, 590.8), false);
  assert.equal(w.backReleaseCloses(40, 1100, 590.8), true);
  assert.equal(w.releaseSpeed(1, 1, 500), -2);
  assert.equal(w.releaseSpeed(undefined, 1, 500), 0);
  assert.equal(w.releaseSpeed(Number.NaN, 1, 500), 0);
  close(w.pullProgress(-0.8 * 844 * 0.5, 844), 0.5);
  close(w.pullProgress(-0.8 * 844 * 1.4, 844), 1 + 0.4 * 0.25);
  assert.equal(w.pullProgress(50, 844), 0);
  assert.equal(w.pullOpens(0.3, 0), true);
  assert.equal(w.pullOpens(0.2, 1.2), true);
  assert.equal(w.pullOpens(0.2, 0), false);
  assert.deepEqual(w.fallbackOrigin(844), { x: 195, y: 796 });
});

test('an edge that cannot be seen is not redrawn', () => {
  // Hidden only once the content is fully shown and its circle reaches past every corner.
  assert.equal(w.edgeHidden(900, 10, 800, 1), true);
  assert.equal(w.edgeHidden(900, 10, 800, 0.9), false, 'the page colour still shows through fading content');
  assert.equal(w.edgeHidden(805, 10, 800, 1), false, 'a corner still sits between the circle and the edge');
});
