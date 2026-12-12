// AI-generated/modified with Claude (Anthropic), Iteration 2 (2026-10-14).
// Attribution: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-043
// OutLoud redesign: a view that owns one PanResponder. Handlers arrive as props and
// are read when each touch event fires, so screens pass plain closures (no ref mirrors, no
// responder rebuilt per render). It is a class on purpose: the responder is created once per
// instance, outside the render path the React Compiler checks.
import { Component, type ComponentProps } from 'react';
import { PanResponder, type GestureResponderEvent, type PanResponderGestureState } from 'react-native';
import Animated from 'react-native-reanimated';

type Ask = (e: GestureResponderEvent, g: PanResponderGestureState) => boolean;
type On = (e: GestureResponderEvent, g: PanResponderGestureState) => void;

export type PanHandlers = {
  onStartShould?: Ask;
  onStartShouldCapture?: Ask;
  onMoveShould?: Ask;
  onMoveShouldCapture?: Ask;
  onGrant?: On;
  onMove?: On;
  onRelease?: On;
  onTerminate?: On;
  /** This view asked for the touch but the current owner kept it. React Native has already called onGrant by then. */
  onReject?: On;
  /** Whether another view may take over an active gesture (default true). */
  onTerminationRequest?: Ask;
  /** Turns gesture handling off without unmounting the children. */
  disabled?: boolean;
  /** Claude (Anthropic), 2026-12-05 (Jaewon's water drop, Build 102 port): measure dx/dy from where the finger went down,
   * not from where this view took the gesture, so a page dragged with the finger stays under it (as in the Motion Lab). */
  fromTouchStart?: boolean;
};

const PAN_KEYS = ['onStartShould', 'onStartShouldCapture', 'onMoveShould', 'onMoveShouldCapture', 'onGrant', 'onMove', 'onRelease', 'onTerminate', 'onReject', 'onTerminationRequest', 'disabled', 'fromTouchStart'] as const;

type TouchRecord = { startPageX: number; startPageY: number; currentPageX: number; currentPageY: number };
/** How far the finger had already moved when the gesture was granted. */
function leadOf(e: GestureResponderEvent) {
  const history = (e as unknown as { touchHistory?: { indexOfSingleActiveTouch: number; touchBank: (TouchRecord | undefined)[] } }).touchHistory;
  const touch = history?.touchBank?.[history.indexOfSingleActiveTouch];
  return touch && Number.isFinite(touch.startPageX) ? { x: touch.currentPageX - touch.startPageX, y: touch.currentPageY - touch.startPageY } : { x: 0, y: 0 };
}

type Props = PanHandlers & Omit<ComponentProps<typeof Animated.View>, keyof PanHandlers>;

export class PanView extends Component<Props> {
  private lead = { x: 0, y: 0 };
  private from(g: PanResponderGestureState): PanResponderGestureState {
    return this.props.fromTouchStart ? { ...g, dx: g.dx + this.lead.x, dy: g.dy + this.lead.y } : g;
  }
  private readonly pan = PanResponder.create({
    onStartShouldSetPanResponder: (e, g) => !this.props.disabled && (this.props.onStartShould?.(e, g) ?? false),
    onStartShouldSetPanResponderCapture: (e, g) => !this.props.disabled && (this.props.onStartShouldCapture?.(e, g) ?? false),
    onMoveShouldSetPanResponder: (e, g) => !this.props.disabled && (this.props.onMoveShould?.(e, g) ?? false),
    onMoveShouldSetPanResponderCapture: (e, g) => !this.props.disabled && (this.props.onMoveShouldCapture?.(e, g) ?? false),
    onPanResponderGrant: (e, g) => { this.lead = leadOf(e); this.props.onGrant?.(e, this.from(g)); },
    onPanResponderMove: (e, g) => this.props.onMove?.(e, this.from(g)),
    onPanResponderRelease: (e, g) => this.props.onRelease?.(e, this.from(g)),
    onPanResponderTerminate: (e, g) => this.props.onTerminate?.(e, this.from(g)),
    onPanResponderReject: (e, g) => this.props.onReject?.(e, this.from(g)),
    onPanResponderTerminationRequest: (e, g) => this.props.onTerminationRequest?.(e, g) ?? true,
  });

  render() {
    const rest: Record<string, unknown> = { ...this.props };
    for (const k of PAN_KEYS) delete rest[k];
    return <Animated.View {...(rest as ComponentProps<typeof Animated.View>)} {...this.pan.panHandlers} />;
  }
}
