import type { KV } from './history-core';

/** App settings persisted in the same on-device key-value store as the field notebook. */
export type Settings = {
  /** Opt-in anonymous accuracy feedback. OFF by default. */
  shareAccuracy: boolean;
  /** Validation-study tools (opened from About). Off by default. Study data never leaves the device. */
  studyMode: boolean;
  /** Permission to send photos to the GeoLens server / Anthropic's Claude for identification. Asked once. */
  aiConsent: boolean;
  /** Appearance. Light by default. */
  theme: ThemePref;
};

export type ThemePref = 'light' | 'dark' | 'system';
const THEMES: ThemePref[] = ['light', 'dark', 'system'];

export const DEFAULT_SETTINGS: Settings = { shareAccuracy: false, studyMode: false, aiConsent: false, theme: 'light' };
const KEY = 'settings:v1';

export function parseSettings(raw: string | null): Settings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const v = JSON.parse(raw);
    return {
      shareAccuracy: v?.shareAccuracy === true,
      studyMode: v?.studyMode === true,
      aiConsent: v?.aiConsent === true,
      theme: THEMES.includes(v?.theme) ? v.theme : 'light',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function createSettingsStore(store: KV) {
  let cache: Settings | null = null;
  const listeners = new Set<(s: Settings) => void>();
  return {
    /** Last loaded value (synchronous), or null before the first load. */
    peek(): Settings | null {
      return cache;
    },
    async get(): Promise<Settings> {
      if (!cache) cache = parseSettings(await store.getItem(KEY));
      return cache;
    },
    async set(patch: Partial<Settings>): Promise<Settings> {
      const next = { ...(await this.get()), ...patch };
      cache = next;
      await store.setItem(KEY, JSON.stringify(next));
      listeners.forEach((l) => l(next));
      return next;
    },
    subscribe(l: (s: Settings) => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}
