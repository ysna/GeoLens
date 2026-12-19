import { formatRange, getMineral, MAGNETIC_LABEL } from './minerals';
import type { Candidate, Mineral } from './types';

/**
 * "Similar mineral comparison": the top candidates side by side, property by property, using the
 * offline encyclopedia where the candidate id matches (and the candidate's own fields otherwise).
 * Rows where the candidates differ are flagged, and the row the next best test checks is marked.
 * Pure functions (unit-tested).
 */

export type CompareKey =
  | 'formula'
  | 'mohs'
  | 'streak'
  | 'luster'
  | 'cleavage'
  | 'density'
  | 'crystal_system'
  | 'magnetism'
  | 'acid'
  | 'fluorescence';

export const COMPARE_ROWS: { key: CompareKey; label: string }[] = [
  { key: 'formula', label: 'Formula' },
  { key: 'mohs', label: 'Mohs hardness' },
  { key: 'streak', label: 'Streak' },
  { key: 'luster', label: 'Luster' },
  { key: 'cleavage', label: 'Cleavage' },
  { key: 'density', label: 'Density (g/cm³)' },
  { key: 'crystal_system', label: 'Crystal system' },
  { key: 'magnetism', label: 'Magnetism' },
  { key: 'acid', label: 'Acid reaction' },
  { key: 'fluorescence', label: 'Fluorescence' },
];

export type CompareColumn = { name: string; id: string | null; fromEncyclopedia: boolean };
export type CompareRow = {
  key: CompareKey;
  label: string;
  values: string[];
  /** At least two candidates have a value here and the values are not all the same. */
  differs: boolean;
  /** The suggested next best test checks this property. */
  tested: boolean;
};
export type Comparison = { columns: CompareColumn[]; rows: CompareRow[] };

function valuesFromMineral(m: Mineral): Record<CompareKey, string> {
  return {
    formula: m.formula,
    mohs: formatRange(m.mohs_min, m.mohs_max),
    streak: m.streak,
    luster: m.luster,
    cleavage: m.cleavage,
    density: formatRange(m.density_min, m.density_max),
    crystal_system: m.crystal_system,
    magnetism: MAGNETIC_LABEL[m.magnetic],
    acid: m.acid_reaction,
    fluorescence: m.fluorescence,
  };
}

function valuesFromCandidate(c: Candidate): Record<CompareKey, string> {
  return {
    formula: c.formula,
    mohs: c.mohs,
    streak: c.streak,
    luster: c.luster,
    cleavage: c.cleavage,
    density: c.density,
    crystal_system: c.crystal_system,
    magnetism: '',
    acid: '',
    fluorescence: '',
  };
}

const normValue = (v: string) => v.toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Which comparison row a next-test key checks. The server's test keys are short slugs
 * ("streak", "hardness", "magnet", "acid", "weight"…); unknown keys return null.
 */
export function rowForTest(test: string | null | undefined): CompareKey | null {
  const t = (test ?? '').toLowerCase();
  if (!t) return null;
  if (t.includes('streak')) return 'streak';
  if (/hard|scratch|mohs/.test(t)) return 'mohs';
  if (/magnet/.test(t)) return 'magnetism';
  if (/acid|vinegar|fizz|hcl/.test(t)) return 'acid';
  if (/weight|heft|density|heavy|gravity|sg\b/.test(t)) return 'density';
  if (/cleav|fracture|break|split/.test(t)) return 'cleavage';
  if (/luster|lustre|shine/.test(t)) return 'luster';
  if (/fluor|uv\b|ultraviolet|blacklight/.test(t)) return 'fluorescence';
  if (/crystal|habit|shape|form\b/.test(t)) return 'crystal_system';
  return null;
}

export function buildComparison(
  candidates: Candidate[],
  nextTest: string | null | undefined,
  lookup: (id: string | null) => Mineral | undefined = getMineral
): Comparison {
  const cols = candidates.slice(0, 3);
  const data = cols.map((c) => {
    const own = valuesFromCandidate(c);
    const m = lookup(c.id);
    if (!m) return { col: { name: c.name, id: c.id, fromEncyclopedia: false }, v: own };
    const enc = valuesFromMineral(m);
    // Encyclopedia first; fall back to what the server said for any blank encyclopedia field.
    const merged = { ...enc };
    for (const k of Object.keys(merged) as CompareKey[]) if (!merged[k]) merged[k] = own[k];
    return { col: { name: c.name, id: c.id, fromEncyclopedia: true }, v: merged };
  });
  const tested = rowForTest(nextTest);
  const rows: CompareRow[] = [];
  for (const { key, label } of COMPARE_ROWS) {
    const values = data.map((d) => d.v[key] ?? '');
    if (values.every((v) => !v)) continue;
    const present = values.filter(Boolean).map(normValue);
    const differs = present.length >= 2 && new Set(present).size > 1;
    rows.push({ key, label, values, differs, tested: tested === key });
  }
  return { columns: data.map((d) => d.col), rows };
}
