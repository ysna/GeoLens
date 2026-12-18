import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { fitLongEdge } from './normalize';

export const MAX_EDGE = 1568;
export const JPEG_QUALITY = 0.8;
/** Contract: each image <= 1.8 MB decoded. 2,000,000 base64 chars ≈ 1.5 MB, leaving headroom. */
const MAX_BASE64_LEN = 2_000_000;

export type Photo = { uri: string; width?: number; height?: number };

/** Resize to a 1568 px long edge, JPEG 0.8, and return base64. Retries at lower quality if too big. */
export async function prepareImage(photo: Photo): Promise<string> {
  let quality = JPEG_QUALITY;
  for (let attempt = 0; attempt < 3; attempt++) {
    const ctx = ImageManipulator.manipulate(photo.uri);
    const target =
      photo.width && photo.height ? fitLongEdge(photo.width, photo.height, MAX_EDGE) : null;
    if (target) {
      ctx.resize(target);
    }
    let ref = await ctx.renderAsync();
    if (!target) {
      // Original size unknown: check again after rendering
      const t2 = fitLongEdge(ref.width, ref.height, MAX_EDGE);
      if (t2) {
        ctx.resize(t2);
        ref = await ctx.renderAsync();
      }
    }
    const saved = await ref.saveAsync({ format: SaveFormat.JPEG, compress: quality, base64: true });
    const b64 = stripDataPrefix(saved.base64 ?? '');
    if (!b64) throw new Error('Could not convert the image.');
    if (b64.length <= MAX_BASE64_LEN || attempt === 2) return b64;
    quality -= 0.2;
  }
  throw new Error('Could not convert the image.');
}

/** Small thumbnail for the field notebook (320 px long edge). */
export async function makeThumbnail(photo: Photo): Promise<{ uri: string; base64: string }> {
  const ctx = ImageManipulator.manipulate(photo.uri);
  const target = photo.width && photo.height ? fitLongEdge(photo.width, photo.height, 320) : null;
  ctx.resize(target ?? { width: 320 });
  const ref = await ctx.renderAsync();
  const saved = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  return { uri: saved.uri, base64: stripDataPrefix(saved.base64 ?? '') };
}

export function stripDataPrefix(b64: string): string {
  const i = b64.indexOf('base64,');
  return i >= 0 ? b64.slice(i + 7) : b64;
}
