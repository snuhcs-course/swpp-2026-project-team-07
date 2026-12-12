import { useCallback, useEffect, useRef, useState } from 'react';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useUiText } from '../design/language';
import { haptic, playSound } from '../design/feedback';
import { useTheme } from '../design/theme';
import { F } from '../design/tokens';
import { Frame, useFrameLayout } from '../design/frame';
import { ReportProblemButton } from '../design/ReportProblemButton';
import { REPORT_BUTTON } from '../design/reportLayout';
import { storePrivacy } from '../services/storePrivacy';
import { STORE_PRIVACY_URL } from '../services/storeEndpoint';
import { setDiagnostics } from '../services/telemetry';

export const uploadDisclosure = 'OutLoud coaching is free and runs online, so the app needs your permission to upload before you can use it. OutLoud automatically uploads the slides you open for coaching, recordings, transcripts, audience settings and Q&A. With live feedback, audio uploads while you record. ElevenLabs transcribes audio with slide vocabulary. OpenRouter and its model providers process slide images, text and transcripts for feedback. After 30 days without activity from this installation, OutLoud deletes its uploads and derived results. Each provider retains data under its published terms. Your local recordings stay on this phone. To withdraw consent, touch and hold OutLoud on Home, then choose Withdraw upload consent. OutLoud then deletes the uploads and results of this phone from its server right away and stays locked until you allow uploads again.';
export const diagnosticsLabel = 'Share diagnostics to help improve OutLoud (optional)';
export const diagnosticsDisclosure = 'If you tick this, OutLoud sends Google Firebase crash reports, app-not-responding events, which features you open, whether core tasks succeed, and how long tasks and server requests take. It never sends recordings, slides, text or your name. Crash reports are kept for 90 days and usage data for 2 months. To switch this off, touch and hold OutLoud on Home.';
const recoveryDisclosure = 'The previous private workspace is unavailable. Allow uploads to create a new workspace for this phone. Pending uploads may resume. Your local recordings are saved.';

type PrivacyPrompt = { expired: boolean; next?: () => void };

export function useStorePrivacyPrompt() {
  const [prompt, setPrompt] = useState<PrivacyPrompt | null>(null);
  const pending = useRef<PrivacyPrompt | null>(null);
  const show = useCallback((next?: () => void) => {
    if (pending.current) return;
    const request = { expired: storePrivacy.read() === 'expired', next };
    pending.current = request;
    setPrompt(request);
  }, []);
  const allow = (request: PrivacyPrompt, diagnostics: boolean) => {
    if (pending.current !== request) return true;
    try { storePrivacy.write('enabled'); }
    catch { return false; }
    if (diagnostics) void setDiagnostics(true).catch(() => {});
    pending.current = null;
    setPrompt(null);
    request.next?.();
    return true;
  };
  return { show, dialog: prompt && <StorePrivacyDialog expired={prompt.expired} onAllow={diagnostics => allow(prompt, diagnostics)} /> };
}

