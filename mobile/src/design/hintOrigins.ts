// Claude (Anthropic), 2026-12-05: where each upward hint ("↑ Audience Q&A", "↑ Q&A") sits on its page, so the page it
// raises can grow out of it and shrink back into it (design/WaterLayer.tsx). Plain TypeScript; presentation only.
export type HintOrigin = { x: number; y: number; radius: number };
const origins = new Map<string, HintOrigin>();

export function setHintOrigin(text: string, origin: HintOrigin) { origins.set(text, origin); }
export function getHintOrigin(text: string): HintOrigin | null { return origins.get(text) ?? null; }
