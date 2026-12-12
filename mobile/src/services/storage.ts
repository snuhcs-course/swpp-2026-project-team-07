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
  const row = db().getFirstSync<{ value: string }>("SELECT value FROM records WHERE key = ?", key);
  return row ? JSON.parse(row.value) as T : null;
}
export function writeStored(key: string, value: unknown) {
  generation++;
  db().runSync("INSERT INTO records (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", key, JSON.stringify(value));
  for (const observer of observers) observer(key);
}
export function removeStored(key: string) {
  generation++;
  db().runSync("DELETE FROM records WHERE key = ?", key);
  for (const observer of observers) observer(key);
}
export function listStored<T>(prefix: string): T[] {
  return db().getAllSync<{ value: string }>("SELECT value FROM records WHERE key LIKE ? ORDER BY key DESC", `${prefix}%`)
    .map(row => JSON.parse(row.value) as T);
}

// Build 102 beta fix (swipe lag): screens re-read and re-validate the same saved reviews and feedback runs on every
// render, each a synchronous SQLite query, JSON.parse and validation on the JavaScript thread that also handles swipes.
// memoStored keeps such a derived read until the next write or removal of any record. Results are shared, so callers
// must not mutate them; development and test builds freeze them to catch that.
let generation = 0;
const memo = new Map<string, { generation: number; value: unknown }>();
const freezeShared = typeof __DEV__ === 'undefined' || __DEV__;
function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}
export function memoStored<T>(key: string, read: () => T): T {
  const hit = memo.get(key);
  if (hit && hit.generation === generation) return hit.value as T;
  const at = generation, value = read();
  if (at === generation) {
    memo.delete(key);
    memo.set(key, { generation: at, value: freezeShared ? deepFreeze(value) : value });
    if (memo.size > 500) memo.delete(memo.keys().next().value as string);
  }
  return value;
}
