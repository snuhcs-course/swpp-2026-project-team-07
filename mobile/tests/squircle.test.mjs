// Claude (Anthropic), 2026-12-03: G2 corner geometry and the style split behind SmoothView / SmoothPressable.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { resolve, load } from './helpers/library-screen-loader.mjs';

registerHooks({ resolve, load });
const { StyleSheet } = await import('react-native');
// The shared stand-in has no flatten; give it React Native's behaviour for arrays of style objects.
StyleSheet.flatten ??= style => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));
const { squirclePath, smoothStyle, SmoothSurface, SMOOTHING } = await import('../src/design/squircle.tsx');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const numbers = path => path.match(/-?\d+(\.\d+)?/g).map(Number);

test('a squircle starts where the top-right corner begins easing and closes', () => {
  const path = squirclePath(200, 100, 20);
  // The corner reaches (1 + smoothing) × radius along each edge instead of the radius alone.
  assert.ok(path.startsWith(`M ${Number((200 - (1 + SMOOTHING) * 20).toFixed(3))} 0`));
  assert.ok(path.endsWith('Z'));
  assert.equal((path.match(/ a /g) ?? []).length, 4, 'one circular section per corner');
  assert.ok(numbers(path).every(Number.isFinite));
});

test('corners never spend more than half the shorter side, and square corners stay square', () => {
  const pill = squirclePath(120, 40, 999);
  assert.ok(pill.startsWith('M 100 0'), 'the corner budget is half the 40 pt height');
  const topOnly = squirclePath(390, 300, [28, 28, 0, 0]);
  assert.match(topOnly, /l 0 0/);
  assert.equal((topOnly.match(/ a /g) ?? []).length, 2);
});

test('the style split keeps layout and hands fill, border and dashes to the squircle', () => {
  const plain = smoothStyle({ padding: 4 });
  assert.equal(plain.surface, null);
  const card = smoothStyle([{ borderRadius: 18, borderWidth: 1, borderColor: '#333', backgroundColor: '#111', padding: 16 }, { borderStyle: 'dashed' }]);
  assert.deepEqual({ ...card.style, borderCurve: undefined }, { borderRadius: 18, borderWidth: 1, borderColor: 'transparent', backgroundColor: 'transparent', padding: 16, borderStyle: 'dashed', borderCurve: undefined });
  assert.equal(card.surface.props.radius, 18);
  assert.equal(card.surface.props.fill, '#111');
  assert.equal(card.surface.props.stroke, '#333');
  assert.equal(card.surface.props.inset, 1);
  assert.deepEqual(card.surface.props.dash, [6, 5]);
});

test('the surface draws once it knows its size', async () => {
  let tree;
  await act(async () => { tree = create(React.createElement(SmoothSurface, { radius: 16, fill: '#222', stroke: '#444', strokeWidth: 2 })); });
  try {
    const box = tree.root.findAll(node => typeof node.props.onLayout === 'function')[0];
    await act(async () => box.props.onLayout({ nativeEvent: { layout: { width: 100, height: 60 } } }));
    const path = tree.root.findAll(node => typeof node.props.d === 'string')[0];
    assert.ok(path.props.d.startsWith(`M ${Number((98 - (1 + SMOOTHING) * 16).toFixed(3))} 0`), 'the path is inset by half the stroke');
    assert.equal(path.props.transform, 'translate(1 1)');
    assert.equal(path.props.fill, '#222');
  } finally {
    await act(async () => tree.unmount());
  }
});
