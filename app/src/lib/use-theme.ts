import { useColorScheme } from 'react-native';

import { Palette, type ThemeColors } from '@/constants/theme';

export function useTheme(): { colors: ThemeColors; scheme: 'dark' | 'light' } {
  const scheme = useColorScheme() === 'light' ? 'light' : 'dark';
  return { colors: Palette[scheme], scheme };
}
