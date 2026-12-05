// Claude (Anthropic), 2026-12-05: the language switch's slow rings and the theme switch's flood (design/waterRipple.ts).
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { resolve, load } from './helpers/library-screen-loader.mjs';

registerHooks({ resolve, load });
const r = await import('../src/design/waterRipple.ts');
const w = await import('../src/design/waterDrop.ts');
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);

test('the language rings take 1.4 s to reach the far corner, fast out of the icon and slowing down', () => {
  assert.deepEqual(r.languageRipple(0), { p: 0, v: 3 / 1.4 });
  assert.deepEqual(r.languageRipple(1.4), { p: 1, v: 0 });
  assert.deepEqual(r.languageRipple(3), { p: 1, v: 0 });
  const early = r.languageRipple(0.2), late = r.languageRipple(1.1);
  assert.ok(early.v > late.v && late.v > 0);
  assert.ok(early.p > 0.2, 'eased out: ahead of linear early on');
  // The slowest ring leaves 0.28 s after the first; the run ends when it has faded.
  assert.deepEqual(r.LANGUAGE_RINGS.map(ring => ring.lag), [0, 0.14, 0.28]);
  close(r.LANGUAGE_RIPPLE_END, 1.68);
  assert.ok(r.LANGUAGE_RIPPLE_MS > 720, 'slower than the old 720 ms sweep');
});

test('rings ripple with speed, calm as they spread and stay round near the icon, then fade out', () => {
  const fast = r.ringAmplitude(0.3, 2.5, 200), slow = r.ringAmplitude(0.3, 0, 200);
  close(fast, 26 * (1 - 0.18));
  close(slow, 4 * (1 - 0.18));
  assert.ok(r.ringAmplitude(0.3, 2.5, 20) < fast / 3, 'a small ring is not a star');
  assert.equal(r.ringAmplitude(0, 3, 0), 0);
  assert.equal(r.ringFade(0.5), 1);
  close(r.ringFade(0.875), 0.5);
  assert.equal(r.ringFade(1), 0);
  const d = r.ringPath(40, 75, 100, 5, 0.3, 8);
  const points = d.slice(2).split(' L ');
  assert.equal(points.length, 9);
  assert.equal(points[0], points[8], 'the ring closes on itself');
  close(r.ringReach(40, 75, 390, 844), Math.hypot(350, 769) * 1.04);
});

test('the theme flood covers the screen before the theme changes', () => {
  assert.equal(r.floodCovers(0.99), false);
  assert.equal(r.floodCovers(1), true);
  // At full progress the edge's troughs are past the farthest corner, so the whole screen is the new colour.
  const rmax = w.farthestCorner(350, 75, 390, 844), e = w.waterEdge(1, 3, rmax);
  assert.ok(e.r - e.amp > rmax);
  assert.equal(r.floodPath(350, 75, 0.5, 1, rmax, 0.2), w.waterPath(350, 75, w.waterEdge(0.5, 1, rmax).r, w.waterEdge(0.5, 1, rmax).amp, 1.4));
  assert.equal(r.FLOOD_FADE_MS, 320);
});

// On the phone a worklet runs on the UI thread from its source text. A default parameter there is evaluated before the
// worklet's captured constants exist, so a default that reads one throws and closes the app (the language switch did,
// 2026-12-05). The web preview and these tests run worklets as plain JavaScript, so they cannot catch it at run time.
test('no worklet has a default parameter that reads a constant', async () => {
  const { readFileSync, readdirSync, statSync } = await import('node:fs');
  const { join } = await import('node:path');
  const files = [];
  const walk = dir => { for (const name of readdirSync(dir)) { const path = join(dir, name); if (statSync(path).isDirectory()) walk(path); else if (/\.tsx?$/.test(name)) files.push(path); } };
  walk(new URL('../src', import.meta.url).pathname);
  const literal = /^(true|false|null|undefined|-?[\d.]+|'[^']*'|"[^"]*")$/;
  const found = [];
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    const heads = [...source.matchAll(/function\s*\w*\s*\(([^)]*)\)\s*(?::[^{]*)?\{\s*'worklet'/gs), ...source.matchAll(/\(([^()]*)\)\s*(?::[^=]*)?=>\s*\{\s*'worklet'/gs)];
    for (const head of heads) for (const param of head[1].split(',')) {
      const value = param.includes('=') ? param.split('=').slice(1).join('=').trim() : null;
      if (value !== null && !literal.test(value)) found.push(`${file}: ${param.trim()}`);
    }
  }
  assert.deepEqual(found, []);
});

test('the language rings use their own constants when called without them, as the UI thread calls them', () => {
  assert.deepEqual(r.languageRipple(0.7), r.languageRipple(0.7, r.LANGUAGE_RIPPLE_MS / 1000));
  assert.equal(r.ringPath(0, 0, 10, 0, 0).split(' L ').length, r.RING_POINTS + 1);
});
