import { useLayoutEffect } from 'react';

// Several recording screens and overlays can remain mounted at once.
let busyRecorders = 0;

export function useBugReportRecordingGuard(busy: boolean) {
  useLayoutEffect(() => {
    if (!busy) return;
    busyRecorders++;
    return () => { busyRecorders--; };
  }, [busy]);
}

export function recordingInProgress() {
  return busyRecorders > 0;
}
