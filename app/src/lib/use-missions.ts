import { useEffect, useState } from 'react';

import { kv } from './history-kv';
import { createMissionStore } from './missions';

export const missionStore = createMissionStore(kv);

/** Ids of missions marked done, and a setter. */
export function useMissionsDone(): [string[], (id: string, done: boolean) => void] {
  const [done, setDone] = useState<string[]>(() => missionStore.peek() ?? []);
  useEffect(() => {
    let alive = true;
    missionStore.get().then((d) => alive && setDone(d));
    const unsub = missionStore.subscribe(setDone);
    return () => {
      alive = false;
      unsub();
    };
  }, []);
  return [done, (id, d) => void missionStore.setDone(id, d)];
}
