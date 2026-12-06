export const REPORT_BUTTON = { width: 48, height: 48, icon: 22, inset: 8, gap: 4 } as const;

// Portrait page headings start at 46 design units; rehearsal's Refresh hit area starts at 45.
const PAGE_HEADER_TOP = 42;
const ROW_HEIGHT = REPORT_BUTTON.height + REPORT_BUTTON.gap;

export function fitPortraitReportRow(availableHeight: number, designHeight: number, scale: number) {
  // Keep the existing top margin wherever the 48 dp target already fits.
  const s = Math.min(scale, Math.max(1, availableHeight - ROW_HEIGHT) / (designHeight - PAGE_HEADER_TOP));
  const top = Math.max((availableHeight - designHeight * s) / 2, ROW_HEIGHT - PAGE_HEADER_TOP * s);
  return { s, top, reportTop: top + PAGE_HEADER_TOP * s - ROW_HEIGHT };
}

export const reportRightClearance = (scale: number) =>
  (REPORT_BUTTON.inset + REPORT_BUTTON.width + REPORT_BUTTON.gap) / scale;
