import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { createHistoryStore, type HistoryRecord } from './history-core';
import { kv } from './history-kv';

export type { HistoryRecord, HistorySummary } from './history-core';
export { newId } from './history-core';


function thumbDir(): Directory {
  const dir = new Directory(Paths.document, 'history');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

/** 썸네일(base64 JPEG)을 앱 문서 폴더에 저장하고 URI를 돌려준다. 웹은 data URI. */
export function saveThumbnail(id: string, index: number, base64: string): string {
  if (Platform.OS === 'web') return `data:image/jpeg;base64,${base64}`;
  const file = new File(thumbDir(), `${id}_${index}.jpg`);
  if (file.exists) file.delete();
  file.create();
  file.writeSync(base64, { encoding: 'base64' });
  return file.uri;
}

async function deleteThumbnails(rec: HistoryRecord) {
  if (Platform.OS === 'web') return;
  for (const uri of rec.thumbnails) {
    try {
      const f = new File(uri);
      if (f.exists) f.delete();
    } catch {
      // 무시
    }
  }
}

export const history = createHistoryStore(kv, deleteThumbnails);
