import raw from '../../assets/relationships.json';
import { getMineral } from './minerals';
import type { Mineral } from './types';

/**
 * Mineral relationships (data/relationships.json, synced into assets by `npm run sync-data`):
 * polymorphs, varieties, weathering and alteration products, and minerals found together.
 * Validated by data/validate-relationships.mjs. Pure (unit-tested).
 */

export type RelationType = 'polymorph' | 'variety' | 'weathering' | 'alteration' | 'associated';
export const RELATION_TYPES: RelationType[] = ['polymorph', 'variety', 'weathering', 'alteration', 'associated'];
export type Relation = { type: RelationType; from: string; to: string; text: string };
export type Relationships = { relations: Relation[]; varieties: Record<string, string[]> };

/** One row on a mineral page: "<label> <other mineral>" plus the one-line explanation. */
export type RelatedRow = { type: RelationType; label: string; other: Mineral; text: string };

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Tolerant loader: drops unknown types, unknown or identical ids, and duplicates. */
export function loadRelationships(data: unknown, lookup: (id: string) => Mineral | undefined = getMineral): Relationships {
  const d = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  const relations: Relation[] = [];
  const seen = new Set<string>();
  for (const x of Array.isArray(d.relations) ? d.relations : []) {
    const r = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
    const type = r.type as RelationType;
    const from = str(r.from);
    const to = str(r.to);
    const text = str(r.text);
    if (!RELATION_TYPES.includes(type) || !text || from === to || !lookup(from) || !lookup(to)) continue;
    const key = `${type}:${from}:${to}`;
    if (seen.has(key)) continue;
    seen.add(key);
    relations.push({ type, from, to, text });
  }
  const varieties: Record<string, string[]> = {};
  const v = d.varieties && typeof d.varieties === 'object' ? (d.varieties as Record<string, unknown>) : {};
  for (const [id, names] of Object.entries(v)) {
    if (!lookup(id) || !Array.isArray(names)) continue;
    const list = names.map(str).filter(Boolean);
    if (list.length) varieties[id] = list;
  }
  return { relations, varieties };
}

export const RELATIONSHIPS = loadRelationships(raw);

/** How a relation reads from one side. Directed types read differently from each end. */
export function relationLabel(type: RelationType, fromSide: boolean): string {
  switch (type) {
    case 'polymorph':
      return 'Same formula, new structure';
    case 'variety':
      return fromSide ? 'Variety' : 'Variety of';
    case 'weathering':
      return fromSide ? 'Weathers to' : 'Weathered from';
    case 'alteration':
      return fromSide ? 'Alters to' : 'Forms from';
    case 'associated':
      return 'Found with';
  }
}

const ORDER: Record<RelationType, number> = { polymorph: 0, variety: 1, weathering: 2, alteration: 3, associated: 4 };

/** Every relation that involves `id`, seen from that mineral, in a stable reading order. */
export function relatedTo(
  id: string,
  r: Relationships = RELATIONSHIPS,
  lookup: (id: string) => Mineral | undefined = getMineral
): RelatedRow[] {
  const rows: RelatedRow[] = [];
  for (const rel of r.relations) {
    const fromSide = rel.from === id;
    if (!fromSide && rel.to !== id) continue;
    const other = lookup(fromSide ? rel.to : rel.from);
    if (!other) continue;
    rows.push({ type: rel.type, label: relationLabel(rel.type, fromSide), other, text: rel.text });
  }
  return rows.sort((a, b) => ORDER[a.type] - ORDER[b.type]);
}

/** Named varieties of a mineral that are not separate entries (e.g. amethyst for quartz). */
export function varietiesOf(id: string, r: Relationships = RELATIONSHIPS): string[] {
  return r.varieties[id] ?? [];
}
