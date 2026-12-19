import sampleCredits from '../../assets/sample/credits.json';

import { normalizeIdentifyResult } from './normalize';
import type { IdentifyResult, Observations, TestAnswer } from './types';

/**
 * "Try a sample specimen": a fully OFFLINE, scripted investigation that runs through the real
 * result → next test → verdict → report screens. Nothing here ever calls the server, and sample
 * records are kept out of opt-in feedback and the CSV export (see feedback.ts, notebook-csv.ts).
 *
 * Everything the demo shows lives in this file: the photos, the label and the canned /identify
 * responses (same JSON shape as docs/CONTRACT.md). The two photos are real calcite specimens from
 * Wikimedia Commons; their credits are in SAMPLE_PHOTO_CREDITS and docs/PHOTO_CREDITS.md.
 */

/** The answer printed on the sample's (imaginary) museum label. Revealed after the first test. */
export const SAMPLE_LABEL = { id: 'calcite', name: 'Calcite' } as const;

/** Two real photos of clear calcite (Wikimedia Commons), shown as the sample's two angles. */
export const SAMPLE_PHOTO_MODULES: number[] = [
  require('../../assets/sample/calcite-1.jpg'),
  require('../../assets/sample/calcite-2.jpg'),
];
/** Pixel size of each sample photo (same order), so the normal resize keeps the aspect ratio. */
export const SAMPLE_PHOTO_SIZES = [
  { width: 800, height: 532 },
  { width: 800, height: 532 },
];
export const SAMPLE_PHOTOS_ARE_ILLUSTRATIONS = false;

/** Credit for each sample photo, same order as SAMPLE_PHOTO_MODULES. */
export const SAMPLE_PHOTO_CREDITS: { file: string; author: string; license: string; sourceUrl: string }[] = sampleCredits;

/** "Photo: Jane Doe, CC BY-SA 3.0, Wikimedia Commons" */
export const sampleCreditLine = (c: { author: string; license: string }) => `Photo: ${c.author}, ${c.license}, Wikimedia Commons`;

/** Fake "thinking" time so the loading state is visible but short. */
export const SAMPLE_DELAY_MS = 700;

// Candidate details (values from data/minerals.json).
const QUARTZ = {
  id: 'quartz',
  name: 'Quartz',
  formula: 'SiO2',
  mohs: '7',
  streak: 'white',
  luster: 'vitreous',
  crystal_system: 'trigonal',
  density: '2.65',
  cleavage: 'none (conchoidal fracture)',
  formation_environment: 'Grows in granites and hydrothermal veins; survives weathering to form most sand.',
  look_alikes: ['Calcite', 'Halite', 'Glass'],
};
const CALCITE = {
  id: 'calcite',
  name: 'Calcite',
  formula: 'CaCO3',
  mohs: '3',
  streak: 'white',
  luster: 'vitreous',
  crystal_system: 'trigonal',
  density: '2.71',
  cleavage: 'perfect in three directions (rhombohedral)',
  formation_environment: 'The main mineral of limestone and marble; also grows in caves and veins.',
  look_alikes: ['Quartz', 'Dolomite', 'Halite'],
};
const HALITE = {
  id: 'halite',
  name: 'Halite',
  formula: 'NaCl',
  mohs: '2–2.5',
  streak: 'white',
  luster: 'vitreous',
  crystal_system: 'cubic',
  density: '2.17',
  cleavage: 'perfect in three directions at 90° (cubic)',
  formation_environment: 'Forms when seawater or salt lakes evaporate.',
  look_alikes: ['Calcite', 'Quartz'],
};

const ACID_TEST = {
  test: 'acid',
  question: 'Does a drop of vinegar make it fizz?',
  how: 'Put one drop of white vinegar on a fresh surface and watch closely for small bubbles.',
  options: ['It fizzes', 'No fizz'],
};
const HARDNESS_TEST = {
  test: 'hardness',
  question: 'Does a steel nail scratch it?',
  how: 'Press a steel nail firmly across a flat face, then rub the line to see if it is a real groove.',
  options: ['Scratched by a steel nail', 'Not scratched'],
};

const base = {
  is_mineral: true,
  photo_agreement: 'consistent',
  agreement_note: 'Both photos show the same clear, glassy crystal.',
  safety: '',
  retake_tips: [],
};

