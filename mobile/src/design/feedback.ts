// Claude (Anthropic), 2026-12-04: Android's own haptic effects and short UI sounds, from the Upgrade Lab.
// Both are presentation only: nothing here touches recording, uploads or analysis.
// Haptics use performAndroidHapticsAsync (Android's predefined effects) instead of the Vibrator-based
// impact/notification calls. Sounds are tiny WAV files played with expo-audio; they never play while a
// microphone is open, and repeated sounds rotate between slightly different pitches.
// Both native modules load lazily so screens still load where a test stands in for them.
// Claude (Anthropic), 2026-12-04: page and sheet sounds have faster versions for faster flicks, so a sound ends with
// its page; a navigation sound is no longer skipped because a threshold tick played just before it.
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
  | 'chime' | 'confirm' | 'whirr' | 'sweep' | 'peekOpen' | 'peekClose' | 'pop' | 'charge' | 'swipeClose';

// Metro bundles each file from these literal requires; the thunks keep them out of plain Node.
const SOURCES: Record<SoundName, (() => number)[]> = {
  tick: [() => require('../../assets/sounds/ui-tick-1.wav'), () => require('../../assets/sounds/ui-tick-2.wav'), () => require('../../assets/sounds/ui-tick-3.wav')],
  tickDown: [() => require('../../assets/sounds/ui-tick-down.wav')],
  softTick: [() => require('../../assets/sounds/ui-soft-tick-1.wav'), () => require('../../assets/sounds/ui-soft-tick-2.wav')],
  open: [() => require('../../assets/sounds/ui-open-1.wav'), () => require('../../assets/sounds/ui-open-2.wav')],
  close: [() => require('../../assets/sounds/ui-close-1.wav'), () => require('../../assets/sounds/ui-close-2.wav')],
  sheetOpen: [() => require('../../assets/sounds/ui-sheet-open.wav')],
  sheetClose: [() => require('../../assets/sounds/ui-sheet-close.wav')],
  count: [() => require('../../assets/sounds/ui-count.wav')],
  chime: [() => require('../../assets/sounds/ui-chime.wav')],
  confirm: [() => require('../../assets/sounds/ui-confirm.wav')],
  whirr: [() => require('../../assets/sounds/ui-whirr.wav')],
  sweep: [() => require('../../assets/sounds/ui-sweep.wav')],
  peekOpen: [() => require('../../assets/sounds/ui-peek-open.wav')],
  peekClose: [() => require('../../assets/sounds/ui-peek-close.wav')],
  pop: [() => require('../../assets/sounds/ui-pop.wav')],
  charge: [() => require('../../assets/sounds/ui-charge.wav')],
  // A soft, looping bed for the interactive swipe back to Home.
  swipeClose: [() => require('../../assets/sounds/ui-whirr.wav')],
};
/** Shorter, slightly higher versions for 1.5× and 2× flicks. */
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
  chime: 0.55, confirm: 0.5, whirr: 0.35, sweep: 0.45, peekOpen: 0.4, peekClose: 0.35, pop: 0.5, charge: 0.4,
  swipeClose: 0.12,
};

type Player = { volume: number; loop?: boolean; play(): void; pause(): void; seekTo(seconds: number): Promise<void> };
type AudioApi = { createAudioPlayer?: (source: number, options?: { updateInterval?: number }) => Player };
let audioApi: AudioApi | null | undefined;
function loadAudio(): AudioApi | null {
  if (audioApi !== undefined) return audioApi;
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded lazily so plain Node tests skip the native module
  try { audioApi = require('expo-audio') as AudioApi; } catch { audioApi = null; }
  return audioApi;
}

const players = new Map<string, Player>();
const nextVariant = new Map<SoundName, number>();
let enabled = true;
let lastNavigationAt = 0;
let swipeCloseActive = false;
let swipeCloseGeneration = 0;

/** Sounds are on by default; this turns them off for the session (used by tests). */
export function setSoundsEnabled(value: boolean) { enabled = value; }

