import { Platform } from 'react-native';

/** 현장 노트 느낌의 팔레트. 다크(현무암) 기본, 라이트(종이)도 지원. */
export const Palette = {
  dark: {
    background: '#15171a', // 현무암
    surface: '#1e2125',
    surfaceAlt: '#272b30',
    border: '#353a41',
    text: '#ece8df', // 밝은 잉크
    textMuted: '#a7a299',
    accent: '#d0742a', // 구리
    accentText: '#15171a',
    danger: '#e05246',
    dangerBg: '#3a1714',
    ok: '#7fb069',
  },
  light: {
    background: '#f3efe6', // 노트 종이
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
  },
} as const;

export type ThemeColors = { [K in keyof typeof Palette.dark]: string };

export const Fonts = {
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  serif: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }),
};

export const Spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const Radius = { sm: 6, md: 10, lg: 16 } as const;
/** 최소 터치 영역 (접근성 권장 44~48pt) */
export const TapTarget = 52;
