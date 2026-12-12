// Claude (Anthropic), 2026-12-06: low-latency UI sounds (Android SoundPool). See OutloudUiSoundsModule.kt.
import { requireOptionalNativeModule } from 'expo-modules-core';

type NativeUiSounds = {
  load(name: string, uri: string): boolean;
  play(name: string, volume: number): boolean;
  stop(name: string): void;
  /** Absent in builds made before 2026-12-12. */
  loop?(name: string, volume: number): boolean;
  endLoop?(name: string): void;
};

/** The native module, or null where it is not built in (plain Node tests, iOS, web). */
export const uiSounds = requireOptionalNativeModule<NativeUiSounds>('OutloudUiSounds');
