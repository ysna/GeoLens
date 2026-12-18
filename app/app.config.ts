import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * 스토어 배포 설정.
 * TODO(예성): 아래 BUNDLE_ID 를 본인 소유 도메인 기반의 고유 ID 로 바꾸세요. (예: kr.yeseong.mineralid)
 *   - iOS bundleIdentifier 와 Android package 는 스토어에 한 번 올리면 변경할 수 없습니다.
 * TODO(예성): `npx eas-cli@latest init` 실행 후 생성되는 projectId 를 EAS_PROJECT_ID 에 넣거나
 *   환경변수 EAS_PROJECT_ID 로 주입하세요.
 */
const BUNDLE_ID = 'com.example.mineralid'; // TODO: 반드시 변경
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID ?? ''; // TODO: eas init 후 입력
const OWNER = process.env.EAS_OWNER; // TODO(선택): Expo 계정/조직 이름

// 스토어 제출마다 올리세요. version = 사용자에게 보이는 버전, buildNumber/versionCode = 빌드 번호.
// eas.json 의 production 프로필은 autoIncrement 를 쓰므로(remote 버전 관리) 아래 숫자는 초기값입니다.
const VERSION = '1.0.0';
const BUILD_NUMBER = 1;

const CAMERA_USAGE = '광물 표본을 촬영해 종류를 감별하기 위해 카메라를 사용합니다.';
const PHOTOS_USAGE = '이미 찍어 둔 광물 사진을 골라 감별하기 위해 사진 보관함에 접근합니다.';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: '광물 감별기',
  slug: 'mineral-id',
  owner: OWNER,
  version: VERSION,
  orientation: 'portrait',
  icon: './assets/images/icon.png', // TODO: 실제 앱 아이콘(1024x1024 PNG)으로 교체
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
      CFBundleDevelopmentRegion: 'ko',
      CFBundleAllowMixedLocalizations: true,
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
  locales: {
    ko: './locales/ko.json',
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
        image: './assets/images/splash-icon.png', // TODO: 실제 스플래시 이미지로 교체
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
