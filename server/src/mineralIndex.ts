import raw from "./mineral-index.json";
import type { MineralIndexEntry } from "./types";

/** Generated at build time by scripts/build-mineral-index.mjs from data/minerals.json. [] if missing. */
export const MINERAL_INDEX: MineralIndexEntry[] = Array.isArray(raw) ? (raw as MineralIndexEntry[]) : [];

const norm = (s: string) => s.toLowerCase().replace(/[\s\-_()·'.]/g, "");

export function buildLookup(index: MineralIndexEntry[]) {
  const byId = new Map<string, MineralIndexEntry>();
  const byName = new Map<string, MineralIndexEntry>();
  for (const e of index) {
    byId.set(e.id, e);
    // aliases first so a canonical name always wins over another entry's alias
    for (const n of e.aliases ?? []) if (n && !byName.has(norm(n))) byName.set(norm(n), e);
  }
  for (const e of index) {
    if (e.name) byName.set(norm(e.name), e);
    byName.set(norm(e.id), e);
  }
  return {
    size: index.length,
    get(id: string) {
      return byId.get(id);
    },
    /** id as-is if listed; otherwise look it up by name / alias / id-as-name; otherwise null. */
    resolve(id: string | null, name: string): MineralIndexEntry | null {
      if (id && byId.has(id)) return byId.get(id)!;
      for (const n of [name, id]) {
        const hit = n ? byName.get(norm(n)) : undefined;
        if (hit) return hit;
      }
      return null;
    },
  };
}
export type Lookup = ReturnType<typeof buildLookup>;
