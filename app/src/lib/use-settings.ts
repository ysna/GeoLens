import { useEffect, useState } from 'react';

import { kv } from './history-kv';
import { createSettingsStore, type Settings } from './settings';

export const settings = createSettingsStore(kv);

export function useSettings(): [Settings | null, (patch: Partial<Settings>) => void] {
  const [value, setValue] = useState<Settings | null>(() => settings.peek());
  useEffect(() => {
    let alive = true;
    if (!settings.peek()) settings.get().then((s) => alive && setValue(s));
    const unsub = settings.subscribe(setValue);
    return () => {
      alive = false;
      unsub();
    };
  }, []);
  return [value, (patch) => void settings.set(patch)];
}
