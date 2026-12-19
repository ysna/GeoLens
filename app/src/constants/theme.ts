import { Platform } from 'react-native';

/**
 * GeoLens palette, matched to the app icon: coral #ff9a8b → #ff5e7e, navy ink #22304a, teal stone
 * #2bb3a3 / #7fe3d3. Light (airy, warm pink) is the default; dark is coral on navy.
 *
 * Contrast (WCAG): `text`/`textMuted` ≥ 4.5:1 on background and surface; `accent` is the text-safe
 * coral (≥ 4.5:1); `primary` fills carry white bold text (≥ 4.5:1). `brand` is decorative only
 * (bars, icons, borders) — never body text on a light background.
 */
export const Palette = {
  light: {
    background: '#fff7f6',
    surface: '#ffffff',
    surfaceAlt: '#ffeceb',
    border: '#f6d9d8',
    text: '#22304a', // navy ink, 12.5:1
    textMuted: '#5d6880', // 5.3:1
    accent: '#c92f52', // text-safe coral, 5.0:1
    accentText: '#ffffff', // on `primary`
    primary: '#d93556', // white text 4.6:1
    brand: '#ff6f7f',
    brandSoft: '#ffe3e6',
    teal: '#137a71',
    tealSoft: '#dcf6f2',
    onHero: '#22304a', // ink on the coral gradient, ≥ 4.5:1
    danger: '#b3261e',
    dangerBg: '#fde7e4',
    ok: '#137a71',
    // Confidence tags: teal / amber / periwinkle (low is honest, not an error).
    confHigh: '#137a71',
    confMedium: '#9a5b00',
    confLow: '#4d63a8',
  },
  dark: {
    background: '#141c2c', // deep navy
    surface: '#1c2740',
    surfaceAlt: '#26324f',
    border: '#34426a',
    text: '#f4f1f5',
    textMuted: '#aab3c8',
    accent: '#ff8a96',
    accentText: '#ffffff',
    primary: '#d93556',
    brand: '#ff7f8c',
    brandSoft: '#3a2a44',
    teal: '#7fe3d3',
    tealSoft: '#173a44',
    onHero: '#22304a',
    danger: '#ff7a70',
    dangerBg: '#3d1f2a',
    ok: '#7fe3d3',
    confHigh: '#7fe3d3',
    confMedium: '#ffc46b',
    confLow: '#a9b8ff',
  },
} as const;

export type ThemeColors = { [K in keyof typeof Palette.light]: string };

export const Fonts = {
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  serif: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }),
};

export const Spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const Radius = { sm: 8, md: 12, lg: 20 } as const;
/** Minimum tap target (above the 44–48 pt accessibility guideline). */
export const TapTarget = 52;
