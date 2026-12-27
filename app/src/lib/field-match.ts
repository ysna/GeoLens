/**
 * Field match (pure, unit-tested): narrows the bundled minerals on the phone, with no signal, from what
 * the user can see and test. It compares answers with the reference data; it never looks at the photos,
 * so the UI must call the result "minerals that fit", not an identification.
 */
import { colorSet, hardnessOptionRange, observationFit, OBS_KEYS, type Fit, type ObsKey } from './discovery';
import { MINERALS } from './minerals';
import {
  ACID_OPTIONS,
  HARDNESS_OPTIONS,
  MAGNETIC_OPTIONS,
  STREAK_OPTIONS,
  WEIGHT_OPTIONS,
} from './observations';
import { lusterKind } from './quiz';
import { isDestructiveTest, isDustHazard } from './safety';
import type { Mineral, Observations } from './types';

export const LOOK_COLORS = [
  'colorless', 'white', 'gray', 'black', 'red', 'pink', 'orange', 'yellow', 'brown', 'green', 'blue', 'purple',
] as const;
export const LOOK_LUSTERS = ['Metallic', 'Not metallic'] as const;

/** What the user sees. Kept on the phone: the server judges color and luster from the photos itself. */
export type Look = { color: string | null; luster: string | null };
export const EMPTY_LOOK: Look = { color: null, luster: null };

export type FieldKey = ObsKey | 'luster';

const OPTIONS: Record<FieldKey, readonly string[]> = {
  luster: LOOK_LUSTERS,
  streak: STREAK_OPTIONS,
  hardness: HARDNESS_OPTIONS,
  magnetic: MAGNETIC_OPTIONS,
  weight: WEIGHT_OPTIONS,
  acid: ACID_OPTIONS,
};
const FIELD_KEYS: FieldKey[] = ['luster', ...OBS_KEYS];

function fitOf(key: FieldKey, value: string, m: Mineral): Fit {
  if (key !== 'luster') return observationFit(key, value, m);
  const kind = lusterKind(m);
  if (kind === 'mixed') return 'unclear';
  return (kind === 'metallic') === (value === 'Metallic') ? 'yes' : 'no';
}

/** Scratch tests get half a step of slack, so a mineral only just inside it ranks below a clear fit. */
function borderline(key: FieldKey, value: string, m: Mineral): boolean {
  const r = key === 'hardness' ? hardnessOptionRange(value) : null;
  const middle = (m.mohs_min + m.mohs_max) / 2;
  return !!r && Number.isFinite(middle) && (middle < r.lo || middle > r.hi);
}

const answersOf = (obs: Observations, look: Look): [FieldKey, string][] =>
  FIELD_KEYS.flatMap((k): [FieldKey, string][] => {
    const v = k === 'luster' ? look.luster : obs[k];
    return v ? [[k, v]] : [];
  });

export type FieldMatch = { mineral: Mineral; fits: number; against: number };

export type FieldMatches = {
  /** Number of answers used, color included. */
  answers: number;
  /** Minerals no answer rules out, best first. Everything when nothing is answered. */
  matches: FieldMatch[];
  /** Only when `matches` is empty: minerals ruled out by a single answer, in case one test misled. */
  nearly: FieldMatch[];
};

/** Everyday minerals first when the evidence is equal. */
const commonness = (m: Mineral) => (m.us_states_common.includes('*') ? 2 : m.us_states_common.length ? 1 : 0);

/**
 * Color only moves a mineral up or down, never out: the listed colors are not complete and color is
 * a weak clue. Every other answer rules out the minerals it contradicts.
 */
export function fieldMatches(obs: Observations, look: Look, minerals: Mineral[] = MINERALS): FieldMatches {
  const answers = answersOf(obs, look);
  const ranked = minerals
    .map((mineral) => {
      let fits = 0;
      let against = 0;
      let edge = 0;
      for (const [k, v] of answers) {
        const f = fitOf(k, v, mineral);
        if (f === 'yes') {
          fits++;
          if (borderline(k, v, mineral)) edge += 0.5;
        } else if (f === 'no') against++;
      }
      const colorScore = look.color ? (colorSet(mineral).has(look.color) ? 1 : -1) : 0;
      return { mineral, fits: fits + Math.max(0, colorScore), against, score: fits + colorScore - edge };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        commonness(b.mineral) - commonness(a.mineral) ||
        a.mineral.name.localeCompare(b.mineral.name, 'en'),
    );
  const strip = (r: (typeof ranked)[number]): FieldMatch => ({ mineral: r.mineral, fits: r.fits, against: r.against });
  const matches = ranked.filter((r) => r.against === 0).map(strip);
  return {
    answers: answers.length + (look.color ? 1 : 0),
    matches,
    nearly: matches.length ? [] : ranked.filter((r) => r.against === 1).map(strip),
  };
}

/** Asbestos and radioactive minerals among the leading three, as on the result screen. */
export function fieldHazards(m: FieldMatches): Mineral[] {
  return (m.matches.length ? m.matches : m.nearly).slice(0, 3).map((x) => x.mineral).filter(isDustHazard);
}

/**
 * The unanswered test expected to leave the fewest minerals, or null when none would help. Scratch,
 * streak and acid tests are never suggested while a dust hazard is among the leading three.
 */
export function bestFieldTest(
  obs: Observations,
  look: Look,
  minerals: Mineral[] = MINERALS,
  /** Dust hazards suspected from elsewhere, such as the photo hint. */
  suspected: Mineral[] = [],
): FieldKey | null {
  const current = fieldMatches(obs, look, minerals);
  const left = current.matches.map((m) => m.mineral);
  if (left.length < 2) return null;
  const noDust = suspected.some(isDustHazard) || fieldHazards(current).length > 0;
  const answered = new Set(answersOf(obs, look).map(([k]) => k));
  let best: { key: FieldKey; expected: number } | null = null;
  for (const key of FIELD_KEYS) {
    if (answered.has(key) || (noDust && isDestructiveTest(key))) continue;
    let weight = 0;
    let sum = 0;
    for (const o of OPTIONS[key]) {
      const fits = left.map((m) => fitOf(key, o, m));
      const likely = fits.filter((f) => f === 'yes').length;
      weight += likely;
      sum += likely * fits.filter((f) => f !== 'no').length;
    }
    if (!weight) continue;
    const expected = sum / weight;
    if (expected < left.length * 0.95 && (!best || expected < best.expected)) best = { key, expected };
  }
  return best?.key ?? null;
}
