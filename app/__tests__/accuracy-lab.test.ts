import { describe, expect, it } from '@jest/globals';

import { migrateSpecimen, STUDY_SCHEMA, type StudyData, type StudySpecimen, type Trial, type TrialTop } from '../src/lib/study-core';
import {
  accuracyLab,
  countedLine,
  CSV_COLUMNS,
  exclusionLines,
  labSummaryText,
  mcnemarExact,
  median,
  paired,
  testsUsed,
  testType,
  trialsToCsv,
  wilson,
} from '../src/lib/study-stats';

/**
 * Hand-built study matching the reviewer's example: 22 counted specimens, photo-only top-1 11/22,
 * final top-1 16/22, discordant b = 1, c = 6 → exact two-sided McNemar p = 2·(1 + 7)/2^7 = 0.125.
 *
 *   A1–A10 both right (A1–A4 untested) · B1 photo right, final wrong · C1–C6 photo wrong, final right
 *   D1–D5 both wrong. Tested (any observation or guided test) = A5–A10, B1, C1–C6, D1–D5 = 18.
 *   Observations stage on 16: A5–A10 (obs right), B1 (wrong), C1–C4 (right), C5–C6 (wrong), D1–D3 (wrong).
 */
const name = (id: string) => id[0].toUpperCase() + id.slice(1);
const T = (...ids: string[]): TrialTop[] => ids.map((id, i) => ({ id, name: name(id), probability: 70 - i * 20 }));

type Plan = {
  id: string;
  truth: string;
  basis?: StudySpecimen['basis'];
  set?: StudySpecimen['set'];
  photo: string; // photo-only top-1
  final: string; // final top-1
  obs?: string; // observations-stage top-1 (with a streak observation)
  tests?: string[]; // guided tests
};

const plans: Plan[] = [
  ...[1, 2, 3, 4, 5].map((i) => ({ id: `A${i}`, truth: 'calcite', photo: 'calcite', final: 'calcite' })),
  ...[6, 7, 8].map((i) => ({ id: `A${i}`, truth: 'quartz', photo: 'quartz', final: 'quartz' })),
  ...[9, 10].map((i) => ({ id: `A${i}`, truth: 'pyrite', photo: 'pyrite', final: 'pyrite' })),
  { id: 'B1', truth: 'quartz', photo: 'quartz', final: 'calcite', obs: 'calcite', tests: ['scratch'] },
  ...[1, 2, 3].map((i) => ({ id: `C${i}`, truth: 'calcite', photo: 'quartz', final: 'calcite', obs: 'calcite', tests: [i === 1 ? 'vinegar' : 'acid'] })),
  { id: 'C4', truth: 'quartz', photo: 'calcite', final: 'quartz', obs: 'quartz', tests: ['hardness'] },
  ...[5, 6].map((i) => ({ id: `C${i}`, truth: 'pyrite', photo: 'gold', final: 'pyrite', obs: 'gold' })),
  { id: 'D1', truth: 'hematite', photo: 'magnetite', final: 'magnetite', obs: 'magnetite', tests: ['hardness'] },
  ...[2, 3].map((i) => ({ id: `D${i}`, truth: 'hematite', photo: 'magnetite', final: 'magnetite', obs: 'magnetite' })),
  ...[4, 5].map((i) => ({ id: `D${i}`, truth: 'pyrite', photo: 'chalcopyrite', final: 'chalcopyrite', tests: ['magnetic'] })),
];
// A5–A10: observations stage (right); A5 also an acid test.
for (const p of plans) {
  if (/^A([5-9]|10)$/.test(p.id)) p.obs = p.truth;
  if (p.id === 'A5') p.tests = ['acid'];
}
const basis: Record<string, StudySpecimen['basis'] | undefined> = { A2: 'expert', C2: 'expert', A3: 'tests', C1: 'tests', D1: 'tests', D2: undefined };
const devSet = new Set(['A1', 'A2', 'A3', 'A4', 'C6']);

let clock = 0;
function mkTrial(specimenId: string, photo: string, final: string | null, extra: Partial<Trial> = {}): Trial {
  clock += 1000;
  return {
    v: 1,
    id: `t${clock}`,
    specimenId,
    createdAt: clock,
    finishedAt: final ? clock + 1 : null,
    conditions: { angle: 'top', lighting: 'daylight', background: 'plain', nPhotos: 1 },
    thumbnails: [],
    photosOnly: { isMineral: true, top: T(photo), confidence: 'medium', photoAgreement: 'single' },
    final: final ? { isMineral: true, top: T(final), confidence: 'high', tests: [], identifyCalls: 1 } : null,
    appVersion: '1.0.0',
    modelNote: '',
    ...extra,
  };
}

