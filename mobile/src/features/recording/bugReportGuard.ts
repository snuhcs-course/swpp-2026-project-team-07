import { useLayoutEffect } from 'react';

// More than one rehearsal or Q&A screen can be mounted in the navigation stack.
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
