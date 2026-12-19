import { Directory, File, Paths } from 'expo-file-system';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { kv } from './history-kv';
import { createStudyStore, type StudyData, type Trial } from './study-core';

export * from './study-core';

function dir(): Directory {
  const d = new Directory(Paths.document, 'study');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

/** Save a study thumbnail (base64 JPEG) on the device and return its URI. Web: data URI. */
export function saveStudyThumbnail(id: string, index: number, base64: string): string {
  if (Platform.OS === 'web') return `data:image/jpeg;base64,${base64}`;
  const file = new File(dir(), `${id}_${index}.jpg`);
  if (file.exists) file.delete();
  file.create();
  file.writeSync(base64, { encoding: 'base64' });
  return file.uri;
}

async function deleteThumbs(t: Trial) {
  if (Platform.OS === 'web') return;
  for (const uri of t.thumbnails) {
    try {
      const f = new File(uri);
      if (f.exists) f.delete();
    } catch {
      // ignore
    }
  }
}

export const study = createStudyStore(kv, deleteThumbs);

/** Live study data (null while loading). `error` is set if the stored data can't be read. */
export function useStudy(): { data: StudyData | null; error: string | null } {
  const [data, setData] = useState<StudyData | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    study
      .load()
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e instanceof Error ? e.message : String(e)));
    const unsub = study.subscribe((d) => alive && setData(d));
    return () => {
      alive = false;
      unsub();
    };
  }, []);
  return { data, error };
}
