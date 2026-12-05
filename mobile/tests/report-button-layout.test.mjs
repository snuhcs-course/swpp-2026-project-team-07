// Claude (Anthropic), 2026-12-03: Report a problem is an icon in the frame's top band; the frame keeps its full size.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { resolve, load } from './helpers/library-screen-loader.mjs';

registerHooks({ resolve, load });
const { Frame, useFrameLayout } = await import('../src/design/frame.tsx');
const { ReportProblemButton } = await import('../src/design/ReportProblemButton.tsx');
const { REPORT_BUTTON, REPORT_NEIGHBOUR_RIGHT } = await import('../src/design/reportLayout.ts');
const { useBugReportRecordingGuard, useHideReportButton } = await import('../src/features/recording/bugReportGuard.ts');
const { FRAME_H, FRAME_W, HOME_HEADER_CONTROL } = await import('../src/design/tokens.ts');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const flat = style => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));

async function render(size, extra = null) {
  globalThis.reportViewport = { size, insets: { top: 24, bottom: 24, left: 0, right: 0 } };
  let layout, tree;
  function Probe() { layout = useFrameLayout(false); return null; }
  await act(async () => {
    tree = create(React.createElement(Frame, { topRight: React.createElement(ReportProblemButton) },
      React.createElement(Probe), extra));
  });
  return { layout, tree };
}

for (const [width, height] of [[360, 640], [390, 844], [412, 915], [800, 1100]]) {
  test(`the frame fills the safe area and Report sits above every header at ${width}×${height} dp`, async () => {
    const { layout, tree } = await render({ width, height });
    try {
      const availH = height - 48;
      const designH = layout.info.compact ? 760 : FRAME_H;
      assert.equal(layout.info.s, Math.min(width / FRAME_W, availH / designH), 'no smaller frame for the report row');
      assert.equal(layout.info.top, 24 + (availH - designH * layout.info.s) / 2);
      const control = tree.root.findByProps({ accessibilityLabel: 'Report a problem' });
      assert.equal(control.props.disabled, false);
      const slot = flat(tree.root.findAll(node => flat(node.props.style).top === REPORT_BUTTON.top && flat(node.props.style).right === REPORT_BUTTON.right)[0].props.style);
      assert.equal(slot.width, 44);
      assert.equal(slot.height, 44);
      // Header controls' touch areas start at 53 − 8; page headings at 46.
      assert.ok(slot.top + slot.height <= HOME_HEADER_CONTROL.top - 8);
      // Q&A history shares the band one slot in.
      assert.ok(REPORT_NEIGHBOUR_RIGHT - (REPORT_BUTTON.right + REPORT_BUTTON.width) >= 4);
    } finally {
      await act(async () => tree.unmount());
      delete globalThis.reportViewport;
    }
  });
}

function Busy({ recording, overlay }) {
  useBugReportRecordingGuard(recording);
  useHideReportButton(overlay);
  return null;
}

test('Report hides during a take and under overlays, then comes back', async () => {
  const { tree } = await render({ width: 390, height: 892 });
  const update = async props => act(async () => tree.update(React.createElement(Frame,
    { topRight: React.createElement(ReportProblemButton) }, React.createElement(Busy, props))));
  const control = () => tree.root.findByProps({ accessibilityLabel: 'Report a problem' });
  try {
    await update({ recording: true, overlay: false });
    assert.equal(control().props.disabled, true);
    await update({ recording: false, overlay: true });
    assert.equal(control().props.disabled, true);
    await update({ recording: false, overlay: false });
    assert.equal(control().props.disabled, false);
  } finally {
    await act(async () => tree.unmount());
    delete globalThis.reportViewport;
  }
});
