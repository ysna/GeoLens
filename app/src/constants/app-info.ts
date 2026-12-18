import Constants from 'expo-constants';

/** TODO(Yesung): final app name. Also update `name` in app.config.ts. */
export const APP_NAME = 'Mineral ID';

/** TODO(Yesung): public GitHub repository URL once the code is published. Empty = hidden in the UI. */
export const REPO_URL = '';

/** TODO(Yesung): hosted privacy policy URL (required by both stores). Empty = hidden in the UI. */
export const PRIVACY_URL = '';

export const LICENSE = 'MIT';

export function appVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}
