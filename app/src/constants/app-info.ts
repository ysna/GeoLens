import Constants from 'expo-constants';

export const APP_NAME = 'GeoLens';

/** Short description (About tab, README). */
export const TAGLINE = 'Your Pocket Geoscience Lab';
export const MOTTO = 'Observe. Hypothesize. Test. Discover.';
/** What GeoLens stands for: the photo is a starting point, tests settle it. */
export const EVIDENCE_LINE = 'A photo suggests. Evidence decides.';

/** About → "Why GeoLens?" (collapsed by default). */
export const WHY_GEOLENS = [
  'GeoLens makes mineralogy and geoscience accessible to everyone. A photo can suggest what a mineral might be, but scientific identification needs evidence.',
  'GeoLens encourages you to observe, form hypotheses, run simple tests and reconsider your conclusions. By linking mineral ID with local geology, everyday materials, environmental responsibility and hands-on exploration, it turns everyday discoveries into scientific inquiry.',
];

export const PILLARS: { title: string; text: string; icon: 'camera-outline' | 'flask-outline' | 'school-outline' | 'compass-outline' }[] = [
  { title: 'Identify', text: 'Image-based mineral identification', icon: 'camera-outline' },
  { title: 'Investigate', text: 'Evidence-based testing', icon: 'flask-outline' },
  { title: 'Learn', text: 'Accessible geoscience', icon: 'school-outline' },
  { title: 'Explore', text: 'Responsible field exploration', icon: 'compass-outline' },
];

/** About → "How GeoLens was built" (collapsed). */
export const HOW_BUILT = [
  'Developed by Yeseong Na, a student mineral collector. Free and open source.',
  'Mineral data is compiled from standard references (see Sources).',
  'The offline photo hint uses a small model that runs on your phone. It is based on DINOv2 (Meta AI, Apache 2.0) and learned from mineral photos by Rob Lavinsky, iRocks.com (CC BY-SA 3.0).',
];

/** About → "How accuracy is checked" (collapsed). */
export const HOW_CHECKED = [
  'The Accuracy Lab tests GeoLens on independently labeled specimens, comparing photo-only answers with answers after observations and tests.',
  'Results use Wilson 95% confidence intervals and an exact McNemar test; each specimen is counted once.',
];

/** Public source repository. Empty = hidden in the UI. */
export const REPO_URL = 'https://github.com/ysna/GeoLens';

/** Hosted privacy policy (required by both stores). Empty = hidden in the UI. */
export const PRIVACY_URL = 'https://ysna.github.io/GeoLens/privacy.html';

export const DEVELOPER = 'Yeseong Na';

export const LICENSE = 'MIT';

export function appVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}
