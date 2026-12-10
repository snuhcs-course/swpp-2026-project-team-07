import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { resolve, load } from './helpers/library-screen-loader.mjs';

registerHooks({ resolve, load });
const { Linking, ToastAndroid } = await import('react-native');
const { openBugReport } = await import('../src/services/bugReport.ts');
const { useBugReportRecordingGuard } = await import('../src/features/recording/bugReportGuard.ts');
const { koreanText } = await import('../src/design/koreanText.ts');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function Recorder({ busy }) {
  useBugReportRecordingGuard(busy);
  return null;
}

test('keeps the browser closed during capture and opens the exact tester form once capture ends', async t => {
  const open = t.mock.method(Linking, 'openURL', async () => {});
  const toast = t.mock.method(ToastAndroid, 'show', () => {});
  let recorder;
  await act(async () => { recorder = create(React.createElement(Recorder, { busy: true })); });
  t.after(() => act(async () => recorder.unmount()));
  await openBugReport(koreanText, { screen: 'qa', view: 'transcript' });
  assert.equal(open.mock.callCount(), 0);
  assert.match(toast.mock.calls[0].arguments[0], /녹음을 마친 뒤/);

  await act(async () => recorder.update(React.createElement(Recorder, { busy: false })));
  await openBugReport(koreanText);
  assert.deepEqual(open.mock.calls[0].arguments, ['https://docs.google.com/forms/d/e/1FAIpQLSfut6E5LdEEtJhvqkBA4KxQaEPk5N4m9MCfTQgawrUI-V8v9g/viewform']);
  assert.equal(toast.mock.callCount(), 1);
});

test('prefills only the known screen and view in the existing form question', async t => {
  const open = t.mock.method(Linking, 'openURL', async () => {});
  await openBugReport(text => text, { screen: 'qa', view: 'transcript', deckTitle: 'Private slides' });
  await openBugReport(text => text, { screen: 'feedback', view: 'Unknown view' });
  await openBugReport(text => text, { screen: 'Unknown screen' });
  const [transcript, feedback, fallback] = open.mock.calls.map(call => new URL(call.arguments[0]));
  assert.equal(transcript.searchParams.get('entry.1169310500'), 'Audience Q&A → Transcript\n\n');
  assert.deepEqual([...transcript.searchParams.keys()], ['usp', 'entry.1169310500']);
  assert.equal(feedback.searchParams.get('entry.1169310500'), 'Feedback\n\n');
  assert.equal(fallback.search, '');
});

test('explains the tester-instructions fallback when the phone cannot open the form', async t => {
  t.mock.method(Linking, 'openURL', async () => { throw new Error('No browser available'); });
  const toast = t.mock.method(ToastAndroid, 'show', () => {});
  await openBugReport(text => text);
  assert.match(toast.mock.calls[0].arguments[0], /link in your tester instructions/i);
});
