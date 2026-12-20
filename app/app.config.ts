import type { ConfigContext, ExpoConfig } from 'expo/config';

/** App name (also APP_NAME in src/constants/app-info.ts). */
const APP_NAME = 'GeoLens';

/**
 * Store configuration.
 * BUNDLE_ID is final (confirmed 2026-12-19). The iOS bundleIdentifier and Android package can
 *   never change after the first store upload.
 * TODO(Yeseong): after `npx eas-cli@latest init`, put the projectId in EAS_PROJECT_ID
 *   (or provide it as the EAS_PROJECT_ID environment variable).
 */
const BUNDLE_ID = 'com.yeseong.geolens';
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID ?? '02e98065-5626-4caf-b45e-0974582efa44'; // TODO: fill in after eas init
const OWNER = process.env.EAS_OWNER; // TODO (optional): Expo account name

// Bump VERSION for each store release (user-visible). Build numbers are managed remotely by EAS
// (eas.json: appVersionSource "remote" + autoIncrement), so BUILD_NUMBER is only the initial value.
const VERSION = '1.0.0';
const BUILD_NUMBER = 1;

const CAMERA_USAGE = `${APP_NAME} uses the camera to photograph rock and mineral specimens so it can identify them.`;
const LOCATION_USAGE = `${APP_NAME} uses your location only when you tap a location button: to save where you found a specimen in your on-device notebook, or to find your US state for "Minerals near you". It stays on your phone unless you tap "Show local geology".`;
const PHOTOS_USAGE = `${APP_NAME} lets you choose existing photos of a specimen to identify it.`;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: APP_NAME,
  slug: 'geolens',
  owner: OWNER,
  version: VERSION,
  orientation: 'portrait',
  icon: './assets/images/icon.png', // GeoLens icon; SVG sources in assets/icon-src/
  scheme: 'geolens',
  userInterfaceStyle: 'automatic',
  backgroundColor: '#f8f5ff',
  ios: {
    bundleIdentifier: BUNDLE_ID,
    buildNumber: String(BUILD_NUMBER),
    // iPhone-first for v1.0: iPad runs it in iPhone mode, so no iPad screenshots are needed yet.
    supportsTablet: false,
    infoPlist: {
      NSCameraUsageDescription: CAMERA_USAGE,
      NSPhotoLibraryUsageDescription: PHOTOS_USAGE,
      NSLocationWhenInUseUsageDescription: LOCATION_USAGE,
      ITSAppUsesNonExemptEncryption: false,
      CFBundleDevelopmentRegion: 'en',
    },
    // Required-reason APIs used by React Native / Expo modules (Expo guide: Apple privacy).
    privacyManifests: {
      NSPrivacyAccessedAPITypes: [
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults', NSPrivacyAccessedAPITypeReasons: ['CA92.1'] },
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp', NSPrivacyAccessedAPITypeReasons: ['C617.1', '0A2A.1'] },
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategorySystemBootTime', NSPrivacyAccessedAPITypeReasons: ['35F9.1'] },
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryDiskSpace', NSPrivacyAccessedAPITypeReasons: ['E174.1', '85F4.1'] },
      ],
    },
  },
  android: {
    package: BUNDLE_ID,
    versionCode: BUILD_NUMBER,
    adaptiveIcon: {
      backgroundColor: '#c1abff',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    permissions: [
      'android.permission.CAMERA',
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.ACCESS_FINE_LOCATION',
    ],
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
      'expo-location',
      {
        // Foreground only ("while using the app"); no background location, no motion.
        locationWhenInUsePermission: LOCATION_USAGE,
        locationAlwaysAndWhenInUsePermission: false,
        locationAlwaysPermission: false,
        motionUsagePermission: false,
        locationFullAccuracyPermission: false,
        isIosBackgroundLocationEnabled: false,
        isAndroidBackgroundLocationEnabled: false,
        isAndroidForegroundServiceEnabled: false,
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#c1abff',
        image: './assets/images/splash-icon.png',
        imageWidth: 200,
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
