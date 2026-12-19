import { useColorScheme } from 'react-native';

import { Palette, type ThemeColors } from '@/constants/theme';

import { useSettings } from './use-settings';

/** Light by default; "Dark" or "System" can be picked in Settings. */
export function useTheme(): { colors: ThemeColors; scheme: 'dark' | 'light' } {
  const system = useColorScheme();
  const [settings] = useSettings();
  const pref = settings?.theme ?? 'light';
  const scheme = pref === 'system' ? (system === 'dark' ? 'dark' : 'light') : pref;
  return { colors: Palette[scheme], scheme };
}