const specimens: StudySpecimen[] = plans.map((p) => ({
  id: p.id,
  code: p.id,
  trueId: p.truth,
  trueName: name(p.truth),
  ...(p.id in basis ? (basis[p.id] ? { basis: basis[p.id] } : {}) : { basis: 'label' as const }),
  ...(p.id === 'D5' ? {} : { set: devSet.has(p.id) ? ('development' as const) : ('evaluation' as const) }),
  source: '',
  notes: '',
  createdAt: 0,
  updatedAt: 0,
}));
const trials: Trial[] = plans.map((p) =>
  mkTrial(p.id, p.photo, p.final, {
    ...(p.obs
      ? {
          observed: {
            isMineral: true,
            top: T(p.obs),
            confidence: 'medium',
            observations: { streak: 'white/colorless', hardness: null, magnetic: null, weight: null, acid: null, memo: null },
          },
        }
      : {}),
    final: {
      isMineral: true,
      top: T(p.final),
      confidence: 'high',
      tests: (p.tests ?? []).map((t) => ({ test: t, question: 'q', answer: 'a' })),
      identifyCalls: 1 + (p.tests?.length ?? 0),
    },
  })
);
// Extras that must not be counted.
specimens.push(
  { id: 'T1', code: 'T1', trueId: 'gold', trueName: 'Gold', basis: 'tentative', source: '', notes: '', createdAt: 0, updatedAt: 0 },
  { id: 'U1', code: 'U1', trueId: 'gold', trueName: 'Gold', basis: 'label', source: '', notes: '', createdAt: 0, updatedAt: 0 }
);
trials.push(
  mkTrial('T1', 'gold', 'gold'), // tentative
  mkTrial('U1', 'gold', null), // unfinished; U1 has no finished trial
  mkTrial('B1', 'quartz', null), // unfinished repeat
  mkTrial('A1', 'quartz', 'quartz'), // repeats (wrong), not counted
  mkTrial('A1', 'quartz', 'quartz'),
  mkTrial('C5', 'pyrite', 'pyrite')
);
const data: StudyData = { schema: STUDY_SCHEMA, specimens, trials, modelNote: '' };

