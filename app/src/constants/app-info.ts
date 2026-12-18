import Constants from 'expo-constants';

/** TODO(Yeseong): final app name. Also update `name` in app.config.ts. */
export const APP_NAME = 'GeoLens';

/** TODO(Yeseong): public GitHub repository URL once the code is published. Empty = hidden in the UI. */
export const REPO_URL = '';

/** TODO(Yeseong): hosted privacy policy URL (required by both stores). Empty = hidden in the UI. */
export const PRIVACY_URL = '';

export const LICENSE = 'MIT';

export function appVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}
