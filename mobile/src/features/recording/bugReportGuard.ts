import { useId, useLayoutEffect, useSyncExternalStore } from 'react';

// More than one rehearsal or Q&A screen can be mounted in the navigation stack.
let busyRecorders = 0;
// Claude (Anthropic), 2026-12-03: overlays that must not be covered (tutorial, dialogs, the take inspector) hide the
// Report a problem icon; so does a take in progress.
const hideReasons = new Set<string>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(listener => listener());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const hiddenNow = () => busyRecorders > 0 || hideReasons.size > 0;

export function useBugReportRecordingGuard(busy: boolean) {
  useLayoutEffect(() => {
    if (!busy) return;
    busyRecorders++;
    emit();
    return () => { busyRecorders--; emit(); };
  }, [busy]);
}

export function recordingInProgress() {
  return busyRecorders > 0;
}

/** Hide the Report a problem icon while `hidden` is true and this component is mounted. */
export function useHideReportButton(hidden: boolean) {
  const id = useId();
  useLayoutEffect(() => {
    if (!hidden) return;
    hideReasons.add(id);
    emit();
    return () => { hideReasons.delete(id); emit(); };
  }, [hidden, id]);
}

export function useReportButtonHidden() {
  return useSyncExternalStore(subscribe, hiddenNow, hiddenNow);
}