describe("Accuracy Lab — reviewer's example (22 specimens)", () => {
  const lab = accuracyLab(data);

  it('all specimens: photo 11/22, final 16/22, b = 1, c = 6, p = 0.125', () => {
    expect(lab.nSpecimens).toBe(22);
    expect(lab.photo.top1).toMatchObject({ k: 11, n: 22, p: 0.5 });
    expect(lab.final.top1).toMatchObject({ k: 16, n: 22 });
    expect(lab.mcnemar).toMatchObject({ a: 10, b: 1, c: 6, d: 5 });
    expect(lab.mcnemar.p).toBeCloseTo(0.125, 12);
    expect(mcnemarExact(1, 6)).toBeCloseTo(0.125, 12);
    // Wilson 11/22: centre 0.5, half-width 1.96·√(0.25/22 + 1.96²/1936) / (1 + 1.96²/22) = 0.1928
    expect(lab.photo.top1.ci!.low).toBeCloseTo(0.3072, 4);
    expect(lab.photo.top1.ci!.high).toBeCloseTo(0.6928, 4);
    expect(lab.final.top1.ci!.low).toBeCloseTo(0.5185, 4);
    expect(lab.final.top1.ci!.high).toBeCloseTo(0.8685, 4);
  });

  it('tested specimens (n = 18), paired: photo 7/18 vs final 12/18, same discordant pairs', () => {
    expect(lab.withTests).toBe(18);
    const t = lab.testedPaired;
    expect(t).toMatchObject({ n: 18, a: 6, b: 1, c: 6, d: 5 });
    expect(t.first).toMatchObject({ k: 7, n: 18 });
    expect(t.second).toMatchObject({ k: 12, n: 18 });
    expect(t.p).toBeCloseTo(0.125, 12);
    expect(t.first.ci!.low).toBeCloseTo(0.2031, 4);
    expect(t.second.ci!.high).toBeCloseTo(0.8372, 4);
  });

  it('observations stage (n = 16), paired: photo 7/16 vs photo + obs 10/16, p = 12/32', () => {
    const o = lab.observedPaired;
    expect(o).toMatchObject({ n: 16, a: 6, b: 1, c: 4, d: 5 });
    expect(o.first).toMatchObject({ k: 7, n: 16 });
    expect(o.second).toMatchObject({ k: 10, n: 16 });
    expect(o.p).toBeCloseTo(12 / 32, 12); // 2·(C(5,0) + C(5,1)) / 2^5
  });

  it('exclusions: rules and counts', () => {
    const e = lab.exclusions;
    expect(e).toMatchObject({
      totalTrials: 28,
      totalSpecimens: 24,
      tentative: { specimens: 1, trials: 1 },
      notIndependent: null,
      notEvaluation: null,
      unfinishedTrials: 2,
      noFinishedTrial: 1,
      repeats: { trials: 3, specimens: 2 },
      noBasis: 1,
      counted: 22,
    });
    expect(countedLine(e)).toBe('28 trials on 24 specimens; each specimen counted once (first finished trial). Counted: 22.');
    expect(exclusionLines(e)).toEqual([
      'Tentative basis: excluded (1 specimen)',
      'Unfinished trials: not counted (2); 1 specimen left with none',
      'Repeat trials (not the first finished): not counted (3 trials across 2 specimens)',
      'No recorded basis: counted (1)',
    ]);
  });

  it('truth basis counts and "independent truth only"', () => {
    expect(lab.basisCounts).toEqual({ label: 16, expert: 2, tests: 3, notRecorded: 1 });
    const ind = accuracyLab(data, { truth: 'independent' });
    // drops A3, C1, D1 (tests) and D2 (not recorded): a 9, b 1, c 5, d 3
    expect(ind.nSpecimens).toBe(18);
    expect(ind.exclusions.notIndependent).toEqual({ specimens: 4, trials: 4 });
    expect(ind.mcnemar).toMatchObject({ a: 9, b: 1, c: 5, d: 3 });
    expect(ind.mcnemar.p).toBeCloseTo(14 / 64, 12); // 2·(1 + 6) / 2^6
    expect(ind.photo.top1).toMatchObject({ k: 10, n: 18 });
    expect(ind.final.top1).toMatchObject({ k: 14, n: 18 });
    expect(ind.testedPaired.n).toBe(15);
    // counts stay visible so the user sees what was removed
    expect(ind.basisCounts).toEqual(lab.basisCounts);
  });

  it('evaluation set only', () => {
    const ev = accuracyLab(data, { set: 'evaluation' });
    // drops A1–A4, C6 (development), D5 and U1 (unspecified); trials: A1–A4 incl. 2 repeats = 6, C6, D5, U1
    expect(ev.exclusions.notEvaluation).toEqual({ specimens: 7, trials: 9 });
    expect(ev.nSpecimens).toBe(16);
    expect(ev.mcnemar).toMatchObject({ a: 6, b: 1, c: 5, d: 4 });
    expect(ev.photo.top1).toMatchObject({ k: 7, n: 16 });
    expect(ev.final.top1).toMatchObject({ k: 11, n: 16 });
  });

  it('confusion table', () => {
    expect(lab.confusion).toEqual([
      { trueName: 'Hematite', predicted: 'Magnetite', photo: 3, final: 3 },
      { trueName: 'Pyrite', predicted: 'Chalcopyrite', photo: 2, final: 2 },
      { trueName: 'Calcite', predicted: 'Quartz', photo: 3, final: 0 },
      { trueName: 'Pyrite', predicted: 'Gold', photo: 2, final: 0 },
      { trueName: 'Quartz', predicted: 'Calcite', photo: 1, final: 1 },
    ]);
  });

  it('accuracy by mineral (sorted by n)', () => {
    expect(lab.byMineral).toEqual([
      { trueName: 'Calcite', n: 8, photoCorrect: 5, finalCorrect: 8 },
      { trueName: 'Pyrite', n: 6, photoCorrect: 2, finalCorrect: 4 },
      { trueName: 'Quartz', n: 5, photoCorrect: 4, finalCorrect: 4 },
      { trueName: 'Hematite', n: 3, photoCorrect: 0, finalCorrect: 0 },
    ]);
  });

  it('accuracy by test type, with fixed and broken', () => {
    const row = (t: string) => lab.byTestType.find((r) => r.test === t)!;
    expect(lab.byTestType.map((r) => r.test)).toEqual(['streak', 'hardness', 'magnetic', 'acid']);
    expect(row('streak')).toMatchObject({ n: 16, photo: { k: 7 }, final: { k: 12 }, fixed: 6, broken: 1 });
    expect(row('hardness')).toMatchObject({ n: 3, photo: { k: 1 }, final: { k: 1 }, fixed: 1, broken: 1 });
    expect(row('magnetic')).toMatchObject({ n: 2, photo: { k: 0 }, final: { k: 0 }, fixed: 0, broken: 0 });
    expect(row('acid')).toMatchObject({ n: 4, photo: { k: 1 }, final: { k: 4 }, fixed: 3, broken: 0 });
  });

  it('tests to identification', () => {
    // per specimen: 0 ×4, 1 ×11, 2 ×7 → sum 25; right at final (16): 0·4 + 2 + 1·5 + 2·3 + 2 + 1·2 = 17
    expect(lab.testsToId).toEqual({
      n: 22,
      mean: 25 / 22,
      median: 1,
      meanWhenFinalCorrect: 17 / 16,
      nFinalCorrect: 16,
      distribution: [4, 11, 7, 0],
    });
  });

  it('summary text and CSV carry the new numbers', () => {
    const txt = labSummaryText(lab).join('\n');
    expect(txt).toMatch(/Final identification \(all specimens\)\s+top-1: 16\/22/);
    expect(txt).toMatch(/With at least one physical test \(n=18\)/);
    expect(txt).toMatch(/b=1, c=6, p = 0\.125/);
    expect(txt).toMatch(/not the effect of tests alone/);
    const lines = trialsToCsv(data).trim().split('\r\n');
    const head = lines[0].split(',');
    expect(head.slice(-6)).toEqual(['specimen_set', 'independent_truth', 'has_obs_stage', 'tested', 'physical_tests', 'n_physical_tests']);
    expect(head.slice(0, 3)).toEqual(['trial_id', 'timestamp_utc', 'specimen_code']); // existing order kept
    const col = (row: string, c: (typeof CSV_COLUMNS)[number]) => row.split(',')[CSV_COLUMNS.indexOf(c)];
    const a5 = lines.find((l) => l.split(',')[2] === 'A5')!;
    expect(col(a5, 'physical_tests')).toBe('streak;acid');
    expect(col(a5, 'n_physical_tests')).toBe('2');
    expect(col(a5, 'tested')).toBe('1');
    expect(col(a5, 'has_obs_stage')).toBe('1');
    expect(col(a5, 'specimen_set')).toBe('evaluation');
    expect(col(a5, 'independent_truth')).toBe('1');
    const a3 = lines.find((l) => l.split(',')[2] === 'A3')!;
    expect(col(a3, 'independent_truth')).toBe('0');
    expect(col(a3, 'tested')).toBe('0');
    expect(col(a3, 'specimen_set')).toBe('development');
  });
});

