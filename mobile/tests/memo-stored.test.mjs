// Claude, Build 102 beta fix (swipe lag): repeated reads of saved records are served from memory until any write.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
const loader = await import('./helpers/storage-native-loader.mjs'); registerHooks(loader);
const { memoStored, readStored, writeStored, removeStored } = await import('../src/services/storage.ts');

test('memoStored reads once, is shared and frozen in tests, and re-reads only after its own record changes', () => {
  writeStored('memo:a', { n: 1 });
  let reads = 0;
  const read = () => { reads++; return readStored('memo:a'); };
  const first = memoStored('a', read), second = memoStored('a', read);
  assert.equal(reads, 1); assert.equal(first, second); assert.ok(Object.isFrozen(first));
  writeStored('memo:other', 1);
  assert.equal(memoStored('a', read), first, 'an unrelated write keeps the cached read'); assert.equal(reads, 1);
  writeStored('memo:a', { n: 2 });
  assert.deepEqual(memoStored('a', read), { n: 2 }); assert.equal(reads, 2);
  removeStored('memo:a');
  assert.equal(memoStored('a', read), null); assert.equal(reads, 3);
});

test('memoStored tracks every record a read used, including nested cached reads and listed prefixes', async () => {
  const { listStored } = await import('../src/services/storage.ts');
  writeStored('dep:x', 1); writeStored('dep:y', 2); writeStored('list:1', 'a');
  let inner = 0, outer = 0, listed = 0;
  const x = () => memoStored('x', () => { inner++; return readStored('dep:x'); });
  const both = () => memoStored('both', () => { outer++; return x() + readStored('dep:y'); });
  assert.equal(both(), 3); assert.equal([inner, outer].join(), '1,1');
  writeStored('dep:y', 5);
  assert.equal(both(), 6); assert.equal([inner, outer].join(), '1,2', 'the inner read stays cached');
  writeStored('dep:x', 10);
  assert.equal(both(), 15); assert.equal([inner, outer].join(), '2,3', 'a nested read\'s record also refreshes the outer read');
  const list = () => memoStored('list', () => { listed++; return listStored('list:').length; });
  assert.equal(list(), 1); writeStored('dep:x', 11); assert.equal(list(), 1); assert.equal(listed, 1);
  writeStored('list:2', 'b'); assert.equal(list(), 2); assert.equal(listed, 2, 'a new record under a listed prefix refreshes it');
});

test('a write while reading returns the value but does not cache it', () => {
  writeStored('race:a', 1);
  let reads = 0;
  const read = () => { reads++; const v = readStored('race:a'); if (reads === 1) writeStored('race:a', 2); return v; };
  assert.equal(memoStored('race', read), 1);
  assert.equal(memoStored('race', read), 2); assert.equal(reads, 2);
});
