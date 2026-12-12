// Claude (Anthropic), 2026-12-13 (Build 140, John): Android's scroll view keeps a vertical touch natively, so a page swipe
// that starts inside a scrolling box never reaches the page's responder. This wraps such a box with a gesture-handler
// pull that holds the scroll view for the first 12 pt: a drag outward from an edge the box is resting on (down at the
// top, up at the bottom) becomes the page swipe; anything else goes to the scroll view.
import type { ReactNode } from 'react';
import { View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { runOnJS, type SharedValue, useSharedValue } from 'react-native-reanimated';
import { GestureDetector, GestureStateManager, State, useNativeGesture, usePanGesture } from 'react-native-gesture-handler';

/** Which outward drags the box hands to the page right now; `on` is false while the box does not scroll. */
export type Edges = { on: boolean; top: boolean; bottom: boolean };

export function EdgePull({ edges, slop, onMove, onEnd, children, testID, style, onLayout }: {
  edges: SharedValue<Edges>; slop: number; testID?: string; style?: StyleProp<ViewStyle>; onLayout?: (event: LayoutChangeEvent) => void;
  /** Finger travel in pixels since the pull took over (+ is down). */
  onMove: (dy: number) => void;
  /** Release: travel in pixels, speed in pixels per millisecond (+ is down), and whether the system cancelled it. */
  onEnd: (dy: number, vy: number, canceled: boolean) => void;
  children: ReactNode;
}) {
  const start = useSharedValue<{ x: number; y: number } | null>(null), origin = useSharedValue<number | null>(null);
  const nativeScroll = useNativeGesture({});
  const pull = usePanGesture({
    block: nativeScroll,
    manualActivation: true,
    maxPointers: 1,
    onTouchesDown: event => {
      const touch = event.allTouches[0], e = edges.value;
      if (!touch || event.allTouches.length !== 1 || !e.on || (!e.top && !e.bottom)) { GestureStateManager.fail(event.handlerTag); return; }
      start.value = { x: touch.absoluteX, y: touch.absoluteY };
    },
    onTouchesMove: event => {
      const from = start.value, touch = event.allTouches[0];
      if (!from || !touch || event.state === State.ACTIVE) return;
      const dx = Math.abs(touch.absoluteX - from.x), dy = touch.absoluteY - from.y;
      if (Math.max(dx, Math.abs(dy)) <= slop) return;
      const e = edges.value;
      if (Math.abs(dy) > dx && ((dy > 0 && e.top) || (dy < 0 && e.bottom))) { origin.value = from.y; GestureStateManager.activate(event.handlerTag); }
      else GestureStateManager.fail(event.handlerTag);
    },
    onUpdate: event => { if (origin.value !== null) runOnJS(onMove)(event.absoluteY - origin.value); },
    onDeactivate: event => { if (origin.value !== null) runOnJS(onEnd)(event.absoluteY - origin.value, event.velocityY / 1000, !!event.canceled); },
    onFinalize: () => { origin.value = null; start.value = null; },
  });
  return <GestureDetector gesture={pull}><View collapsable={false} testID={testID} style={style} onLayout={onLayout}>
    <GestureDetector gesture={nativeScroll}>{children}</GestureDetector>
  </View></GestureDetector>;
}
