// Only a generation witnessed in this session can delay its initial ready transition.
// Historical/offline assessments open immediately, and a delivered section keeps its position on later flags.
import type { DisplayField } from './useDisplayTranslation';
import { isDisplayWording } from './displayWording';
import { rubricWording } from './rubricWording';
import { sourceLanguage, type Kind, type Language, type Resource } from './translationCache';

const fresh = new Map<string, Map<string, string>>();
// Build 102 (John, 2026-12-12): a section that has been shown never goes back to pending (no flicker between
// "평가 중…" and scores as translations land), and no section waits for wording longer than WORDING_WAIT_MS.
export const WORDING_WAIT_MS = 15_000;
const markedAt = new Map<string, number>();
const identity = (api: string, kind: Kind, id: string, revision?: string) =>
  JSON.stringify([api.replace(/\/+$/, ''), kind, id, revision ?? '']);
export function markNewWording(api: string, kind: Kind, id: string, revision?: string) {
  const key = identity(api, kind, id, revision);
  if (fresh.has(key)) return;
  fresh.set(key, new Map());
  markedAt.set(key, Date.now());
  if (fresh.size > 128) { const oldest = fresh.keys().next().value!; fresh.delete(oldest); markedAt.delete(oldest); }
}
export function firstWordingPending(api: string, resource: Omit<Resource, 'language'>, section: string, language: Language,
  cache: { get: (resource: Resource, path: string, source: string) => string | null;
    unavailable?: (resource: Resource, path: string, source: string) => boolean }, project: (text: DisplayField) => unknown) {
  const key = identity(api, resource.kind, resource.resource_id, resource.revision);
  const delivered = fresh.get(key);
  if (!delivered || delivered.has(section)) return false;
  if (Date.now() - (markedAt.get(key) ?? 0) >= WORDING_WAIT_MS) { delivered.set(section, 'timed out'); return false; }
  let missing = false;
  const target = { ...resource, language };
  const fields: string[] = [];
  project((path, source, hint) => {
    fields.push(path,source);
    if (/\p{Letter}/u.test(source) && !rubricWording(resource.kind, path, source, language) &&
        !cache.get(target, path, source) && !cache.unavailable?.(target, path, source) &&
        !(sourceLanguage(source, hint) === language && isDisplayWording(target, path, source, source))) missing = true;
    return source;
  });
  if (!missing) delivered.set(section, JSON.stringify(fields));
  return missing;
}
