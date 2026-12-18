import { Platform } from 'react-native';

/** Field-notebook palette. Dark (basalt) by default; light (paper) supported. */
export const Palette = {
  dark: {
    background: '#15171a', // basalt
    surface: '#1e2125',
    surfaceAlt: '#272b30',
    border: '#353a41',
    text: '#ece8df', // ink
    textMuted: '#a7a299',
    accent: '#d0742a', // copper
    accentText: '#15171a',
    danger: '#e05246',
    dangerBg: '#3a1714',
    ok: '#7fb069',
    // Confidence tags: green / amber / slate-blue (low is not an error, just honest).
    confHigh: '#7fb069',
    confMedium: '#e0b04a',
    confLow: '#8ea7c4',
  },
  light: {
    background: '#f3efe6', // notebook paper
    surface: '#fbf8f2',
    surfaceAlt: '#ebe5d8',
    border: '#d6cfbf',
    text: '#22201c',
    textMuted: '#6b665d',
    accent: '#b45f1c',
    accentText: '#fbf8f2',
    danger: '#b3261e',
    dangerBg: '#fbe3e0',
    ok: '#4c7a3a',
    confHigh: '#3f7a2e',
    confMedium: '#9a6b00',
    confLow: '#47648a',
  },
} as const;

export type ThemeColors = { [K in keyof typeof Palette.dark]: string };

export const Fonts = {
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  serif: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }),
};

export const Spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const Radius = { sm: 6, md: 10, lg: 16 } as const;
/** Minimum tap target (above the 44–48 pt accessibility guideline). */
export const TapTarget = 52;
