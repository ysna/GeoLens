import raw from '../../assets/lookalikes.json';
import { capitalize, formatFormula } from './formula';
import { formatRange, getMineral, MAGNETIC_LABEL } from './minerals';
import { acidKind } from './quiz';
import type { Candidate, Mineral } from './types';

/**
 * Look-alike sets (data/lookalikes.json, synced into assets by `npm run sync-data`): pairs that
 * beginners confuse, the 2–4 properties that tell them apart and the single best home test.
 * Values come from the set file where given, else from the encyclopedia. Pure (unit-tested).
 */

export type LookalikeKey =
  | 'hardness'
  | 'streak'
  | 'density'
  | 'acid'
  | 'magnetic'
  | 'cleavage'
  | 'crystal_system'
  | 'luster'
  | 'fluorescence'
  | 'formula'
  | 'tenacity'
  | 'color'
  | 'optics';

export type LookalikeTest = 'streak' | 'hardness' | 'acid' | 'magnet' | 'heft' | 'uv' | 'visual';

export type LookalikeSet = {
  id: string;
  minerals: string[];
  title: string;
  lesson: string;
  polymorph: boolean;
  properties: { key: LookalikeKey; decisive: boolean; values: Record<string, string> }[];
  best_test: { test: LookalikeTest; text: string };
  tell_apart: string;
};

export const KEY_LABEL: Record<LookalikeKey, string> = {
  hardness: 'Hardness',
  streak: 'Streak',
  density: 'Density',
  acid: 'Acid',
  magnetic: 'Magnet',
  cleavage: 'Cleavage',
  crystal_system: 'Crystal shape',
  luster: 'Luster',
  fluorescence: 'UV glow',
  formula: 'Formula',
  tenacity: 'Tenacity',
  color: 'Color',
  optics: 'Through a loupe',
};

export const TEST_LABEL: Record<LookalikeTest, string> = {
  streak: 'Streak test',
  hardness: 'Scratch test',
  acid: 'Vinegar test',
  magnet: 'Magnet test',
  heft: 'Heft test',
  uv: 'UV light',
  visual: 'Look closely',
};

const KEYS = Object.keys(KEY_LABEL) as LookalikeKey[];
const TESTS = Object.keys(TEST_LABEL) as LookalikeTest[];
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Tolerant parser: drops sets with unknown minerals, unknown keys or a missing test. */
export function loadSets(data: unknown, lookup: (id: string) => Mineral | undefined = getMineral): LookalikeSet[] {
  const sets = data && typeof data === 'object' ? (data as { sets?: unknown }).sets : null;
  if (!Array.isArray(sets)) return [];
  const out: LookalikeSet[] = [];
  for (const s of sets) {
    if (!s || typeof s !== 'object') continue;
    const r = s as Record<string, unknown>;
    const minerals = Array.isArray(r.minerals) ? r.minerals.map(str).filter(Boolean) : [];
    if (minerals.length < 2 || !minerals.every((id) => lookup(id))) continue;
    const bt = (r.best_test ?? {}) as Record<string, unknown>;
    const test = str(bt.test) as LookalikeTest;
    if (!TESTS.includes(test) || !str(r.id) || !str(r.title)) continue;
    const properties = (Array.isArray(r.properties) ? r.properties : [])
      .map((p) => (p && typeof p === 'object' ? (p as Record<string, unknown>) : {}))
      .filter((p) => KEYS.includes(p.key as LookalikeKey))
      .map((p) => {
        const v = (p.values && typeof p.values === 'object' ? p.values : {}) as Record<string, unknown>;
        const values: Record<string, string> = {};
        for (const id of minerals) if (str(v[id])) values[id] = str(v[id]);
        return { key: p.key as LookalikeKey, decisive: p.decisive === true, values };
      });
    if (properties.length < 2) continue;
    out.push({
      id: str(r.id),
      minerals,
      title: str(r.title),
      lesson: str(r.lesson),
      polymorph: r.polymorph === true,
      properties,
      best_test: { test, text: str(bt.text) },
      tell_apart: str(r.tell_apart),
    });
  }
  return out;
}

export const LOOKALIKE_SETS: LookalikeSet[] = loadSets(raw);

export function getSet(id: string | null | undefined, sets: LookalikeSet[] = LOOKALIKE_SETS): LookalikeSet | undefined {
  return id ? sets.find((s) => s.id === id) : undefined;
}

/** Sets this mineral belongs to. */
export function setsFor(mineralId: string | null | undefined, sets: LookalikeSet[] = LOOKALIKE_SETS): LookalikeSet[] {
  return mineralId ? sets.filter((s) => s.minerals.includes(mineralId)) : [];
}

/** The set formed by the top two candidates (both matched to encyclopedia ids), if any. */
export function setForCandidates(candidates: Candidate[], sets: LookalikeSet[] = LOOKALIKE_SETS): LookalikeSet | undefined {
  const [a, b] = candidates;
  if (!a?.id || !b?.id || a.id === b.id) return undefined;
  return sets.find((s) => s.minerals.includes(a.id!) && s.minerals.includes(b.id!));
}

const firstClause = (v: string) => capitalize(v.split(/[;(]/)[0].trim());

/** Short encyclopedia value for a key ("" when the encyclopedia has nothing useful). */
export function derivedValue(m: Mineral, key: LookalikeKey): string {
  switch (key) {
    case 'hardness': {
      const r = formatRange(m.mohs_min, m.mohs_max);
      return r ? `Mohs ${r}` : '';
    }
    case 'streak':
      return capitalize(m.streak);
    case 'density': {
      const r = formatRange(m.density_min, m.density_max);
      return r ? `${r} g/cm³` : '';
    }
    case 'acid': {
      const k = acidKind(m);
      return k === 'fizz' ? 'Fizzes' : k === 'none' ? 'No reaction' : firstClause(m.acid_reaction);
    }
    case 'magnetic':
      return MAGNETIC_LABEL[m.magnetic];
    case 'cleavage':
      return firstClause(m.cleavage);
    case 'crystal_system':
      return firstClause(m.crystal_system);
    case 'luster':
      return capitalize(m.luster);
    case 'fluorescence':
      return firstClause(m.fluorescence) || 'None';
    case 'formula':
      return formatFormula(m.formula);
    default:
      return '';
  }
}

export type SetRow = { key: LookalikeKey; label: string; values: string[]; decisive: boolean };

/** Comparison table: one row per property, one value per mineral (set file first, then encyclopedia). */
export function setRows(set: LookalikeSet, lookup: (id: string) => Mineral | undefined = getMineral): SetRow[] {
  return set.properties.map((p) => ({
    key: p.key,
    label: KEY_LABEL[p.key],
    decisive: p.decisive,
    values: set.minerals.map((id) => {
      const m = lookup(id);
      return p.values[id] || (m ? derivedValue(m, p.key) : '') || '—';
    }),
  }));
}
