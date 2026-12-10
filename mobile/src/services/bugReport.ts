// OpenAI Codex, 2026-11-29.
import { Linking, ToastAndroid } from 'react-native';
import { recordingInProgress } from '../features/recording/bugReportGuard';
import type { ScreenName } from '../screens/shared';

const formUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSfut6E5LdEEtJhvqkBA4KxQaEPk5N4m9MCfTQgawrUI-V8v9g/viewform';

const screenQuestion = 'entry.1169310500';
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

function reportUrl(location?: ReportLocation) {
  if (!location || !Object.hasOwn(screens, location.screen)) return formUrl;
  const screen = screens[location.screen];
  const view = location.view && Object.hasOwn(views, location.view) ? views[location.view] : undefined;
  const answer = view ? `${screen} → ${view}` : screen;
  return `${formUrl}?usp=pp_url&${screenQuestion}=${encodeURIComponent(answer + '\n\n')}`;
}

export async function openBugReport(ui: (message: string) => string, location?: ReportLocation) {
  if (recordingInProgress()) {
    ToastAndroid.show(ui('Finish recording, then tap Report a problem again.'), ToastAndroid.LONG);
    return;
  }
  try {
    await Linking.openURL(reportUrl(location));
  } catch {
    ToastAndroid.show(ui('Could not open the bug report form. Use the link in your tester instructions.'), ToastAndroid.LONG);
  }
}
