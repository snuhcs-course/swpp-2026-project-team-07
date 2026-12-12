// Claude (Anthropic), 2026-12-04: Android's own haptic effects and short UI sounds, from the Upgrade Lab.
// Both are presentation only: nothing here touches recording, uploads or analysis.
// Haptics use performAndroidHapticsAsync (Android's predefined effects) instead of the Vibrator-based
// impact/notification calls. Sounds are tiny WAV files; they never play while a
// microphone is open.
// Both native modules load lazily so screens still load where a test stands in for them.
// Claude (Anthropic), 2026-12-04: a navigation sound is not skipped because a threshold tick played just before it.
// Claude (Anthropic), 2026-12-06, for John's lag check: brought onto the store build without PR 76's motion, one
// file per sound (no pitch variants or fast versions). Playback moved to SoundPool; see below.
import * as ReactNative from 'react-native';
import { recordingInProgress } from '../features/recording/bugReportGuard';

export type HapticName = 'segment-tick' | 'segment-frequent-tick' | 'clock-tick' | 'confirm' | 'reject' | 'long-press'
  | 'gesture-start' | 'gesture-end' | 'toggle-on' | 'toggle-off' | 'virtual-key' | 'context-click';

type HapticsApi = {
  performAndroidHapticsAsync?: (type: never) => Promise<void>;
  selectionAsync?: () => Promise<void>;
  impactAsync?: (style?: never) => Promise<void>;
};
let hapticsApi: HapticsApi | null | undefined;
function loadHaptics(): HapticsApi | null {
  if (hapticsApi !== undefined) return hapticsApi;
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded lazily so plain Node tests skip the native module
  try { hapticsApi = require('expo-haptics') as HapticsApi; } catch { hapticsApi = null; }
  return hapticsApi;
}

/** Play one of Android's predefined haptic effects (on other platforms, the nearest Expo feedback). */
export function haptic(name: HapticName) {
  const api = loadHaptics();
  if (!api) return;
  try {
    if ((ReactNative as { Platform?: { OS?: string } }).Platform?.OS === 'android' && api.performAndroidHapticsAsync) {
      void api.performAndroidHapticsAsync(name as never).catch(() => undefined);
    } else if (name.includes('tick')) {
      void api.selectionAsync?.().catch(() => undefined);
    } else {
      void api.impactAsync?.((name === 'long-press' || name === 'reject' ? 'medium' : 'light') as never).catch(() => undefined);
    }
  } catch { /* haptics are optional feedback */ }
}

export type SoundName = 'tick' | 'tickDown' | 'softTick' | 'open' | 'close' | 'sheetOpen' | 'sheetClose' | 'count'
  | 'chime' | 'sweep' | 'peekOpen' | 'peekClose' | 'pop' | 'charge' | 'confirm' | 'whirr' | 'swipeClose';

