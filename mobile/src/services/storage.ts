import { openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";

let database: SQLiteDatabase | undefined;
const observers = new Set<(key: string) => void>();
export function subscribeStored(listener: (key: string) => void) {
  observers.add(listener);
  return () => { observers.delete(listener); };
}
function db() {
  if (!database) {
    const opened = openDatabaseSync("outloud.db");
    try {
      opened.execSync("PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; CREATE TABLE IF NOT EXISTS records (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)");
      database = opened;
    } catch (error) {
      try { opened.closeSync(); } catch { /* Preserve the initialization error. */ }
      throw error;
    }
  }
  return database;
}
export function readStored<T>(key: string): T | null {
  reading.at(-1)?.add(KEY + key);
  const row = db().getFirstSync<{ value: string }>("SELECT value FROM records WHERE key = ?", key);
  return row ? JSON.parse(row.value) as T : null;
}
export function writeStored(key: string, value: unknown) {
  changed(key);
  db().runSync("INSERT INTO records (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", key, JSON.stringify(value));
  for (const observer of observers) observer(key);
}
export function removeStored(key: string) {
  changed(key);
  db().runSync("DELETE FROM records WHERE key = ?", key);
  for (const observer of observers) observer(key);
}
/** Keys that contain `fragment` (an attempt or deck ID), for deleting everything saved about it. */
export function storedKeysContaining(fragment: string): string[] {
  if (!fragment) return [];
  return db().getAllSync<{ key: string }>("SELECT key FROM records WHERE instr(key, ?) > 0", fragment).map(row => row.key);
}
export function listStored<T>(prefix: string): T[] {
  reading.at(-1)?.add(PREFIX + prefix);
  return db().getAllSync<{ value: string }>("SELECT value FROM records WHERE key LIKE ? ORDER BY key DESC", `${prefix}%`)
    .map(row => JSON.parse(row.value) as T);
}

// Build 102 beta fix (swipe lag): screens re-read and re-validate the same saved reviews and feedback runs on every
// render, each a synchronous SQLite query, JSON.parse and validation on the JavaScript thread that also handles swipes.
// memoStored keeps such a derived read until a record it read is written or removed. Each cached value remembers the
// keys (and listStored prefixes) its read used, so unrelated writes such as telemetry timings no longer clear it.
// Results are shared, so callers must not mutate them; development and test builds freeze them to catch that.
const KEY = 'k\u0000', PREFIX = 'p\u0000';
let version = 0;
/** Changes on every write or removal; for callers that cache across all saved records. */
export const storedVersion = () => version;
const reading: Set<string>[] = [];
const memo = new Map<string, { deps: Set<string>; value: unknown }>();
function changed(key: string) {
  version++;
  for (const [name, entry] of memo) {
    if (entry.deps.has(KEY + key)) { memo.delete(name); continue; }
    for (const dep of entry.deps) {
      if (dep.startsWith(PREFIX) && key.startsWith(dep.slice(PREFIX.length))) { memo.delete(name); break; }
    }
  }
}
const freezeShared = typeof __DEV__ === 'undefined' || __DEV__;
function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}
export function memoStored<T>(key: string, read: () => T): T {
  const outer = reading.at(-1);
  const hit = memo.get(key);
  if (hit) {
    if (outer) for (const dep of hit.deps) outer.add(dep);
    return hit.value as T;
  }
  const deps = new Set<string>(), at = version;
  reading.push(deps);
  let value: T;
  try { value = read(); } finally { reading.pop(); }
  if (outer) for (const dep of deps) outer.add(dep);
  // A write during the read may have changed what was read; return it but do not keep it.
  if (at === version) {
    memo.set(key, { deps, value: freezeShared ? deepFreeze(value) : value });
    if (memo.size > 500) memo.delete(memo.keys().next().value as string);
  }
  return value;
}
