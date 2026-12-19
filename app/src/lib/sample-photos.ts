import { Asset } from 'expo-asset';

import type { Photo } from './images';
import { SAMPLE_PHOTO_MODULES, SAMPLE_PHOTO_SIZES } from './sample';

/** Resolve the bundled sample images to local URIs the normal photo pipeline can read. */
export async function loadSamplePhotos(): Promise<Photo[]> {
  const assets = await Promise.all(SAMPLE_PHOTO_MODULES.map((m) => Asset.fromModule(m).downloadAsync()));
  return assets.map((a, i) => ({ uri: a.localUri ?? a.uri, ...SAMPLE_PHOTO_SIZES[i] }));
}