// Metro bundles each file from these literal requires; the thunks keep them out of plain Node.
const SOURCES: Record<SoundName, (() => number)[]> = {
  // As in Jaewon's set, repeated sounds rotate between slightly different pitches.
  tick: [() => require('../../assets/sounds/ui-tick-1.wav'), () => require('../../assets/sounds/ui-tick-2.wav'), () => require('../../assets/sounds/ui-tick-3.wav')],
  tickDown: [() => require('../../assets/sounds/ui-tick-down.wav')],
  softTick: [() => require('../../assets/sounds/ui-soft-tick-1.wav'), () => require('../../assets/sounds/ui-soft-tick-2.wav')],
  open: [() => require('../../assets/sounds/ui-open-1.wav'), () => require('../../assets/sounds/ui-open-2.wav')],
  close: [() => require('../../assets/sounds/ui-close-1.wav'), () => require('../../assets/sounds/ui-close-2.wav')],
  sheetOpen: [() => require('../../assets/sounds/ui-sheet-open.wav')],
  sheetClose: [() => require('../../assets/sounds/ui-sheet-close.wav')],
  count: [() => require('../../assets/sounds/ui-count.wav')],
  chime: [() => require('../../assets/sounds/ui-chime.wav')],
  sweep: [() => require('../../assets/sounds/ui-sweep.wav')],
  peekOpen: [() => require('../../assets/sounds/ui-peek-open.wav')],
  peekClose: [() => require('../../assets/sounds/ui-peek-close.wav')],
  pop: [() => require('../../assets/sounds/ui-pop.wav')],
  charge: [() => require('../../assets/sounds/ui-charge.wav')],
  // Jaewon's set (PR #76), Build 102: a soft whirr while a dialog works, a confirm when it finishes.
  confirm: [() => require('../../assets/sounds/ui-confirm.wav')],
  whirr: [() => require('../../assets/sounds/ui-whirr.wav')],
  // Jaewon's soft, looping bed for the interactive swipe back to Home.
  swipeClose: [() => require('../../assets/sounds/ui-whirr.wav')],
};
/** Shorter, slightly higher versions for 1.5× and 2× flicks (Jaewon's set, PR #76). */
const FAST: Partial<Record<SoundName, [() => number, () => number]>> = {
  open: [() => require('../../assets/sounds/ui-open-f15.wav'), () => require('../../assets/sounds/ui-open-f2.wav')],
  close: [() => require('../../assets/sounds/ui-close-f15.wav'), () => require('../../assets/sounds/ui-close-f2.wav')],
  sheetOpen: [() => require('../../assets/sounds/ui-sheet-open-f15.wav'), () => require('../../assets/sounds/ui-sheet-open-f2.wav')],
  sheetClose: [() => require('../../assets/sounds/ui-sheet-close-f15.wav'), () => require('../../assets/sounds/ui-sheet-close-f2.wav')],
};
/** Sounds that announce a page or sheet; `quietAfter` only counts these, so a tick never silences one. */
const NAVIGATION = new Set<SoundName>(['open', 'close', 'sheetOpen', 'sheetClose', 'peekOpen', 'peekClose']);
/** Relative loudness: ticks sit well under page sounds, which sit under the result chime. */
const VOLUME: Record<SoundName, number> = {
  tick: 0.35, tickDown: 0.3, softTick: 0.3, open: 0.45, close: 0.4, sheetOpen: 0.45, sheetClose: 0.4, count: 0.5,
  chime: 0.55, sweep: 0.45, peekOpen: 0.4, peekClose: 0.35, pop: 0.5, charge: 0.4, confirm: 0.5, whirr: 0.35, swipeClose: 0.12,
};

// Claude (Anthropic), 2026-12-06: sounds now go through Android's SoundPool (modules/outloud-ui-sounds). expo-audio made
// a player per sound and every play waited for the UI thread, so on John's Galaxy sounds came late or not at all.
// SoundPool decodes each file once and starts it from the JS call on its own audio thread.
type UiSounds = { load(name: string, uri: string): boolean; play(name: string, volume: number): boolean; stop(name: string): void;
  loop?(name: string, volume: number): boolean; endLoop?(name: string): void };
let soundApi: UiSounds | null | undefined;
function loadSoundApi(): UiSounds | null {
  if (soundApi !== undefined) return soundApi;
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded lazily so plain Node tests skip the native module
  try { soundApi = (require('../../modules/outloud-ui-sounds') as { uiSounds: UiSounds | null }).uiSounds; } catch { soundApi = null; }
  return soundApi;
}

const nextVariant = new Map<SoundName, number>();
let enabled = true;
let lastNavigationAt = 0;

/** Sounds are on by default; this turns them off for the session (used by tests). */
export function setSoundsEnabled(value: boolean) { enabled = value; }

let warmed = false;
/** Load every sound at launch. SoundPool decodes them off the UI thread; this takes a few ms of JS in total. */
export function warmSounds() {
  if (warmed || !enabled) return;
  const api = loadSoundApi();
  if (!api) return;
  warmed = true;
  const resolve = (ReactNative as { Image?: { resolveAssetSource?: (source: number) => { uri?: string } | null } })
    .Image?.resolveAssetSource;
  if (!resolve) return;
  for (const name of Object.keys(SOURCES) as SoundName[]) {
    SOURCES[name].forEach((source, variant) => {
      try {
        const uri = resolve(source())?.uri;
        if (uri) api.load(`${name}:${variant}`, uri);
      } catch { /* a sound that cannot load stays silent */ }
    });
    FAST[name]?.forEach((source, tier) => {
      try {
        const uri = resolve(source())?.uri;
        if (uri) api.load(`${name}:f${tier + 1}`, uri);
      } catch { /* a sound that cannot load stays silent */ }
    });
  }
}

