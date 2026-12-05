// AI-generated/modified with Claude (Anthropic), Iteration 2 (2026-10-14).
// OpenAI Codex light-mode root: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-081
// Attribution: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-043
// OutLoud redesign: one full-screen route; screens and transitions live in AppShell.
// OpenAI Codex landscape follow-up: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-053
// OpenAI Codex native carousel gesture: docs/ai-collaboration/prompt-logs/jaewon/iteration-2.md#record-109
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { View } from 'react-native';
import { ThemeProvider, useTheme } from '../design/theme';
import { useEffect } from 'react';
import { syncDiagnostics } from '../services/telemetry';

// Claude (Anthropic), 2026-12-05: IBM Plex Mono, and IBM Plex Sans KR for Korean (design/tokens.ts F), bundled under
// assets/fonts (SIL Open Font License, assets/fonts/OFL-IBM-Plex.txt).
const FONTS = {
  IBMPlexMono_400Regular: require('../../assets/fonts/IBMPlexMono_400Regular.ttf'),
  IBMPlexMono_500Medium: require('../../assets/fonts/IBMPlexMono_500Medium.ttf'),
  IBMPlexMono_600SemiBold: require('../../assets/fonts/IBMPlexMono_600SemiBold.ttf'),
  IBMPlexMono_700Bold: require('../../assets/fonts/IBMPlexMono_700Bold.ttf'),
  IBMPlexSansKR_400Regular: require('../../assets/fonts/IBMPlexSansKR_400Regular.ttf'),
  IBMPlexSansKR_500Medium: require('../../assets/fonts/IBMPlexSansKR_500Medium.ttf'),
  IBMPlexSansKR_600SemiBold: require('../../assets/fonts/IBMPlexSansKR_600SemiBold.ttf'),
  IBMPlexSansKR_700Bold: require('../../assets/fonts/IBMPlexSansKR_700Bold.ttf'),
};

export default function Layout() {
  const [loaded, error] = useFonts(FONTS);
  return <GestureHandlerRootView style={{ flex: 1 }}><ThemeProvider><AppLayout ready={loaded || !!error} /></ThemeProvider></GestureHandlerRootView>;
}

function AppLayout({ ready }: { ready: boolean }) {
  const { mode, c } = useTheme();
  // Beta telemetry: align Firebase collection with the tester's stored diagnostics choice.
  useEffect(() => { syncDiagnostics(); }, []);
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  return (
    <>
      <StatusBar style={mode === 'light' ? 'dark' : 'light'} />
      <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="index" />
      </Stack>
    </>
  );
}
