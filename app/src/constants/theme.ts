import { Platform } from 'react-native';

/**
 * GeoLens palette, matched to the app icon: light purple #d9ccff → #b39cf7, navy ink #22304a,
 * teal stone #2bb3a3 / #7fe3d3. Light (airy lavender) is the default; dark is purple on navy.
 *
 * Contrast (WCAG): `text`/`textMuted` ≥ 4.5:1 on background and surface; `accent` is the text-safe
 * purple (≥ 4.5:1); `primary` fills carry white bold text (≥ 4.5:1). `brand` is decorative only
 * (bars, icons, borders) — never body text on a light background.
 * Tags (text on an 8% tint of their own color) and teal/confidence colors stay ≥ 4.5:1 on
 * background, surface and surfaceAlt. Disabled buttons use textMuted on surfaceAlt (≥ 4.5:1), not
 * a faded primary. Checked by the contrast table in the Dec 2026 accessibility pass.
 */
export const Palette = {
  light: {
    background: '#f8f5ff',
    surface: '#ffffff',
    surfaceAlt: '#efe9ff',
    border: '#e2d9f7',
    text: '#22304a', // navy ink, 12.5:1
    textMuted: '#5d6880', // 5.3:1
    accent: '#6a3fc8', // text-safe purple, 6.2:1
    accentText: '#ffffff', // on `primary`
    primary: '#6a3fc8', // white text 6.6:1
    brand: '#9d80f2',
    brandSoft: '#ece4ff',
    teal: '#107068', // 5.6:1 on surface
    tealSoft: '#dcf6f2',
    onHero: '#22304a', // ink on the lavender gradient, ≥ 4.5:1
    danger: '#b3261e',
    dangerBg: '#fde7e4',
    ok: '#107068',
    // Confidence tags: teal / amber / periwinkle (low is honest, not an error).
    confHigh: '#107068',
    confMedium: '#8a5200',
    confLow: '#455a9e',
  },
  dark: {
    background: '#141c2c', // deep navy
    surface: '#1c2740',
    surfaceAlt: '#26324f',
    border: '#34426a',
    text: '#f4f1f5',
    textMuted: '#aab3c8',
    accent: '#c4b0ff',
    accentText: '#ffffff',
    primary: '#6a3fc8',
    brand: '#b39cff',
    brandSoft: '#2f2a4a',
    teal: '#7fe3d3',
    tealSoft: '#173a44',
    onHero: '#22304a',
    danger: '#ff8a80',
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
