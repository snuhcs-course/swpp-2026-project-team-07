// Claude (Anthropic), 2026-12-04: Android's own haptic effects and short UI sounds, from the Upgrade Lab.
// Both are presentation only: nothing here touches recording, uploads or analysis.
// Haptics use performAndroidHapticsAsync (Android's predefined effects) instead of the Vibrator-based
// impact/notification calls. Sounds are tiny WAV files played with expo-audio; they never play while a
// microphone is open, and repeated sounds rotate between slightly different pitches.
// Both native modules load lazily so screens still load where a test stands in for them.
// Claude (Anthropic), 2026-12-04: page and sheet sounds have faster versions for faster flicks, so a sound ends with
// its page; a navigation sound is no longer skipped because a threshold tick played just before it.
// Claude (Anthropic), 2026-12-06, for John's lag check: brought onto the store build without PR 76's motion. Each sound
// has one player (no pitch variants or fast versions), so at most 16 players exist, and they are created one at a time
// while the app is idle instead of ~30 in a burst on the first touch. A sound that is not ready yet is skipped rather
// than created during a tap.
// Claude (Anthropic), 2026-12-06, after John heard a delay: a tap now calls play() directly instead of after seekTo resolves.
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
  | 'chime' | 'confirm' | 'whirr' | 'sweep' | 'peekOpen' | 'peekClose' | 'pop' | 'charge';

// Metro bundles each file from these literal requires; the thunks keep them out of plain Node.
const SOURCES: Record<SoundName, (() => number)[]> = {
  tick: [() => require('../../assets/sounds/ui-tick-1.wav')],
  tickDown: [() => require('../../assets/sounds/ui-tick-down.wav')],
  softTick: [() => require('../../assets/sounds/ui-soft-tick-1.wav')],
  open: [() => require('../../assets/sounds/ui-open-1.wav')],
  close: [() => require('../../assets/sounds/ui-close-1.wav')],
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
};
/** Sounds that announce a page or sheet; `quietAfter` only counts these, so a tick never silences one. */
const NAVIGATION = new Set<SoundName>(['open', 'close', 'sheetOpen', 'sheetClose', 'peekOpen', 'peekClose']);
/** Relative loudness: ticks sit well under page sounds, which sit under the result chime. */
const VOLUME: Record<SoundName, number> = {
  tick: 0.35, tickDown: 0.3, softTick: 0.3, open: 0.45, close: 0.4, sheetOpen: 0.45, sheetClose: 0.4, count: 0.5,
  chime: 0.55, confirm: 0.5, whirr: 0.35, sweep: 0.45, peekOpen: 0.4, peekClose: 0.35, pop: 0.5, charge: 0.4,
};
/** Length of each file in ms, so a player can be rewound once its sound is over without asking the native side. */
const LENGTH_MS: Record<SoundName, number> = {
  tick: 50, tickDown: 50, softTick: 40, open: 200, close: 200, sheetOpen: 200, sheetClose: 180, count: 90,
  chime: 750, confirm: 300, whirr: 950, sweep: 620, peekOpen: 120, peekClose: 100, pop: 110, charge: 1500,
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

const players = new Map<SoundName, Player>();
let enabled = true;
let lastNavigationAt = 0;

/** Sounds are on by default; this turns them off for the session (used by tests). */
export function setSoundsEnabled(value: boolean) { enabled = value; }

function createPlayer(name: SoundName): Player | null {
  const cached = players.get(name);
  if (cached) return cached;
  const api = loadAudio();
  if (!api?.createAudioPlayer) return null;
  try {
    const player = api.createAudioPlayer(SOURCES[name][0](), { updateInterval: 5000 });
    player.volume = VOLUME[name];
    players.set(name, player);
    return player;
  } catch { return null; }
}

/** The order sounds are prepared in: the ones a first tap is most likely to need come first. */
const WARM_ORDER: SoundName[] = ['tick', 'tickDown', 'open', 'close', 'sheetOpen', 'sheetClose', 'sweep', 'confirm',
  'count', 'chime', 'charge', 'pop', 'whirr', 'softTick', 'peekOpen', 'peekClose'];
const WARM_START_MS = 1500;
const WARM_GAP_MS = 250;
let warmed = false;
/** Prepare the players one at a time, spaced out after start-up, each when the JS thread is idle. */
export function warmSounds() {
  if (warmed || !enabled) return;
  warmed = true;
  const idle = (ReactNative as { InteractionManager?: { runAfterInteractions?: (run: () => void) => unknown } })
    .InteractionManager?.runAfterInteractions;
  WARM_ORDER.forEach((name, i) => setTimeout(() => {
    if (idle) idle(() => { createPlayer(name); }); else createPlayer(name);
  }, WARM_START_MS + WARM_GAP_MS * i));
}

/** Whether a UI sound may play now. The mic must never hear one, except the countdown, which runs before it opens. */
export function soundAllowed({ whileBusy = false }: { whileBusy?: boolean } = {}) {
  return enabled && (whileBusy || !recordingInProgress());
}

/** Play a UI sound if its player is ready. `quietAfter` skips a page or sheet sound when another one started within
 * that many ms. A tap never creates a player itself, so a sound can never hold up a frame. */
export function playSound(name: SoundName, { whileBusy = false, quietAfter = 0 }: { whileBusy?: boolean; quietAfter?: number } = {}) {
  if (!soundAllowed({ whileBusy })) return;
  const now = Date.now();
  const navigation = NAVIGATION.has(name);
  if (quietAfter && navigation && now - lastNavigationAt < quietAfter) return;
  const player = players.get(name);
  if (!player) { warmSounds(); return; }
  if (navigation) lastNavigationAt = now;
  try {
    // Start at once. Waiting for seekTo's promise held the sound back for two trips to the UI thread, which was the
    // delay John heard. Each player is rewound after its sound ends (below), so a seek is only needed when a sound
    // is replayed while it is still playing; then it is sent without waiting, and the native player runs it first.
    // Nothing here reads a player property: on Android each read waits for the UI thread.
    if (rewinds.has(name)) void player.seekTo(0).catch(() => undefined);
    player.play();
    scheduleRewind(name, player);
  } catch { /* sounds are optional feedback */ }
}

const rewinds = new Map<SoundName, ReturnType<typeof setTimeout>>();
/** Once a sound has finished, put its player back at the start so the next tap can play it with no seek. */
function scheduleRewind(name: SoundName, player: Player) {
  const pending = rewinds.get(name);
  if (pending) clearTimeout(pending);
  rewinds.set(name, setTimeout(() => {
    rewinds.delete(name);
    try { player.pause(); void player.seekTo(0).catch(() => undefined); } catch { /* already released */ }
  }, LENGTH_MS[name] + 120));
}

/** Stop a sound that is still playing (the hold-to-redo charge). */
export function stopSound(name: SoundName) {
  const player = players.get(name);
  if (!player) return;
  const pending = rewinds.get(name);
  if (pending) { clearTimeout(pending); rewinds.delete(name); }
  try { player.pause(); void player.seekTo(0).catch(() => undefined); } catch { /* already released */ }
}
