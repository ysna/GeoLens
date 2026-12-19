import raw from '../../assets/missions.json';
import type { KV } from './history-core';

/**
 * Field Missions (data/missions.json, validated by data/validate-missions.mjs): short outdoor tasks
 * built on observation and photos only — never collecting. Done state lives in the on-device KV store.
 * Pure (unit-tested).
 */

export type Mission = {
  id: string;
  title: string;
  icon: string;
  goal: string;
  steps: string[];
  record: string[];
  safety: string;
  link?: { label: string; href: string };
};

/** Shown on every mission. */
export const PHOTO_ONLY = 'Photograph, don’t collect — leave it where you found it.';

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const strs = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
/** In-app screens a mission may open. */
const LINK = /^\/(near|lookalikes|uses|history|quiz|mineral\/[a-z0-9][a-z0-9_-]*)?$/;

export function loadMissions(data: unknown): Mission[] {
  const d = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  const out: Mission[] = [];
  for (const x of Array.isArray(d.missions) ? d.missions : []) {
    const m = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
    const id = str(m.id);
    const title = str(m.title);
    const steps = strs(m.steps);
    if (!id || !title || steps.length === 0 || out.some((o) => o.id === id)) continue;
    const l = m.link && typeof m.link === 'object' ? (m.link as Record<string, unknown>) : null;
    const href = str(l?.href);
    out.push({
      id,
      title,
      icon: str(m.icon) || 'compass-outline',
      goal: str(m.goal),
      steps,
      record: strs(m.record),
      safety: str(m.safety),
      ...(l && str(l.label) && LINK.test(href) ? { link: { label: str(l.label), href } } : {}),
    });
  }
  return out;
}

export const MISSIONS: Mission[] = loadMissions(raw);

export function getMission(id: string | null | undefined, list: Mission[] = MISSIONS): Mission | undefined {
  return list.find((m) => m.id === id);
}

const KEY = 'missions:v1';

export function parseDone(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    const list: unknown[] = Array.isArray(v?.done) ? v.done : [];
    return [...new Set(list.filter((x): x is string => typeof x === 'string'))];
  } catch {
    return [];
  }
}

/** Which missions are marked done, in the same KV store as the notebook and settings. */
export function createMissionStore(store: KV) {
  let cache: string[] | null = null;
  const listeners = new Set<(done: string[]) => void>();
  return {
    peek: () => cache,
    async get(): Promise<string[]> {
      if (!cache) cache = parseDone(await store.getItem(KEY));
      return cache;
    },
    async setDone(id: string, done: boolean): Promise<string[]> {
      const cur = await this.get();
      const next = done ? [...new Set([...cur, id])] : cur.filter((x) => x !== id);
      cache = next;
      await store.setItem(KEY, JSON.stringify({ done: next }));
      listeners.forEach((l) => l(next));
      return next;
    },
    subscribe(l: (done: string[]) => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}
