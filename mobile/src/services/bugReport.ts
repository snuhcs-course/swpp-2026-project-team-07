// OpenAI Codex, 2026-11-29.
import { Linking, ToastAndroid } from 'react-native';
import { recordingInProgress } from '../features/recording/bugReportGuard';

const formUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSfut6E5LdEEtJhvqkBA4KxQaEPk5N4m9MCfTQgawrUI-V8v9g/viewform';

export async function openBugReport(ui: (message: string) => string) {
  if (recordingInProgress()) {
    ToastAndroid.show(ui('Finish recording, then tap Report a problem again.'), ToastAndroid.LONG);
    return;
  }
  try {
    await Linking.openURL(formUrl);
  } catch {
    ToastAndroid.show(ui('Could not open the bug report form. Use the link in your tester instructions.'), ToastAndroid.LONG);
  }
}
