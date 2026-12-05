// Claude (Anthropic), 2026-12-05: a page keeps its copy of hook data until what it shows changes.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { resolve, load } from './helpers/library-screen-loader.mjs';

registerHooks({ resolve, load });
const { keepIfSame } = await import('../src/screens/keepIfSame.ts');

test('an equal new object keeps the copy; a change replaces it', () => {
  const kept = { score: 91, items: [{ s: 88 }], refresh: () => 1 };
  assert.equal(keepIfSame(kept, kept), kept);
  assert.equal(keepIfSame(kept, { score: 91, items: [{ s: 88 }], refresh: () => 2 }), kept, 'functions do not count');
  const changed = { score: 92, items: [{ s: 88 }] };
  assert.equal(keepIfSame(kept, changed), changed);
  // Only what the page shows is compared.
  const shown = value => value.score;
  const other = { score: 91, items: [] };
  assert.equal(keepIfSame(kept, other, shown), kept);
  // Data that cannot be compared is taken as changed.
  const loop = { score: 91 }; loop.self = loop;
  assert.equal(keepIfSame(kept, loop), loop);
});
