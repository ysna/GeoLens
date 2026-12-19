/**
 * Handling safety (pure, unit-tested): hazard labels, the "no dust" rule for asbestos and radioactive
 * minerals, and the Safety guide text.
 *
 * Rule: when any top-3 candidate is an asbestos or radioactive mineral, never suggest a test that
 * scratches, streaks or powders the specimen (streak, hardness, acid). Magnet, UV, heft and looking
 * stay allowed.
 */
import { getMineral } from './minerals';
import type { Candidate, Hazard, Mineral, NextTest } from './types';

export const HAZARD_LABEL: Record<Exclude<Hazard, 'none'>, string> = {
  asbestos: 'Asbestos',
  radioactive: 'Radioactive',
  toxic: 'Toxic',
};

/** One short line per hazard, for the red warning card. */
export const HAZARD_LINE: Record<Exclude<Hazard, 'none'>, string> = {
  asbestos: 'Can release asbestos fibers. Keep it sealed and wash your hands.',
  radioactive: 'Radioactive. Limit handling and store it away from living areas.',
  toxic: 'Contains toxic elements. Wash your hands; never lick it.',
};

/** Replaces hands-on test suggestions for hazardous minerals. */
export const NO_DESTRUCTIVE_TESTS = 'Do not scratch, streak or powder this mineral.';

export const isHazard = (m: Pick<Mineral, 'hazard'> | null | undefined): boolean => !!m && m.hazard !== 'none';

/** Asbestos and radioactive minerals: their dust is the danger. */
export const isDustHazard = (m: Pick<Mineral, 'hazard'> | null | undefined): boolean =>
  !!m && (m.hazard === 'asbestos' || m.hazard === 'radioactive');

/** Does this test (server slug or free text) scratch, streak or powder the specimen? */
export function isDestructiveTest(test: string | null | undefined): boolean {
  const t = (test ?? '').toLowerCase();
  return /streak|hard|scratch|mohs|acid|vinegar|fizz|hcl|powder|crush|break/.test(t);
}

/** Encyclopedia entries of the top-3 candidates that are asbestos or radioactive. */
export function dustHazards(
  candidates: Candidate[],
  lookup: (id: string | null) => Mineral | undefined = getMineral,
): Mineral[] {
  const out: Mineral[] = [];
  for (const c of candidates.slice(0, 3)) {
    const m = lookup(c.id);
    if (m && isDustHazard(m) && !out.includes(m)) out.push(m);
  }
  return out;
}

/** The next test to show: null when it is destructive and a dust-hazard candidate is present. */
export function safeNextTest(
  next: NextTest | null,
  candidates: Candidate[],
  lookup: (id: string | null) => Mineral | undefined = getMineral,
): NextTest | null {
  if (!next) return null;
  if (isDestructiveTest(next.test) && dustHazards(candidates, lookup).length > 0) return null;
  return next;
}

/** Safety guide content. Bullets stay short. */
export type GuideSection = {
  id: string;
  title: string;
  icon: 'hand-left-outline' | 'warning-outline' | 'nuclear-outline' | 'skull-outline' | 'glasses-outline' | 'water-outline';
  bullets: string[];
};

export const SAFETY_GUIDE: GuideSection[] = [
  {
    id: 'taste',
    title: 'Never taste or lick',
    icon: 'hand-left-outline',
    bullets: ['Never taste or lick an unknown mineral.', 'Wash your hands after handling specimens.'],
  },
  {
    id: 'asbestos',
    title: 'Asbestos minerals',
    icon: 'warning-outline',
    bullets: [
      'Chrysotile, crocidolite (riebeckite), amosite (grunerite), tremolite and actinolite asbestos.',
      "Don't scratch, break, powder or streak-test them.",
      'Keep them in a sealed container.',
      'Wash your hands after touching.',
    ],
  },
  {
    id: 'radioactive',
    title: 'Radioactive minerals',
    icon: 'nuclear-outline',
    bullets: [
      'Uraninite, autunite, torbernite, monazite, allanite and others.',
      'Handle them as little as possible.',
      'Never make powder or dust.',
      'Store them away from living areas.',
    ],
  },
  {
    id: 'toxic',
    title: 'Toxic minerals',
    icon: 'skull-outline',
    bullets: [
      'Arsenic, lead and mercury minerals, and chalcanthite.',
      'Wash your hands after handling.',
      "Don't make powder.",
      'No acid tests on sulfides indoors: they release toxic H₂S gas.',
    ],
  },
  {
    id: 'testing',
    title: 'Testing safely',
    icon: 'glasses-outline',
    bullets: [
      'Wear eye protection for scratch and acid tests.',
      'Beginners: use vinegar, not strong acid.',
      'Kids test with an adult.',
    ],
  },
  {
    id: 'dust',
    title: 'Dust',
    icon: 'water-outline',
    bullets: ['Cut stones wet.', 'Never sand or grind dry.'],
  },
];
