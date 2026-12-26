import { ApiError, identify, serverReachable } from './api';
import { agreementOf, geolensMineral, saveOwnHypothesis } from './discovery';
import {
  history,
  newPending,
  readFieldPhotos,
  saveFieldPhoto,
  saveThumbnail,
  WAITING_RESULT,
  type HistoryRecord,
} from './history';
import type { PendingInfo } from './history-core';
import { kv } from './history-kv';
import { makeThumbnail, type Photo } from './images';
import { ERROR_MESSAGES } from './normalize';
import { createPendingSync } from './pending-core';
import type { Observations } from './types';
import { settings } from './use-settings';

export const pendingSync = createPendingSync({
  list: history.list,
  get: history.get,
  update: history.update,
  readPhotos: readFieldPhotos,
  identify: (images, obs, tests) => identify(images, obs, tests),
  errorOf: (e) =>
    e instanceof ApiError ? { code: e.code, message: e.message } : { code: 'unknown', message: ERROR_MESSAGES.unknown },
  reachable: () => serverReachable(),
  allowed: async () => (await settings.get()).aiConsent,
  onIdentified: (waiting, result) => {
    const h = waiting.pending?.hypothesis;
    if (!h) return;
    saveOwnHypothesis(kv, {
      recordId: waiting.id,
      hypothesisId: h.id,
      reason: h.reason,
      geolensTopId: geolensMineral(result)?.id ?? null,
      agree: agreementOf(h.id, result).kind === 'agree',
      at: Date.now(),
    }).catch(() => undefined);
  },
});

/** Put a specimen in the notebook without identifying it: full-size photos stay on the phone until then. */
export async function saveForLater(input: {
  id: string;
  photos: Photo[];
  /** Prepared photos (prepareImage), so they are ready to send. */
  images: string[];
  observations: Observations;
  hypothesis?: PendingInfo['hypothesis'];
}): Promise<HistoryRecord> {
  const { id, photos, images, observations } = input;
  const thumbs = await Promise.all(photos.map(makeThumbnail));
  const now = Date.now();
  const rec: HistoryRecord = {
    v: 2,
    id,
    createdAt: now,
    updatedAt: now,
    thumbnails: thumbs.map((t, i) => saveThumbnail(id, i, t.base64)),
    fieldPhotos: images.map((b, i) => saveFieldPhoto(id, i, b)),
    observations,
    tests: [],
    photosOnlyTop: null,
    result: WAITING_RESULT,
    verdict: null,
    feedbackSent: false,
    pending: newPending(input.hypothesis ?? null),
  };
  await history.put(rec);
  return rec;
}