// The only way past this dialog is to allow uploads; it cannot be dismissed.
function StorePrivacyDialog({ expired, onAllow }: { expired: boolean; onAllow: (diagnostics: boolean) => boolean }) {
  const ui = useUiText();
  const { c } = useTheme();
  const { reportPosition } = useFrameLayout();
  const [error, setError] = useState('');
  // Diagnostics are a separate, optional choice and start unticked.
  const [diagnostics, setDiagnosticsChoice] = useState(false);
  // Claude (Anthropic), 2026-12-06 (T1): ease in like the app's other dialogs instead of popping.
  const reducedMotion = useReducedMotion();
  const v = useSharedValue(reducedMotion ? 1 : 0);
  useEffect(() => { playSound('sheetOpen'); if (!reducedMotion) v.set(withTiming(1, { duration: 420, easing: Easing.bezier(0.2, 0.8, 0.2, 1) })); }, [reducedMotion, v]);
  const card = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * 12 }, { scale: 0.94 + 0.06 * v.value }] }));
  const openPolicy = () => {
    setError('');
    // Keep the choice and any pending navigation when the user returns from the browser.
    void Linking.openURL(STORE_PRIVACY_URL).catch(() => setError('Could not open the privacy policy.'));
  };
  const allow = () => {
    if (!onAllow(diagnostics)) { haptic('reject'); setError('Could not save your upload consent.'); }
  };
  const body = (expired ? ui(recoveryDisclosure) + '\n\n' : '') + ui(uploadDisclosure);
  return (
    <Modal transparent animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={() => {}}>
      <View accessibilityViewIsModal style={[styles.overlay, { backgroundColor: c.scrim, paddingTop: reportPosition.top + REPORT_BUTTON.height + REPORT_BUTTON.gap }]}>
        <Animated.View testID="store-privacy-dialog" style={[styles.card, { backgroundColor: c.dialog, borderColor: c.border12 }, card]}>
          <Text accessibilityRole="header" style={[styles.title, { color: c.strong }]}>{ui('Allow uploads to use OutLoud')}</Text>
          <ScrollView style={styles.disclosure} persistentScrollbar>
            <Text style={[styles.body, { color: c.text }]}>{body}</Text>
          </ScrollView>
          <Pressable testID="store-diagnostics-choice" accessibilityRole="checkbox" accessibilityState={{ checked: diagnostics }}
            onPress={() => setDiagnosticsChoice(value => !value)} style={styles.choice}>
            <View style={[styles.box, { borderColor: c.strong, backgroundColor: diagnostics ? c.strong : 'transparent' }]}>
              {diagnostics && <Text style={[styles.tick, { color: c.bg }]}>✓</Text>}
            </View>
            <View style={styles.choiceText}>
              <Text style={[styles.choiceLabel, { color: c.strong }]}>{ui(diagnosticsLabel)}</Text>
              <Text style={[styles.small, { color: c.text }]}>{ui(diagnosticsDisclosure)}</Text>
            </View>
          </Pressable>
          {error !== '' && <Text accessibilityRole="alert" style={[styles.body, { color: c.bad }]}>{ui(error)}</Text>}
          <View style={[styles.actions, { borderColor: c.border12 }]}>
            <Pressable accessibilityRole="link" onPress={openPolicy} style={styles.action}>
              <Text style={[styles.actionText, styles.linkText, { color: c.text }]}>{ui('Privacy policy')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={allow} style={[styles.action, { backgroundColor: c.strong }]}>
              <Text style={[styles.actionText, { color: c.bg }]}>{ui('Allow uploads')}</Text>
            </Pressable>
          </View>
        </Animated.View>
        <Frame overlay topRight={<ReportProblemButton getLocation={() => ({ screen: 'home', view: 'upload-consent' })} />} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  card: { width: '100%', maxWidth: 400, maxHeight: '100%', borderWidth: 1, borderRadius: 24, padding: 18, gap: 12 },
  title: { fontFamily: F.display, fontSize: 20, lineHeight: 25 },
  disclosure: { flexGrow: 0, flexShrink: 1 },
  body: { fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  actions: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 4, gap: 6 },
  action: { minHeight: 48, justifyContent: 'center', alignItems: 'center', padding: 8, borderRadius: 14 },
  actionText: { fontFamily: F.semibold, fontSize: 15, textAlign: 'center' },
  linkText: { textDecorationLine: 'underline' },
  choice: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', minHeight: 48, paddingVertical: 4 },
  box: { width: 22, height: 22, borderWidth: 2, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  tick: { fontFamily: F.semibold, fontSize: 14, lineHeight: 16 },
  choiceText: { flex: 1, gap: 2 },
  choiceLabel: { fontFamily: F.semibold, fontSize: 15, lineHeight: 20 },
  small: { fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
});