/** A variant index; 100 and 101 are the 1.5× and 2× versions. */
function playerFor(name: SoundName, variant: number): Player | null {
  const key = `${name}:${variant}`;
  const cached = players.get(key);
  if (cached) return cached;
  const api = loadAudio();
  if (!api?.createAudioPlayer) return null;
  const source = variant >= 100 ? FAST[name]?.[variant - 100] : SOURCES[name][variant];
  if (!source) return null;
  try {
    const player = api.createAudioPlayer(source(), { updateInterval: 2000 });
    players.set(key, player);
    return player;
  } catch { return null; }
}

let warmed = false;
/** Load every sound once, a few at a time, so the first tick is not late. Called on the first touch. */
export function warmSounds() {
  if (warmed || !enabled) return;
  warmed = true;
  const keys = (Object.keys(SOURCES) as SoundName[]).flatMap(name => [
    ...SOURCES[name].map((_, variant) => [name, variant] as const),
    ...(FAST[name] ? [[name, 100] as const, [name, 101] as const] : []),
  ]);
  keys.sort(([a], [b]) => Number(b === 'swipeClose') - Number(a === 'swipeClose'));
  keys.forEach(([name, variant], i) => setTimeout(() => { playerFor(name, variant); }, 40 * i));
}

/** Whether a UI sound may play now. The mic must never hear one, except the countdown, which runs before it opens. */
export function soundAllowed({ whileBusy = false }: { whileBusy?: boolean } = {}) {
  return enabled && (whileBusy || !recordingInProgress());
}

/** Which version a flick at `speed` (1 to 2, the animation's speed-up) plays: 0 normal, 1 at 1.5×, 2 at 2×. */
export function soundTier(speed = 1) { return speed >= 1.75 ? 2 : speed >= 1.25 ? 1 : 0; }

/** Play a UI sound. `quietAfter` skips a page or sheet sound when another one started within that many ms.
 * `speed` picks the faster version for a faster flick, so the sound lasts as long as the motion. */
export function playSound(name: SoundName, { whileBusy = false, quietAfter = 0, speed = 1 }: { whileBusy?: boolean; quietAfter?: number; speed?: number } = {}) {
  if (!soundAllowed({ whileBusy })) return;
  const now = Date.now();
  const navigation = NAVIGATION.has(name);
  if (quietAfter && navigation && now - lastNavigationAt < quietAfter) return;
  const tier = FAST[name] ? soundTier(speed) : 0;
  let variant = 99 + tier;
  if (!tier) {
    const count = SOURCES[name].length;
    variant = (nextVariant.get(name) ?? 0) % count;
    nextVariant.set(name, variant + 1);
  }
  const player = playerFor(name, variant);
  if (!player) return;
  if (navigation) lastNavigationAt = now;
  try {
    player.volume = VOLUME[name];
    void player.seekTo(0).then(() => player.play(), () => player.play());
  } catch { /* sounds are optional feedback */ }
}

/** Stop a sound that is still playing (the hold-to-redo charge). */
export function stopSound(name: SoundName) {
  for (const variant of [...SOURCES[name].keys(), 100, 101]) {
    const player = players.get(`${name}:${variant}`);
    try { if (name === 'swipeClose' && player) player.loop = false; player?.pause(); } catch { /* already released */ }
  }
}

/** Start a quiet loop as soon as a swipe-back is recognized, then hold it through the closing motion. */
export function startSwipeCloseSound() {
  if (swipeCloseActive || !soundAllowed()) return;
  const player = playerFor('swipeClose', 0);
  if (!player) return;
  swipeCloseActive = true;
  const generation = ++swipeCloseGeneration;
  try {
    player.volume = VOLUME.swipeClose;
    player.loop = true;
    void player.seekTo(0).then(() => {
      if (swipeCloseActive && generation === swipeCloseGeneration) player.play();
    }, () => {
      if (swipeCloseActive && generation === swipeCloseGeneration) player.play();
    });
  } catch { swipeCloseActive = false; player.loop = false; }
}

/** Stop the gesture loop, returning whether it replaced the usual one-shot close sound. */
export function finishSwipeCloseSound() {
  if (!swipeCloseActive) return false;
  swipeCloseActive = false;
  swipeCloseGeneration++;
  stopSound('swipeClose');
  return true;
}
