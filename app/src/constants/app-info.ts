import Constants from 'expo-constants';

export const APP_NAME = 'GeoLens';

/** Short description (About tab, README). */
export const TAGLINE = 'Your Pocket Geoscience Lab';
export const MOTTO = 'Observe. Identify. Test. Explore.';

/** Public source repository. Empty = hidden in the UI. */
export const REPO_URL = 'https://github.com/ysna/GeoLens';

/** Hosted privacy policy (required by both stores). Empty = hidden in the UI. */
export const PRIVACY_URL = 'https://ysna.github.io/GeoLens/privacy.html';

export const DEVELOPER = 'Yeseong Na';

export const LICENSE = 'MIT';

export function appVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}
