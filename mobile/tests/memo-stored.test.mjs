// Claude, Build 102 beta fix (swipe lag): repeated reads of saved records are served from memory until any write.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
const loader = await import('./helpers/storage-native-loader.mjs'); registerHooks(loader);
const { memoStored, readStored, writeStored, removeStored } = await import('../src/services/storage.ts');

test('memoStored reads once, is shared and frozen in tests, and re-reads after any write or removal', () => {
  writeStored('memo:a', { n: 1 });
  let reads = 0;
  const read = () => { reads++; return readStored('memo:a'); };
  const first = memoStored('a', read), second = memoStored('a', read);
  assert.equal(reads, 1); assert.equal(first, second); assert.ok(Object.isFrozen(first));
  writeStored('memo:other', 1);
  assert.deepEqual(memoStored('a', read), { n: 1 }); assert.equal(reads, 2);
  writeStored('memo:a', { n: 2 });
  assert.deepEqual(memoStored('a', read), { n: 2 }); assert.equal(reads, 3);
  removeStored('memo:a');
  assert.equal(memoStored('a', read), null); assert.equal(reads, 4);
});
