// Beta telemetry (Iteration 5). Claude (Anthropic), 2026-12-05.
// The only module that talks to Firebase. Every call is a no-op until the tester opts in to
// diagnostics, and never throws, so telemetry cannot break a task. Events carry fixed names and
// allowlisted values only: no text, file names, slide content, URLs with IDs, or user IDs.
import { STORE_MODE } from './apiConfig';
import { readStored, writeStored } from './storage';

export type Task = 'pdf_import' | 'rehearsal_save' | 'feedback_view' | 'qa_answer';
export type Outcome = 'success' | 'failed' | 'cancelled';
export type Reason = 'offline' | 'timeout' | 'permission_denied' | 'server_error' | 'cancelled' | 'unknown';
export type Feature =
  | 'transcript_view' | 'slide_cue' | 'feedback_open' | 'qa_open' | 'qa_answer_submitted'
  | 'listen_back' | 'compare_takes' | 'transcript_correction' | 'presentation_score'
  | 'language_toggle' | 'report_problem' | 'tutorial_opened';
type Params = Record<string, string | number>;

/** The native SDK surface this module uses. Tests replace it; builds without Firebase get null. */
export type TelemetrySdk = {
  setCollection(enabled: boolean): Promise<void>;
  log(name: string, params: Params): unknown;
  forget(): Promise<void>;
  instanceId(): Promise<string | null>;
};

const KEY = 'beta-diagnostics:v1';
const TASKS = new Set<string>(['pdf_import', 'rehearsal_save', 'feedback_view', 'qa_answer']);
const REASONS = new Set<string>(['offline', 'timeout', 'permission_denied', 'server_error', 'cancelled', 'unknown']);
const OUTCOMES = new Set<string>(['success', 'failed', 'cancelled']);
const FEATURES = new Set<string>(['transcript_view', 'slide_cue', 'feedback_open', 'qa_open', 'qa_answer_submitted',
  'listen_back', 'compare_takes', 'transcript_correction', 'presentation_score', 'language_toggle', 'report_problem',
  'tutorial_opened']);
const MEDIA_SAMPLE = 0.1;

let sdk: Promise<TelemetrySdk | null> | null = null;
let random = Math.random;
let now = () => Date.now();

function loadSdk(): Promise<TelemetrySdk | null> {
  return sdk ??= (async () => {
    if (!STORE_MODE) return null;
    try {
      const a = await import('@react-native-firebase/analytics');
      const c = await import('@react-native-firebase/crashlytics');
      const analytics = a.getAnalytics();
      const crashlytics = c.getCrashlytics();
      return {
        async setCollection(enabled) {
          await a.setAnalyticsCollectionEnabled(analytics, enabled);
          await c.setCrashlyticsCollectionEnabled(crashlytics, enabled);
        },
        log: (name, params) => a.logEvent(analytics, name, params),
        async forget() {
          await c.deleteUnsentReports(crashlytics);
          await a.resetAnalyticsData(analytics);
        },
        instanceId: () => a.getAppInstanceId(analytics),
      } satisfies TelemetrySdk;
    } catch { return null; }
  })();
}

/** Test hook: inject a fake SDK, clock and random source. */
export function __setTelemetryForTests(fake: TelemetrySdk | null, clock?: () => number, rand?: () => number) {
  sdk = Promise.resolve(fake);
  if (clock) now = clock;
  if (rand) random = rand;
  attempts.clear();
}

export function diagnosticsEnabled(): boolean {
  if (!STORE_MODE) return false;
  try { return readStored<boolean>(KEY) === true; } catch { return false; }
}

const quiet = (work: (s: TelemetrySdk) => Promise<unknown> | unknown) => {
  void loadSdk().then(s => (s ? work(s) : undefined)).catch(() => {});
};

/** Turn diagnostics on or off. Off also discards unsent crash reports and resets the Analytics ID. */
export async function setDiagnostics(enabled: boolean) {
  if (!STORE_MODE) return;
  writeStored(KEY, enabled);
  attempts.clear();
  const s = await loadSdk().catch(() => null);
  if (!s) return;
  try {
    await s.setCollection(enabled);
    if (!enabled) await s.forget();
  } catch { /* The stored choice still gates every event. */ }
}