describe('helpers', () => {
  it('paired counts and Wilson', () => {
    const x = paired([[true, true], [true, false], [false, true], [false, true], [false, false]] as [boolean, boolean][], (r) => r[0], (r) => r[1]);
    expect(x).toMatchObject({ n: 5, a: 1, b: 1, c: 2, d: 1, first: { k: 2 }, second: { k: 3 } });
    expect(x.p).toBe(1); // 2·(1 + 3)/8 = 1
    expect(wilson(0, 0)).toBeNull();
  });
  it('median', () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([0, 1, 2, 3])).toBe(1.5);
  });
  it('test types from names and observations', () => {
    expect(testType('scratch')).toBe('hardness');
    expect(testType('Vinegar')).toBe('acid');
    expect(testType('magnetic')).toBe('magnetic');
    expect(testType('uv')).toBe('uv');
    const t = trials.find((x) => x.specimenId === 'C1')!;
    expect(testsUsed(t)).toEqual(['streak', 'acid']);
  });
  it('specimen set survives migration; unknown values are dropped', () => {
    expect(migrateSpecimen({ id: 'x', code: 'S1', trueId: 'quartz', trueName: 'Quartz', set: 'evaluation' })!.set).toBe('evaluation');
    expect(migrateSpecimen({ id: 'x', code: 'S1', trueId: 'quartz', trueName: 'Quartz', set: 'bogus' })!.set).toBeUndefined();
    expect(migrateSpecimen({ id: 'x', code: 'S1', trueId: 'quartz', trueName: 'Quartz' })!.set).toBeUndefined();
  });
});
