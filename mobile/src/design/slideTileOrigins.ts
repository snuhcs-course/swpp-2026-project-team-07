import type { PageOrigin } from './touchTrack';

const anchors = new Map<string, PageOrigin>();
const keyOf = (deckId: string, slide: number) => `${deckId}:${slide}`;

export function setSlideTileOrigin(deckId: string, slide: number, origin: PageOrigin) {
  anchors.set(keyOf(deckId, slide), origin);
}

export function getSlideTileOrigin(deckId: string, slide: number) {
  return anchors.get(keyOf(deckId, slide)) ?? null;
}

export function originForShownSlide(deckId: string, slide: number, fallback: PageOrigin | null, color?: string) {
  const anchor = getSlideTileOrigin(deckId, slide);
  return anchor ? { ...anchor, color, ripple: true } : fallback;
}
