import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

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
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.text,
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: colors.background },
            headerBackButtonDisplayMode: 'minimal',
          }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: '광물 감별기' }} />
          <Stack.Screen name="observe" options={{ title: '관찰값 입력' }} />
          <Stack.Screen name="result" options={{ title: '감별 결과', gestureEnabled: true }} />
          <Stack.Screen name="record/[id]" options={{ title: '기록' }} />
          <Stack.Screen name="mineral/[id]" options={{ title: '도감' }} />
        </Stack>
      </SessionProvider>
    </ThemeProvider>
  );
}