/** Which version a flick at `speed` (1 to 2, the animation's speed-up) plays: 0 normal, 1 at 1.5×, 2 at 2×. */
export function soundTier(speed = 1) { return speed >= 1.75 ? 2 : speed >= 1.25 ? 1 : 0; }
// Claude (Anthropic), 2026-12-12 (Jaewon's set, Build 102 water port): a quiet loop starts as soon as a swipe back to
// Home is recognised and holds through the closing motion; the page change then plays no close sound of its own.
let swipeCloseActive = false;
/** Start the swipe-back loop. */
export function startSwipeCloseSound() {
  if (swipeCloseActive || !soundAllowed()) return;
  const api = loadSoundApi();
  if (!api?.loop) return;
  if (!warmed) warmSounds();
  try { swipeCloseActive = api.loop('swipeClose:0', VOLUME.swipeClose); } catch { swipeCloseActive = false; }
}
/** Whether the swipe-back loop is playing. */
export function swipeCloseSounding() { return swipeCloseActive; }
/** Stop the swipe-back loop, returning whether it replaced the usual one-shot close sound. */
export function finishSwipeCloseSound() {
  if (!swipeCloseActive) return false;
  swipeCloseActive = false;
  // The loop plays out its current pass (up to 0.95 s) so the whoosh trails off instead of being cut.
  try { const api = loadSoundApi(); if (api?.endLoop) api.endLoop('swipeClose:0'); else api?.stop('swipeClose:0'); } catch { /* already released */ }
  return true;
}

/** Whether a UI sound may play now. The mic must never hear one, except the countdown, which runs before it opens. */
export function soundAllowed({ whileBusy = false }: { whileBusy?: boolean } = {}) {
  return enabled && (whileBusy || !recordingInProgress());
}

/** Play a UI sound. `quietAfter` skips a page or sheet sound when another one started within that many ms. */
export function playSound(name: SoundName, { whileBusy = false, quietAfter = 0, speed = 1 }: { whileBusy?: boolean; quietAfter?: number; speed?: number } = {}) {
  if (!soundAllowed({ whileBusy })) return;
  const now = Date.now();
  const navigation = NAVIGATION.has(name);
  if (quietAfter && navigation && now - lastNavigationAt < quietAfter) return;
  const api = loadSoundApi();
  if (!api) return;
  if (!warmed) warmSounds();
  // A faster flick plays the shorter version, so the sound lasts as long as the motion.
  const tier = FAST[name] ? soundTier(speed) : 0;
  let key = `${name}:f${tier}`;
  if (!tier) {
    const variant = (nextVariant.get(name) ?? 0) % SOURCES[name].length;
    nextVariant.set(name, variant + 1);
    key = `${name}:${variant}`;
  }
  try {
    if (api.play(key, VOLUME[name]) && navigation) lastNavigationAt = now;
  } catch { /* sounds are optional feedback */ }
}

// Claude (Anthropic), 2026-12-06 (audit N3, N6, N7): a page change plays its sound when it is decided, not when the
// next page mounts. A swipe-back plays close at release, before its exit animation (180 to 460 ms); the page change
// that follows is then silent. The stop chime and Wait's automatic open also silence the page change after them.
let navigationClaimedUntil = 0;
/** Play a page sound now (and the swipe haptic), and let the page change that follows stay silent. */
export function navigationSoundNow(kind: 'open' | 'close' | 'sweep', { swipe = true }: { swipe?: boolean } = {}) {
  playSound(kind);
  if (swipe) haptic('gesture-end');
  navigationClaimedUntil = Date.now() + 1000;
}
/** The next page change makes no sound (it is announced by another sound, or nobody touched anything). */
export function silenceNextNavigation() { navigationClaimedUntil = Date.now() + 1000; }
/** Called by the app shell on every page change. */
export function pageChangeSound(kind: 'open' | 'close', speed = 1) {
  if (Date.now() < navigationClaimedUntil) { navigationClaimedUntil = 0; return; }
  playSound(kind, { quietAfter: 140, speed });
}

/** A page turned inside a screen (slide, issue, card, question, tutorial page). No vibration while the mic is on. */
export function pageTick() {
  // A vibration only: Jaewon's set has no sound for turning pages, and a sound on every page turn was too busy.
  if (!recordingInProgress()) haptic('segment-tick');
}

/** Feedback for an accepted control press, with no sound or vibration near a live mic. */
export function controlFeedback(sound: SoundName, effect: HapticName = 'virtual-key') {
  if (recordingInProgress()) return;
  haptic(effect);
  playSound(sound);
}

/** Stop a sound that is still playing (the hold-to-redo charge). */
export function stopSound(name: SoundName) {
  try { SOURCES[name].forEach((_, variant) => loadSoundApi()?.stop(`${name}:${variant}`)); } catch { /* already released */ }
}
