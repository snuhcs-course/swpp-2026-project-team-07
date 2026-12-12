// Claude (Anthropic), Build 102 (John, 2026-12-12): report a problem inside OutLoud instead of opening a Google Form
// in the browser. The sheet posts to the same form, so the team keeps reading reports in one place.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ReactNative from 'react-native';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, ToastAndroid, View } from 'react-native';

import { FINISHED_CHOICES, ISSUE_KINDS, canSendBugReport, reportLocationLabel, sendBugReport, type ReportLocation } from '../services/bugReport';
import { Txt } from './frame';
import { playSound } from './feedback';
import { useUiText } from './language';
import { useTheme } from './theme';
import { F } from './tokens';

// Read optionally so lightweight test doubles of react-native without them still load this sheet.
const { Keyboard: keyboardEvents, useWindowDimensions: windowSize } = ReactNative as Partial<typeof ReactNative>;
const noWindow = () => ({ height: 0 });

/** "Pixel 8 · Android 15 (API 35)" from what React Native reports; never a device identifier. */
function deviceLabel() {
  const k = (Platform.constants ?? {}) as { Brand?: string; Manufacturer?: string; Model?: string; Release?: string };
  const model = [k.Manufacturer ?? k.Brand, k.Model].filter(Boolean).join(' ');
  return [model, `Android ${k.Release ?? '?'} (API ${String(Platform.Version)})`].filter(Boolean).join(' · ');
}
function appLabel() {
  // app.json is bundled at build time, so this is the version the APK was built with.
  let expo: { version?: string; android?: { versionCode?: number } } = {};
  try { expo = (require('../../app.json') as { expo: typeof expo }).expo; } catch { /* Unknown version: the form shows "?". */ }
  return `${expo.version ?? '?'} (build ${expo.android?.versionCode ?? '?'})`;
}
/** The visible half of each bilingual form option. */
const half = (option: string, korean: boolean) => option.split(' / ')[korean ? 1 : 0] ?? option;

// Same motion as the cue card sheet: the dim backdrop fades in place while only the card slides up (and back down).
const SHEET_TRAVEL = 220;
const ENTER = { duration: 220, easing: Easing.out(Easing.cubic) }, EXIT = { duration: 190, easing: Easing.out(Easing.cubic) };

