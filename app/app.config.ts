import type { ConfigContext, ExpoConfig } from 'expo/config';

/** TODO(Yesung): final app name (also APP_NAME in src/constants/app-info.ts). */
const APP_NAME = 'Mineral ID';

/**
 * Store configuration.
 * TODO(Yesung): change BUNDLE_ID to a unique id you own (e.g. io.github.yesung.mineralid).
 *   The iOS bundleIdentifier and Android package can never change after the first store upload.
 * TODO(Yesung): after `npx eas-cli@latest init`, put the projectId in EAS_PROJECT_ID
 *   (or provide it as the EAS_PROJECT_ID environment variable).
 */
const BUNDLE_ID = 'com.example.mineralid'; // TODO: must change before the first build
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID ?? ''; // TODO: fill in after eas init
const OWNER = process.env.EAS_OWNER; // TODO (optional): Expo account name

// Bump VERSION for each store release (user-visible). Build numbers are managed remotely by EAS
// (eas.json: appVersionSource "remote" + autoIncrement), so BUILD_NUMBER is only the initial value.
const VERSION = '1.0.0';
const BUILD_NUMBER = 1;

const CAMERA_USAGE = `${APP_NAME} uses the camera to photograph rock and mineral specimens so it can identify them.`;
const PHOTOS_USAGE = `${APP_NAME} lets you choose existing photos of a specimen to identify it.`;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: APP_NAME,
  slug: 'mineral-id',
  owner: OWNER,
  version: VERSION,
  orientation: 'portrait',
  icon: './assets/images/icon.png', // TODO: replace with the real app icon (1024x1024 PNG)
  scheme: 'mineralid',
  userInterfaceStyle: 'automatic',
  backgroundColor: '#15171a',
  ios: {
    bundleIdentifier: BUNDLE_ID,
    buildNumber: String(BUILD_NUMBER),
    supportsTablet: true,
    infoPlist: {
      NSCameraUsageDescription: CAMERA_USAGE,
      NSPhotoLibraryUsageDescription: PHOTOS_USAGE,
      ITSAppUsesNonExemptEncryption: false,
      CFBundleDevelopmentRegion: 'en',
    },
  },
  android: {
    package: BUNDLE_ID,
    versionCode: BUILD_NUMBER,
    adaptiveIcon: {
      backgroundColor: '#15171a',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    permissions: ['android.permission.CAMERA'],
    blockedPermissions: ['android.permission.RECORD_AUDIO'],
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'single',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-camera',
      {
        cameraPermission: CAMERA_USAGE,
        microphonePermission: false,
        recordAudioAndroid: false,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: PHOTOS_USAGE,
        cameraPermission: CAMERA_USAGE,
        microphonePermission: false,
      },
    ],
    'expo-sqlite',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#15171a',
        image: './assets/images/splash-icon.png', // TODO: replace with the real splash image
        imageWidth: 96,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    ...(EAS_PROJECT_ID ? { eas: { projectId: EAS_PROJECT_ID } } : {}),
  },
});
