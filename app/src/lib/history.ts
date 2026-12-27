import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { createHistoryStore, type HistoryRecord } from './history-core';
import { kv } from './history-kv';
import { stripDataPrefix } from './images';

export type { HistoryRecord, HistorySummary, VerdictRecord } from './history-core';
export { newId, newPending, snapshot, snapshotTop3, WAITING_RESULT } from './history-core';

function thumbDir(): Directory {
  const dir = new Directory(Paths.document, 'history');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

/** Save a thumbnail (base64 JPEG) in the app's document folder and return its URI. Web: data URI. */
export function saveThumbnail(id: string, index: number, base64: string): string {
  if (Platform.OS === 'web') return `data:image/jpeg;base64,${base64}`;
  const file = new File(thumbDir(), `${id}_${index}.jpg`);
  if (file.exists) file.delete();
  file.create();
  file.writeSync(base64, { encoding: 'base64' });
  return file.uri;
}

/** Save a full-size photo that waits for a connection. Returns the name to keep in `fieldPhotos`. */
export function saveFieldPhoto(id: string, index: number, base64: string): string {
  const uri = saveThumbnail(`${id}_full`, index, base64);
  return Platform.OS === 'web' ? uri : `${id}_full_${index}.jpg`;
}

const fieldPhotoFile = (name: string) => new File(thumbDir(), name);

/** Where the saved full-size photos are now, for reading them on the phone. */
export function fieldPhotoUris(rec: HistoryRecord): string[] {
  return (rec.fieldPhotos ?? []).map((n) => (Platform.OS === 'web' ? n : fieldPhotoFile(n).uri));
}

/** Base64 of the saved full-size photos, as POST /identify expects them. */
export async function readFieldPhotos(rec: HistoryRecord): Promise<string[]> {
  const names = rec.fieldPhotos ?? [];
  if (!names.length) throw new Error('No saved photos');
  return Promise.all(names.map((n) => (Platform.OS === 'web' ? stripDataPrefix(n) : fieldPhotoFile(n).base64())));
}

async function deletePhotos(rec: HistoryRecord) {
  if (Platform.OS === 'web') return;
  for (const file of [...rec.thumbnails, ...(rec.fieldPhotos ?? []).map(fieldPhotoFile)]) {
    try {
      const f = new File(file);
      if (f.exists) f.delete();
    } catch {
      // ignore
    }
  }
}

export const history = createHistoryStore(kv, deletePhotos);