/** Canned /identify responses, keyed by the step of the script. */
export const SAMPLE_RESPONSES = {
  photoOnly: {
    ...base,
    summary: 'A clear, glassy crystal. From photos alone it looks most like quartz, but several minerals look like this.',
    confidence: 'medium',
    observed: ['colorless to white', 'glassy luster', 'flat faces', 'translucent'],
    candidates: [
      { ...QUARTZ, probability: 60, why: 'Clear, glassy and common — the usual first guess for a crystal like this.' },
      { ...CALCITE, probability: 30, why: 'Also clear and glassy; its slanted, box-like faces fit calcite’s rhombohedral cleavage.' },
      { ...HALITE, probability: 10, why: 'Rock salt can look clear and blocky too.' },
    ],
    next_test: ACID_TEST,
  },
  /** Vinegar fizzes → calcite. */
  fizz: {
    ...base,
    summary: 'Fizzing in vinegar is the classic sign of a carbonate. Quartz and halite never fizz.',
    confidence: 'high',
    observed: ['fizzes in vinegar', 'rhombohedral faces', 'glassy luster'],
    candidates: [
      { ...CALCITE, probability: 92, why: 'Fizzes in vinegar and has rhombohedral faces — both fit calcite.' },
      { ...QUARTZ, probability: 4, why: 'Quartz never reacts with vinegar.' },
      { ...HALITE, probability: 4, why: 'Halite dissolves in water but does not fizz.' },
    ],
    next_test: null,
  },
  /** No fizz → quartz stays on top; ask for hardness next. */
  noFizz: {
    ...base,
    summary: 'No fizz makes calcite less likely (a small or dusty spot can still hide a weak reaction).',
    confidence: 'medium',
    observed: ['no reaction to vinegar', 'glassy luster'],
    candidates: [
      { ...QUARTZ, probability: 70, why: 'No reaction to vinegar fits quartz.' },
      { ...HALITE, probability: 18, why: 'Halite does not fizz either.' },
      { ...CALCITE, probability: 12, why: 'Calcite usually fizzes, so it drops — but check a fresh surface.' },
    ],
    next_test: HARDNESS_TEST,
  },
  /** No fizz + not scratched → quartz. */
  hard: {
    ...base,
    summary: 'Harder than steel and no fizz: that points clearly to quartz.',
    confidence: 'high',
    observed: ['not scratched by steel', 'no reaction to vinegar'],
    candidates: [
      { ...QUARTZ, probability: 90, why: 'Hardness 7 resists a steel nail; no fizz.' },
      { ...CALCITE, probability: 5, why: 'Calcite (hardness 3) is easily scratched by steel.' },
      { ...HALITE, probability: 5, why: 'Halite (hardness 2–2.5) is very soft.' },
    ],
    next_test: null,
  },
  /** No fizz + scratched → soft; halite or calcite. */
  soft: {
    ...base,
    summary: 'Soft and no fizz. Halite fits; calcite is still possible if the vinegar test missed.',
    confidence: 'medium',
    observed: ['scratched by steel', 'no reaction to vinegar'],
    candidates: [
      { ...HALITE, probability: 55, why: 'Soft and does not fizz.' },
      { ...CALCITE, probability: 35, why: 'Soft like calcite — try vinegar again on a fresh, scratched spot.' },
      { ...QUARTZ, probability: 10, why: 'Quartz is too hard to be scratched by steel.' },
    ],
    next_test: null,
  },
} as const;

export type SampleStep = keyof typeof SAMPLE_RESPONSES;

const fizzed = (a: string) => /fizz/i.test(a) && !/no fizz/i.test(a);

/** Which canned response answers this list of test answers. Pure. */
export function sampleStep(tests: TestAnswer[]): SampleStep {
  const acid = tests.find((t) => t.test === 'acid');
  if (!acid) return 'photoOnly';
  if (fizzed(acid.answer)) return 'fizz';
  const hard = tests.find((t) => t.test === 'hardness');
  if (!hard) return 'noFizz';
  return /not scratched/i.test(hard.answer) ? 'hard' : 'soft';
}

/** The canned result for these answers, passed through the same normalizer as a server reply. */
export function sampleResult(tests: TestAnswer[]): IdentifyResult {
  return normalizeIdentifyResult(JSON.parse(JSON.stringify(SAMPLE_RESPONSES[sampleStep(tests)])), {
    usedTests: tests.map((t) => t.test),
  });
}

/**
 * Drop-in replacement for api.identify() for sample sessions. Same signature; never touches the
 * network. Images and observations are ignored.
 */
export function sampleIdentify(
  _images: string[],
  _observations: Observations,
  tests: TestAnswer[],
  signal?: AbortSignal,
  delayMs = SAMPLE_DELAY_MS
): Promise<IdentifyResult> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => resolve(sampleResult(tests)), delayMs);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new Error('cancelled'));
    });
  });
}
