import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { APP_NAME } from '@/constants/app-info';
import { AiConsentProvider } from '@/components/ai-consent';
import { PendingSync } from '@/components/pending-sync';
import { SessionProvider } from '@/lib/session';
import { useTheme } from '@/lib/use-theme';

export default function RootLayout() {
  const { colors, scheme } = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
    },
  };
  return (
    <ThemeProvider value={navTheme}>
      <SessionProvider>
        <AiConsentProvider>
        <PendingSync />
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.background },
            headerShadowVisible: false,
            headerTintColor: colors.text,
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: colors.background },
            headerBackButtonDisplayMode: 'minimal',
          }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: APP_NAME }} />
          <Stack.Screen name="encyclopedia" options={{ headerShown: false }} />
          <Stack.Screen name="observe" options={{ title: 'Observations' }} />
          <Stack.Screen name="result" options={{ title: 'Result', gestureEnabled: true }} />
          <Stack.Screen name="record/[id]" options={{ title: 'Specimen' }} />
          <Stack.Screen name="report/[id]" options={{ title: 'Discovery report' }} />
          <Stack.Screen name="mineral/[id]" options={{ title: 'Encyclopedia' }} />
          <Stack.Screen name="quiz" options={{ title: 'Mineral quiz' }} />
          <Stack.Screen name="minerals-near" options={{ title: 'Minerals near you' }} />
          <Stack.Screen name="missions/index" options={{ title: 'Field missions' }} />
          <Stack.Screen name="missions/[id]" options={{ title: 'Mission' }} />
          <Stack.Screen name="lessons/index" options={{ title: 'Lessons' }} />
          <Stack.Screen name="discovery/index" options={{ title: 'Discovery' }} />
          <Stack.Screen name="discovery/mystery" options={{ title: 'Mystery Mineral' }} />
          <Stack.Screen name="discovery/specimen" options={{ title: 'Guess first' }} />
          <Stack.Screen name="discovery/compare" options={{ title: 'Hypothesis vs GeoLens' }} />
          <Stack.Screen name="study/index" options={{ title: 'Validation study' }} />
          <Stack.Screen name="study/specimen" options={{ title: 'Specimen' }} />
          <Stack.Screen name="study/new-trial" options={{ title: 'New trial' }} />
          <Stack.Screen name="study/trial/[id]" options={{ title: 'Trial' }} />
          <Stack.Screen name="study/analysis" options={{ title: 'Accuracy Lab' }} />
        </Stack>
        </AiConsentProvider>
      </SessionProvider>
    </ThemeProvider>
  );
}
