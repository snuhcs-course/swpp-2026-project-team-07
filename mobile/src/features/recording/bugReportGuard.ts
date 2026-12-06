import { useLayoutEffect, useSyncExternalStore } from 'react';

// Several recording screens and overlays can remain mounted at once.
let busyRecorders = 0;
let overlays = 0;
let transitions = 0;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const visibility = () => transitions > 0 ? 'suppressed' : busyRecorders > 0 || overlays > 0 ? 'hidden' : 'visible';

export function useBugReportRecordingGuard(busy: boolean) {
  useLayoutEffect(() => {
    if (!busy) return;
    busyRecorders++;
    notify();
    return () => { busyRecorders--; notify(); };
  }, [busy]);
}

export function useHideReportButton(hide: boolean, immediate = false) {
  useLayoutEffect(() => {
    if (!hide) return;
    if (immediate) transitions++;
    else overlays++;
    notify();
    return () => {
      if (immediate) transitions--;
      else overlays--;
      notify();
    };
  }, [hide, immediate]);
}

export function useReportButtonVisibility() {
  return useSyncExternalStore(subscribe, visibility, visibility);
}

export function recordingInProgress() {
  return busyRecorders > 0;
}