/** Align the native SDK with the stored choice once at launch. */
export function syncDiagnostics() {
  if (!STORE_MODE) return;
  const enabled = diagnosticsEnabled();
  quiet(s => s.setCollection(enabled));
}

/**
 * Upload-consent withdrawal: return the current Analytics instance ID so the server can ask Google
 * to delete it, then switch diagnostics off and reset. Null when diagnostics were never on.
 */
export async function withdrawDiagnostics(): Promise<string | null> {
  if (!STORE_MODE) return null;
  const s = await loadSdk().catch(() => null);
  let id: string | null = null;
  if (s && diagnosticsEnabled()) { try { id = await s.instanceId(); } catch { id = null; } }
  await setDiagnostics(false);
  return id && /^[A-Za-z0-9]{1,64}$/.test(id) ? id : null;
}

function emit(name: string, params: Params) {
  if (!diagnosticsEnabled()) return;
  quiet(s => s.log(name, params));
}

// Open attempts live only in memory. A keyed start for an attempt already open returns it unchanged,
// so remounts and polling never create a second attempt; the key itself is never sent.
const attempts = new Map<string, { task: Task; started: number }>();
let sequence = 0;

export function taskStart(task: Task, key?: string): string | null {
  if (!TASKS.has(task) || !diagnosticsEnabled()) return null;
  const id = key === undefined ? `${task}#${++sequence}` : `${task}@${key}`;
  if (attempts.has(id)) return id;
  attempts.set(id, { task, started: now() });
  emit('beta_task_started', { task });
  return id;
}

export function taskFinish(id: string | null | undefined, outcome: Outcome, reason?: Reason) {
  if (!id || !OUTCOMES.has(outcome)) return;
  const attempt = attempts.get(id);
  if (!attempt) return;
  attempts.delete(id);
  const params: Params = { task: attempt.task, outcome, elapsed_ms: Math.max(0, Math.round(now() - attempt.started)) };
  if (outcome !== 'success') params.reason = reason && REASONS.has(reason) ? reason : 'unknown';
  emit('beta_task_finished', params);
}

/** Finish a keyed attempt (for example feedback for one recording) without holding the returned ID. */
export const taskFinishKey = (task: Task, key: string, outcome: Outcome, reason?: Reason) =>
  taskFinish(`${task}@${key}`, outcome, reason);

export function featureUsed(feature: Feature) {
  if (FEATURES.has(feature)) emit('feature_used', { feature });
}

/** Map an error to an allowlisted reason. The message itself is never sent. */
export function reasonOf(error: unknown): Reason {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  if (/abort|cancel/i.test(text)) return 'cancelled';
  if (/timeout|timed out/i.test(text)) return 'timeout';
  if (/permission|denied|not allowed/i.test(text)) return 'permission_denied';
  if (/network|offline|connection|fetch failed/i.test(text)) return 'offline';
  if (/server|5\d\d|unavailable/i.test(text)) return 'server_error';
  return 'unknown';
}

// Long tokens count as IDs only when they contain a digit, so `presentation-contexts` stays a word.
const ID_SEGMENT = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d+|(?=[A-Za-z_-]*\d)[A-Za-z0-9_-]{20,})$/i;

/** A path template with every identifier replaced, e.g. `api/attempts/:id/feedback-v3`. */
export function routeName(target: string): string {
  let path: string;
  try { path = new URL(target).pathname; } catch { return 'other'; }
  const parts = path.split('/').filter(Boolean);
  if (parts.slice(0, 2).includes('media')) return 'media';
  return parts.map(p => (ID_SEGMENT.test(p) ? ':id' : /^[a-z0-9_-]{1,40}$/i.test(p) ? p.toLowerCase() : ':x'))
    .join('/').slice(0, 100) || 'root';
}

/** One request's round trip as the app saw it. Media reads are sampled to stay inside quota. */
export function apiTiming(target: string, status: number | 'network', elapsedMs: number) {
  if (!diagnosticsEnabled()) return;
  const route = routeName(target);
  if (route === 'media' && random() >= MEDIA_SAMPLE) return;
  const statusClass = status === 'network' ? 'network' : `${Math.floor(status / 100)}xx`;
  emit('api_timing', { route, status_class: statusClass, elapsed_ms: Math.max(0, Math.round(elapsedMs)) });
}

export const telemetryClock = () => now();
