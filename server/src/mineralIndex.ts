import raw from "./mineral-index.json";
import type { MineralIndexEntry } from "./types";

/** 빌드 시 scripts/build-mineral-index.mjs 가 data/minerals.json 에서 생성. 없으면 [] */
export const MINERAL_INDEX: MineralIndexEntry[] = Array.isArray(raw) ? (raw as MineralIndexEntry[]) : [];

const norm = (s: string) => s.toLowerCase().replace(/[\s\-_()·]/g, "");

export function buildLookup(index: MineralIndexEntry[]) {
  const byId = new Map<string, MineralIndexEntry>();
  const byName = new Map<string, MineralIndexEntry>();
  for (const e of index) {
    byId.set(e.id, e);
    for (const n of [e.ko, e.en, ...(e.aka ?? [])]) if (n) byName.set(norm(n), e);
  }
  return {
    size: index.length,
    get(id: string) {
      return byId.get(id);
    },
    /** id 가 목록에 있으면 그대로, 없으면 이름으로 찾아 교정, 그래도 없으면 null */
    resolve(id: string | null, nameKo: string, nameEn: string): MineralIndexEntry | null {
      if (id && byId.has(id)) return byId.get(id)!;
      for (const n of [nameKo, nameEn]) {
        const hit = n ? byName.get(norm(n)) : undefined;
        if (hit) return hit;
      }
      return null;
    },
  };
}
export type Lookup = ReturnType<typeof buildLookup>;