export function BugReportSheet({ location, onClose: closed }: { location?: ReportLocation; onClose: () => void }) {
  const reducedMotion = useReducedMotion();
  const sheetY = useSharedValue(reducedMotion ? 0 : SHEET_TRAVEL);
  const sheetMotion = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - sheetY.value / SHEET_TRAVEL), transform: [{ translateY: sheetY.value }] }));
  const scrimMotion = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - sheetY.value / SHEET_TRAVEL) }));
  useLayoutEffect(() => { playSound('sheetOpen'); if (!reducedMotion) sheetY.set(withTiming(0, ENTER)); }, [reducedMotion, sheetY]);
  const closing = useRef(false);
  const onClose = () => {
    if (closing.current) return;
    closing.current = true;
    playSound('sheetClose');
    if (reducedMotion) { closed(); return; }
    sheetY.set(withTiming(SHEET_TRAVEL, EXIT, done => { if (done) runOnJS(closed)(); }));
  };
  // Build 102: the modal draws edge to edge, so Android does not resize it for the keyboard. Lift the sheet above the
  // keyboard ourselves and scroll the box being typed in into view.
  const [keyboard, setKeyboard] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const fieldY = useRef(new Map<string, number>());
  const focused = useRef<string | null>(null);
  const reveal = (label: string) => { const y = fieldY.current.get(label);
    if (y !== undefined) scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }); };
  useEffect(() => {
    if (!keyboardEvents) return;
    const show = keyboardEvents.addListener('keyboardDidShow', e => {
      setKeyboard(e.endCoordinates.height);
      if (focused.current) { const label = focused.current; requestAnimationFrame(() => reveal(label)); }
    });
    const hide = keyboardEvents.addListener('keyboardDidHide', () => setKeyboard(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const { height: windowHeight } = (windowSize ?? noWindow)();
  const ui = useUiText();
  const { c } = useTheme();
  const korean = ui('Report a problem') !== 'Report a problem';
  const place = reportLocationLabel(location);
  const [kind, setKind] = useState('');
  const [did, setDid] = useState('');
  const [happened, setHappened] = useState('');
  const [expected, setExpected] = useState('');
  const [finished, setFinished] = useState<string | null>(null);
  const [state, setState] = useState<'editing' | 'sending' | 'failed'>('editing');
  const where = [place, did.trim()].filter(Boolean).join('\n');
  const ready = canSendBugReport({ kind, where, happened, expected }) && state !== 'sending';
  const send = async () => {
    if (!ready) return;
    setState('sending');
    const ok = await sendBugReport({ kind, where, happened, expected, finished,
      when: new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }), device: deviceLabel(), app: appLabel() });
    if (ok) { ToastAndroid.show(ui('Report sent. Thank you!'), ToastAndroid.SHORT); onClose(); }
    else setState('failed');
  };
  const field = (label: string, value: string, set: (v: string) => void, placeholder: string) => <View style={styles.block}
    onLayout={e => { fieldY.current.set(label, e.nativeEvent.layout.y); }}>
    <Txt style={[styles.label, { color: c.text }]}>{label}</Txt>
    <TextInput accessibilityLabel={ui(label)} onFocus={() => { focused.current = label; if (keyboard) reveal(label); }}
      onBlur={() => { if (focused.current === label) focused.current = null; }} multiline maxLength={2000} value={value} onChangeText={set} placeholder={ui(placeholder)}
      placeholderTextColor={c.tertiary} style={[styles.input, { color: c.text, borderColor: c.border14, backgroundColor: c.surface04 }]} />
  </View>;
  const choices = (options: readonly string[], value: string | null, set: (v: string) => void) => <View style={styles.choices}>
    {options.map(option => {
      const on = option === value;
      return <Pressable key={option} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => set(option)}
        style={[styles.choice, { borderColor: on ? c.accent : c.border14, backgroundColor: on ? c.accentSoft : 'transparent' }]}>
        <Txt verbatim style={[styles.choiceText, { color: on ? c.text : c.body }]}>{half(option, korean)}</Txt>
      </Pressable>;
    })}
  </View>;
  // Keep Send above the Android navigation bar (the modal draws edge to edge).
  const insets = useSafeAreaInsets();
  return <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
    <View style={styles.fill}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }, scrimMotion]} />
      <Animated.View accessibilityViewIsModal style={[sheetMotion, styles.sheet, { backgroundColor: c.bg, borderColor: c.hair,
        paddingBottom: keyboard ? 12 : 24 + insets.bottom, marginBottom: keyboard, maxHeight: windowHeight ? (windowHeight - keyboard) * 0.92 : '92%' }]}>
        <View style={styles.header}>
          <Txt style={[styles.title, { color: c.text }]}>Report a problem</Txt>
          <Pressable accessibilityRole="button" accessibilityLabel={ui('Close')} onPress={onClose} hitSlop={12}>
            <Txt style={[styles.close, { color: c.secondary }]}>Close</Txt>
          </Pressable>
        </View>
        <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
          <View style={styles.block}>
            <Txt style={[styles.label, { color: c.text }]}>What kind of problem was it?</Txt>
            {choices(ISSUE_KINDS, kind, setKind)}
          </View>
          {!!place && <Txt verbatim style={[styles.note, { color: c.secondary }]}>{`${ui('Screen')}: ${place}`}</Txt>}
          {field('What were you doing just before?', did, setDid, 'For example: I swiped to the next slide')}
          {field('What actually happened?', happened, setHappened, 'Describe what you saw')}
          {field('What did you expect to happen?', expected, setExpected, 'Describe what should have happened')}
          <View style={styles.block}>
            <Txt style={[styles.label, { color: c.text }]}>Could you finish what you were doing? (optional)</Txt>
            {choices(FINISHED_CHOICES, finished, setFinished)}
          </View>
          <Txt style={[styles.note, { color: c.tertiary }]}>Your phone model, Android version and app version are added. Reports are sent to the team through Google Forms.</Txt>
          {state === 'failed' && <Txt accessibilityLiveRegion="polite" style={[styles.note, { color: c.bad }]}>Could not send the report. Check your connection and try again.</Txt>}
        </ScrollView>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: !ready, busy: state === 'sending' }} disabled={!ready} onPress={() => void send()}
          style={[styles.send, { backgroundColor: c.accent, opacity: ready ? 1 : 0.4 }]}>
          <Txt style={[styles.sendText, { color: c.onAccent }]}>{state === 'sending' ? 'Sending…' : 'Send report'}</Txt>
        </Pressable>
      </Animated.View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, paddingTop: 20, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, marginBottom: 8 },
  title: { fontFamily: F.display, fontSize: 22 },
  close: { fontFamily: F.semibold, fontSize: 15 },
  body: { paddingHorizontal: 24, paddingBottom: 16, gap: 18 },
  block: { gap: 8 },
  label: { fontFamily: F.semibold, fontSize: 15, lineHeight: 21 },
  input: { minHeight: 64, maxHeight: 160, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, fontFamily: F.regular, fontSize: 15, textAlignVertical: 'top' },
  choices: { gap: 8 },
  choice: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 },
  choiceText: { fontFamily: F.medium, fontSize: 14.5, lineHeight: 20 },
  note: { fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
  send: { marginHorizontal: 24, marginTop: 8, minHeight: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  sendText: { fontFamily: F.bold, fontSize: 16 },
});
