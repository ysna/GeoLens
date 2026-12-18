import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { fitLongEdge } from './normalize';

export const MAX_EDGE = 1568;
export const JPEG_QUALITY = 0.8;
/** 계약: 이미지 1장당 ~1.5MB 이하 (base64 길이 기준 약 2MB) */
const MAX_BASE64_LEN = 2_000_000;

export type Photo = { uri: string; width?: number; height?: number };

/** 긴 변 1568px, JPEG 0.8 로 줄이고 base64 를 반환한다. 너무 크면 품질을 낮춰 재시도. */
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
      // 원본 크기를 몰랐던 경우 렌더 후 다시 확인
      const t2 = fitLongEdge(ref.width, ref.height, MAX_EDGE);
      if (t2) {
        ctx.resize(t2);
        ref = await ctx.renderAsync();
      }
    }
    const saved = await ref.saveAsync({ format: SaveFormat.JPEG, compress: quality, base64: true });
    const b64 = stripDataPrefix(saved.base64 ?? '');
    if (!b64) throw new Error('이미지 변환에 실패했어요.');
    if (b64.length <= MAX_BASE64_LEN || attempt === 2) return b64;
    quality -= 0.2;
  }
  throw new Error('이미지 변환에 실패했어요.');
}

/** 기록용 작은 썸네일 (긴 변 320px) */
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
