import raw from '../../assets/missions.json';
import type { KV } from './history-core';

/**
 * Field Missions (data/missions.json, validated by data/validate-missions.mjs): short tasks in three
 * groups — observation only, hands-on lab (known, safe specimens only) and guided exploration.
 * Never collecting. Done state lives in the on-device KV store. Pure (unit-tested).
 */

export type MissionKind = 'observe' | 'lab' | 'guided';

export const KIND_ORDER: MissionKind[] = ['observe', 'lab', 'guided'];

export const KIND_INFO: Record<MissionKind, { title: string; sub: string; icon: string }> = {
  observe: { title: 'Observation only', sub: 'Photos, color, crystal shape, luster.', icon: 'eye-outline' },
  lab: { title: 'Hands-on lab', sub: 'Known, safe specimens only.', icon: 'flask-outline' },
  guided: { title: 'Guided exploration', sub: 'With a teacher or parent.', icon: 'people-outline' },
};

/** Shown on every lab mission instead of the photo-only line. */
export const LAB_RULE = "Use only known, safe specimens you own or a teaching kit. Don't test unknown or protected specimens.";

export type Mission = {
  id: string;
  kind: MissionKind;
  title: string;
  icon: string;
  goal: string;
  steps: string[];
  record: string[];
  safety: string;
  link?: { label: string; href: string };
};

/** Shown on observation and guided missions. */
export const PHOTO_ONLY = 'Photograph, don’t collect — leave it where you found it.';

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const strs = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
/** In-app screens a mission may open. */
const LINK = /^\/(minerals-near|lookalikes|uses|history|quiz|mineral\/[a-z0-9][a-z0-9_-]*)?$/;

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
    const kind = KIND_ORDER.includes(m.kind as MissionKind) ? (m.kind as MissionKind) : 'observe';
    out.push({
      id,
      kind,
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

/** Missions grouped by kind, in KIND_ORDER; empty groups are left out. */
export function groupMissions(list: Mission[] = MISSIONS): { kind: MissionKind; missions: Mission[] }[] {
  return KIND_ORDER.map((kind) => ({ kind, missions: list.filter((m) => m.kind === kind) })).filter((g) => g.missions.length);
}

/** The line shown above a mission's safety note: lab rule for lab missions, photo-only otherwise. */
export function missionRule(m: Pick<Mission, 'kind'>): string {
  return m.kind === 'lab' ? LAB_RULE : PHOTO_ONLY;
}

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
