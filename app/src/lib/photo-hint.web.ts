import type { HistoryRecord } from './history';
import type { PhotoHint } from './photo-hint-core';

/** The on-device model needs a native build; the web preview leaves the photo hint out. */
export const PHOTO_HINT_AVAILABLE = false;

export async function photoHint(_rec: HistoryRecord): Promise<PhotoHint> {
  throw new Error('Not available on web');
}
