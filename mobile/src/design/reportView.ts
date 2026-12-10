import { createContext, useContext, useLayoutEffect } from 'react';
import type { ReportLocation } from '../services/bugReport';

export const ReportViewContext = createContext<((location: ReportLocation) => () => void) | null>(null);

/** Offer the visible subview to the shell's report button. Covered pages have no registrar. */
export function useReportView(screen: ReportLocation['screen'], view?: ReportLocation['view']) {
  const register = useContext(ReportViewContext);
  useLayoutEffect(() => {
    if (register && view) return register({ screen, view });
  }, [register, screen, view]);
}
