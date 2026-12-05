// OpenAI Codex, 2026-11-29: Report a problem on every page.
// Claude (Anthropic), 2026-12-03: an icon-only button in the empty band above every page header, at the
// frame's top-right. Pages keep their full wireframe size (no smaller frame), and headers stay where the boards put them.

/** Design-frame points (390 wide). The 44 × 44 target ends at 44; page headers start at 46 and header controls' touch areas at 45. */
export const REPORT_BUTTON = { top: 0, right: 13, width: 44, height: 44, icon: 22 } as const;

/** Right inset, in design points, for a control that shares the top band (Q&A history): one slot in from Report. */
export const REPORT_NEIGHBOUR_RIGHT = 62;
