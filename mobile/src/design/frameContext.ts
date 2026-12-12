// Claude (Anthropic), 2026-12-04: the frame context on its own, so page motion can read it without importing frame.tsx.
// Build 102 water-drop port: main's richer FrameInfo lives here and frame.tsx re-exports it, so both read one context.
import { createContext, useContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import { FRAME_H, FRAME_W } from './tokens';
import type { PageOrigin } from './touchTrack';

export type FrameInfo = { s: number; left: number; top: number; width: number; height: number; compact: boolean; rotatedPortrait?: boolean;
  /** Design units from the canvas top to the bottom of the safe area (the top of the navigation bar). */
  safeBottom?: number;
  /** A dim drawn over the whole window behind the canvas, so a sheet or dialog dims the side strips too. */
  edgeDim?: { level: SharedValue<number>; color: SharedValue<string> };
};
export const FrameContext = createContext<FrameInfo>({ s: 1, left: 0, top: 0, width: FRAME_W, height: FRAME_H, compact: false });
export const useFrame = () => useContext(FrameContext);

/** The origin of the page this subtree belongs to (null for pages that keep their own opening). */
export const PageOriginContext = createContext<PageOrigin | null>(null);
