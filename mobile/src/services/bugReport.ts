// OpenAI Codex, 2026-11-29.
import { ToastAndroid } from 'react-native';
import { recordingInProgress } from '../features/recording/bugReportGuard';
import type { ScreenName } from '../screens/shared';

const formUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSfut6E5LdEEtJhvqkBA4KxQaEPk5N4m9MCfTQgawrUI-V8v9g/viewform';

const screens: Record<ScreenName | 'access', string> = {
  home: 'Home',
  upload: 'Add presentation',
  rehearse: 'Rehearse',
  review: 'Slide review',
  wait: 'Processing recording',
  full: 'Overall review',
  listen: 'Listen back',
  feedback: 'Feedback',
  compare: 'Compare takes',
  qa: 'Audience Q&A',
  access: 'Demo access',
};
const views = {
  tutorial: 'Tutorial',
  credits: 'Credits',
  'icon-picker': 'Icon picker',
  'upload-consent': 'Upload consent',
  'choose-pdf': 'Choose PDF',
  'importing-pdf': 'Importing PDF',
  'presentation-settings': 'Presentation settings',
  'cue-cards': 'Cue cards',
  'cue-refresh': 'Cue refresh',
  'live-feedback': 'Live feedback',
  'saved-recording': 'Saved recording',
  'redo-confirmation': 'Redo confirmation',
  fullscreen: 'Fullscreen',
  'full-feedback-point': 'Full feedback point',
  'answer-feedback': 'Answer feedback',
  transcript: 'Transcript',
  question: 'Question',
  'follow-up': 'Follow-up',
  'follow-up-feedback': 'Follow-up answer feedback',
} as const;

export type ReportLocation = { screen: keyof typeof screens; view?: keyof typeof views };

/** "Slide review → Full feedback point", or '' when the location is unknown. */
export function reportLocationLabel(location?: ReportLocation) {
  if (!location || !Object.hasOwn(screens, location.screen)) return '';
  const screen = screens[location.screen];
  const view = location.view && Object.hasOwn(views, location.view) ? views[location.view] : undefined;
  return view ? `${screen} → ${view}` : screen;
}

// Build 102 (John, 2026-12-12): the report is written in an OutLoud sheet and posted to the same Google Form, so
// responses still arrive in the team's form. Option texts must match the form exactly.
const responseUrl = formUrl.replace(/\/viewform$/, '/formResponse');
export const ISSUE_KINDS = [
  'The app closed unexpectedly / 앱이 갑자기 꺼졌어요',
  'Android showed “OutLoud isn’t responding” / Android에서 ‘앱이 응답하지 않음’ 창이 떴어요',
  'The screen froze without a dialog / 안내 창 없이 화면이 멈췄어요',
  'Something took too long / 너무 오래 걸렸어요',
  'Something looked or worked incorrectly / 화면이나 기능이 예상과 달랐어요',
  'Something else or unsure / 그 밖의 문제이거나 잘 모르겠어요',
] as const;
export const FINISHED_CHOICES = [
  'No, I was blocked / 아니요, 더 진행할 수 없었어요',
  'Yes, after retrying or finding another way / 다시 시도하거나 다른 방법을 써서 마쳤어요',
  'Yes, I could continue right away / 네, 바로 계속할 수 있었어요',
  'I’m not sure / 잘 모르겠어요',
] as const;
export type BugReport = { kind: string; where: string; happened: string; expected: string; finished: string | null;
  when: string; device: string; app: string };
export function bugReportBody(report: BugReport) {
  const fields: [string, string | null][] = [
    ['entry.1336765432', report.kind], ['entry.1169310500', report.where], ['entry.750537300', report.happened],
    ['entry.1143580937', report.expected], ['entry.518467070', report.finished], ['entry.1258328515', report.when],
    ['entry.1452833168', report.device], ['entry.663246066', report.app],
  ];
  return fields.filter((f): f is [string, string] => !!f[1]?.trim())
    .map(([key, value]) => `${key}=${encodeURIComponent(value.trim())}`).join('&');
}
export function canSendBugReport(report: Pick<BugReport, 'kind' | 'where' | 'happened' | 'expected'>) {
  return !!report.kind && !!report.where.trim() && !!report.happened.trim() && !!report.expected.trim();
}
/** Posts the report; resolves false when it could not be sent (the sheet keeps the text for a retry). */
export async function sendBugReport(report: BugReport, post: typeof fetch = fetch): Promise<boolean> {
  if (!canSendBugReport(report)) return false;
  try {
    const response = await post(responseUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: bugReportBody(report) });
    return response.ok;
  } catch {
    return false;
  }
}

export function reportBlockedByRecording(ui: (message: string) => string) {
  if (!recordingInProgress()) return false;
  ToastAndroid.show(ui('Finish recording, then tap Report a problem again.'), ToastAndroid.LONG);
  return true;
}
