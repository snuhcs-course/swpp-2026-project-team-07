// Claude (Anthropic), 2026-12-04: the frame context on its own, so page motion can read it without importing frame.tsx.
import { createContext, useContext } from 'react';
import { FRAME_H, FRAME_W } from './tokens';

export type FrameInfo = { s: number; left: number; top: number; width: number; height: number; compact: boolean };
export const FrameContext = createContext<FrameInfo>({ s: 1, left: 0, top: 0, width: FRAME_W, height: FRAME_H, compact: false });
export const useFrame = () => useContext(FrameContext);
