import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { resolve, load } from './helpers/library-screen-loader.mjs';

registerHooks({ resolve, load });
const { Frame, useFrameLayout } = await import('../src/design/frame.tsx');
const { ReportProblemButton } = await import('../src/design/ReportProblemButton.tsx');
const { reportRightClearance } = await import('../src/design/reportLayout.ts');
const { HOME_HEADER_CONTROL } = await import('../src/design/tokens.ts');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

async function measure(size, overlay, landscape = false) {
  globalThis.reportViewport = { size, insets: { top: 24, bottom: 24, left: 0, right: 0 } };
  let layout, tree;
  function Probe() { layout = useFrameLayout(landscape); return null; }
  try {
    const button = React.createElement(ReportProblemButton, { landscape });
    await act(async () => { tree = create(React.createElement(Frame, { overlay, landscape, topRight: button }, React.createElement(Probe))); });
    const control = tree.root.findByType('pressable');
    assert.equal(control.props.accessibilityLabel, 'Report a problem');
    assert.equal(control.findAllByType('text').length, 0);
    const { width, height } = Object.assign({}, ...control.props.style({ pressed: false }));
    const scale = landscape ? layout.info.s : 1;
    assert.ok(width * scale >= 48 && height * scale >= 48);
    return { layout, width: width * scale, height: height * scale };
  } finally {
    if (tree) await act(async () => tree.unmount());
    delete globalThis.reportViewport;
  }
}

for (const [width, height] of [[360, 640], [390, 844], [800, 1100]]) {
  test(`Report clears header controls and keeps its modal position at ${width}×${height} dp`, async () => {
    const size = { width, height };
    const main = await measure(size, false);
    const modal = await measure(size, true);
    assert.deepEqual(main.layout.reportPosition, modal.layout.reportPosition);
    const { info, reportPosition, designW } = main.layout;
    const reportBottom = reportPosition.top + main.height;
    for (const hitSlop of [4, 8]) { // Home Theme and rehearsal Refresh
      const hitTop = info.top + (HOME_HEADER_CONTROL.top - hitSlop) * info.s;
      assert.ok(hitTop - reportBottom >= 4, 'Report must finish before the adjacent touch area');
    }
    const reportLeft = width - reportPosition.right - main.width;
    const historyRight = info.left + (designW - reportRightClearance(info.s)) * info.s;
    assert.ok(reportLeft - historyRight >= 3.99, 'Q&A History must remain reachable beside Report');
    const rotated = await measure(size, false, true);
    const s = rotated.layout.info.s;
    assert.ok(rotated.layout.reportPosition.right * s >= Math.max(0, 24 - rotated.layout.info.top));
  });
}

test('Report stays hidden until overlapping recording and overlay guards are released', async () => {
  const { useBugReportRecordingGuard, useHideReportButton } = await import('../src/features/recording/bugReportGuard.ts');
  function Guards({ busy, overlay, transition }) {
    useBugReportRecordingGuard(busy);
    useHideReportButton(overlay);
    useHideReportButton(transition, true);
    return React.createElement(ReportProblemButton);
  }
  let tree;
  try {
    await act(async () => { tree = create(React.createElement(Guards, { busy: true, overlay: true })); });
    assert.equal(tree.root.findByType('pressable').props.disabled, true);
    await act(async () => { tree.update(React.createElement(Guards, { busy: false, overlay: true })); });
    assert.equal(tree.root.findByType('pressable').props.disabled, true);
    await act(async () => { tree.update(React.createElement(Guards, { overlay: true, transition: true })); });
    assert.equal(tree.root.findAllByType('pressable').length, 0, 'no button is painted in the old orientation');
    await act(async () => { tree.update(React.createElement(Guards, { overlay: true })); });
    assert.equal(tree.root.findByType('pressable').props.disabled, true, 'the cue drawer still owns its guard');
    await act(async () => { tree.update(React.createElement(Guards, { busy: false, overlay: false })); });
    assert.equal(tree.root.findByType('pressable').props.disabled, false);
  } finally {
    if (tree) await act(async () => tree.unmount());
  }
});
