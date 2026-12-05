// Beta telemetry: count each time a screen or panel becomes visible. Claude (Anthropic), 2026-12-05.
import { useEffect } from 'react';
import { featureUsed, type Feature } from './telemetry';

export function useFeatureOpen(feature: Feature, active = true) {
  useEffect(() => { if (active) featureUsed(feature); }, [active, feature]);
}
