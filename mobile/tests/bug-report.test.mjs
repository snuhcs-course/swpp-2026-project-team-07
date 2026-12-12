import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { resolve, load } from './helpers/library-screen-loader.mjs';

registerHooks({ resolve, load });
const { ToastAndroid } = await import('react-native');
const { useBugReportRecordingGuard } = await import('../src/features/recording/bugReportGuard.ts');
const { koreanText } = await import('../src/design/koreanText.ts');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function Recorder({ busy }) {
  useBugReportRecordingGuard(busy);
  return null;
}

// Claude, Build 102: reports are written in the app and posted to the same Google Form.
const { reportBlockedByRecording, reportLocationLabel, bugReportBody, canSendBugReport, sendBugReport, ISSUE_KINDS, FINISHED_CHOICES } = await import('../src/services/bugReport.ts');
const report = { kind: ISSUE_KINDS[2], where: 'Slide review → Full feedback point\nI swiped', happened: 'It froze', expected: 'Next slide',
  finished: FINISHED_CHOICES[0], when: '2026. 12. 12. 오후 3:00:00', device: 'samsung SM-S931N · Android 16 (API 36)', app: '0.1.0 (build 102)' };

test('the sheet stays closed during capture and opens once capture ends', async t => {
  const toast = t.mock.method(ToastAndroid, 'show', () => {});
  let recorder;
  await act(async () => { recorder = create(React.createElement(Recorder, { busy: true })); });
  t.after(() => act(async () => recorder.unmount()));
  assert.equal(reportBlockedByRecording(koreanText), true);
  assert.match(toast.mock.calls[0].arguments[0], /녹음을 마친 뒤/);
  await act(async () => recorder.update(React.createElement(Recorder, { busy: false })));
  assert.equal(reportBlockedByRecording(koreanText), false);
  assert.equal(toast.mock.callCount(), 1);
});

test('names only the known screen and view, never deck details', () => {
  assert.equal(reportLocationLabel({ screen: 'qa', view: 'transcript', deckTitle: 'Private slides' }), 'Audience Q&A → Transcript');
  assert.equal(reportLocationLabel({ screen: 'feedback', view: 'Unknown view' }), 'Feedback');
  assert.equal(reportLocationLabel({ screen: 'Unknown screen' }), '');
  assert.equal(reportLocationLabel(), '');
});

test('posts the required answers and filled optional ones to the form, and reports failures for a retry', async t => {
  const body = new URLSearchParams(bugReportBody(report));
  assert.deepEqual([...body.keys()], ['entry.1336765432', 'entry.1169310500', 'entry.750537300', 'entry.1143580937', 'entry.518467070', 'entry.1258328515', 'entry.1452833168', 'entry.663246066']);
  assert.equal(body.get('entry.1336765432'), 'The screen froze without a dialog / 안내 창 없이 화면이 멈췄어요');
  assert.equal(new URLSearchParams(bugReportBody({ ...report, finished: null })).has('entry.518467070'), false);
  assert.equal(canSendBugReport({ ...report, happened: '  ' }), false);
  const calls = [];
  assert.equal(await sendBugReport(report, async (url, init) => { calls.push([url, init]); return { ok: true }; }), true);
  assert.equal(calls[0][0], 'https://docs.google.com/forms/d/e/1FAIpQLSfut6E5LdEEtJhvqkBA4KxQaEPk5N4m9MCfTQgawrUI-V8v9g/formResponse');
  assert.equal(calls[0][1].method, 'POST');
  assert.equal(await sendBugReport(report, async () => ({ ok: false })), false);
  assert.equal(await sendBugReport(report, async () => { throw new Error('offline'); }), false);
  assert.equal(await sendBugReport({ ...report, kind: '' }, async () => { throw new Error('must not post'); }), false);
});
