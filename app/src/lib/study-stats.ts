import { SPECIMEN_BASIS_LABEL, type StudyData, type StudySpecimen, type Trial, type TrialTop } from './study-core';
import type { Confidence } from './types';

/**
 * Validation-study statistics. Pure functions, no React, unit-tested.
 * Only finished trials are analysed (an unfinished trial has no after-tests result).
 */

// ---------- basic statistics ----------

export type Interval = { low: number; high: number };

/** 95% Wilson score interval for k successes out of n (null when n = 0). */
export function wilson(k: number, n: number, z = 1.959963984540054): Interval | null {
  if (!(n > 0) || k < 0 || k > n) return null;
  const p = k / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return { low: k === 0 ? 0 : Math.max(0, center - half), high: k === n ? 1 : Math.min(1, center + half) };
}

function logChoose(n: number, k: number): number {
  let s = 0;
  for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i);
  return s;
}

/**
 * Exact McNemar test (two-sided binomial test on the discordant pairs, p = 0.5).
 * b = photos-only correct & after-tests wrong; c = photos-only wrong & after-tests correct.
 */
export function mcnemarExact(b: number, c: number): number {
  const n = b + c;
  if (n === 0) return 1;
  const k = Math.min(b, c);
  let tail = 0;
  for (let i = 0; i <= k; i++) tail += Math.exp(logChoose(n, i) - n * Math.LN2);
  return Math.min(1, 2 * tail);
}

// ---------- correctness ----------

const norm = (s: string) => s.toLowerCase().replace(/[\s\-_·']/g, '');

/** Is this predicted candidate the specimen's true mineral? (id match, else exact name match) */
export function isMatch(spec: Pick<StudySpecimen, 'trueId' | 'trueName'>, t: TrialTop | undefined): boolean {
  if (!t) return false;
  if (spec.trueId && t.id) return spec.trueId === t.id;
  const truth = norm(spec.trueName || spec.trueId || '');
  return !!truth && (norm(t.name) === truth || (!!t.id && norm(t.id) === truth));
}

export type Scored = {
  trial: Trial;
  specimen: StudySpecimen;
  photoTop1: boolean;
  photoTop3: boolean;
  finalTop1: boolean;
  finalTop3: boolean;
  /** null when the trial has no photos + observations stage. */
  obsTop1: boolean | null;
  obsTop3: boolean | null;
};

export function scoreTrial(trial: Trial, specimen: StudySpecimen): Scored {
  const p = trial.photosOnly.top;
  const f = trial.final?.top ?? [];
  const o = trial.observed?.top;
  return {
    trial,
    specimen,
    obsTop1: o ? isMatch(specimen, o[0]) : null,
    obsTop3: o ? o.slice(0, 3).some((x) => isMatch(specimen, x)) : null,
    photoTop1: isMatch(specimen, p[0]),
    photoTop3: p.slice(0, 3).some((x) => isMatch(specimen, x)),
    finalTop1: isMatch(specimen, f[0]),
    finalTop3: f.slice(0, 3).some((x) => isMatch(specimen, x)),
  };
}

// ---------- analysis ----------

export type Proportion = { k: number; n: number; p: number | null; ci: Interval | null };

export function proportion(k: number, n: number): Proportion {
  return { k, n, p: n > 0 ? k / n : null, ci: wilson(k, n) };
}

export type GroupRow = { level: string; n: number; photoTop1: Proportion; finalTop1: Proportion };
export type CalibrationRow = { level: Confidence; n: number; accuracy: Proportion; meanTopProbability: number | null };
export type ConfusedPair = { trueName: string; predicted: string; count: number };
export type ConfusionEntry = { trueName: string; n: number; predicted: { name: string; count: number }[] };

export type StudyAnalysis = {
  nTrials: number;
  nSpecimens: number;
  nUnfinished: number;
  photo: { top1: Proportion; top3: Proportion };
  final: { top1: Proportion; top3: Proportion };
  /** Paired top-1: a = both right, b = photos right only, c = after-tests right only, d = both wrong. */
  mcnemar: { a: number; b: number; c: number; d: number; p: number };
  calibration: { photo: CalibrationRow[]; final: CalibrationRow[] };
  byLighting: GroupRow[];
  byAngle: GroupRow[];
  byBackground: GroupRow[];
  /** A specimen counts as correct when more than half of its trials are top-1 correct. */
  specimenLevel: { photo: Proportion; final: Proportion };
  meanTests: number | null;
  confusedPairs: { photo: ConfusedPair[]; final: ConfusedPair[] };
  confusion: ConfusionEntry[];
};

function groupBy(rows: Scored[], key: (s: Scored) => string, order: readonly string[]): GroupRow[] {
  const out: GroupRow[] = [];
  for (const level of order) {
    const g = rows.filter((r) => key(r) === level);
    if (!g.length) continue;
    out.push({
      level,
      n: g.length,
      photoTop1: proportion(g.filter((r) => r.photoTop1).length, g.length),
      finalTop1: proportion(g.filter((r) => r.finalTop1).length, g.length),
    });
  }
  return out;
}

function calibration(rows: Scored[], stage: 'photo' | 'final'): CalibrationRow[] {
  const levels: Confidence[] = ['high', 'medium', 'low'];
  return levels
    .map((level) => {
      const g = rows.filter((r) =>
        stage === 'photo' ? r.trial.photosOnly.confidence === level : r.trial.final?.confidence === level
      );
      const probs = g.map((r) => (stage === 'photo' ? r.trial.photosOnly.top[0] : r.trial.final?.top[0])?.probability ?? 0);
      const correct = g.filter((r) => (stage === 'photo' ? r.photoTop1 : r.finalTop1)).length;
      return {
        level,
        n: g.length,
        accuracy: proportion(correct, g.length),
        meanTopProbability: g.length ? probs.reduce((a, b) => a + b, 0) / g.length : null,
      };
    })
    .filter((r) => r.n > 0);
}

function confusedPairs(rows: Scored[], stage: 'photo' | 'final'): ConfusedPair[] {
  const m = new Map<string, ConfusedPair>();
  for (const r of rows) {
    const ok = stage === 'photo' ? r.photoTop1 : r.finalTop1;
    if (ok) continue;
    const top = (stage === 'photo' ? r.trial.photosOnly.top : (r.trial.final?.top ?? []))[0];
    const predicted = top?.name ?? '(no mineral answer)';
    const k = `${r.specimen.trueName}\u0000${predicted}`;
    const cur = m.get(k) ?? { trueName: r.specimen.trueName, predicted, count: 0 };
    cur.count++;
    m.set(k, cur);
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.trueName.localeCompare(b.trueName));
}

function confusionList(rows: Scored[]): ConfusionEntry[] {
  const m = new Map<string, Map<string, number>>();
  const n = new Map<string, number>();
  for (const r of rows) {
    const t = r.specimen.trueName;
    const pred = r.trial.final?.top[0]?.name ?? '(none)';
    if (!m.has(t)) m.set(t, new Map());
    m.get(t)!.set(pred, (m.get(t)!.get(pred) ?? 0) + 1);
    n.set(t, (n.get(t) ?? 0) + 1);
  }
  return [...m.entries()]
    .map(([trueName, preds]) => ({
      trueName,
      n: n.get(trueName) ?? 0,
      predicted: [...preds.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    }))
    .sort((a, b) => b.n - a.n || a.trueName.localeCompare(b.trueName));
}

export function scoreStudy(data: StudyData): Scored[] {
  const specs = new Map(data.specimens.map((s) => [s.id, s]));
  const out: Scored[] = [];
  for (const t of data.trials) {
    const s = specs.get(t.specimenId);
    if (s && t.final) out.push(scoreTrial(t, s));
  }
  return out.sort((a, b) => a.trial.createdAt - b.trial.createdAt);
}

export function analyzeStudy(data: StudyData): StudyAnalysis {
  const rows = scoreStudy(data);
  const n = rows.length;
  const count = (f: (r: Scored) => boolean) => rows.filter(f).length;

  const a = count((r) => r.photoTop1 && r.finalTop1);
  const b = count((r) => r.photoTop1 && !r.finalTop1);
  const c = count((r) => !r.photoTop1 && r.finalTop1);
  const d = n - a - b - c;

  const bySpec = new Map<string, Scored[]>();
  for (const r of rows) bySpec.set(r.specimen.id, [...(bySpec.get(r.specimen.id) ?? []), r]);
  const specList = [...bySpec.values()];
  const majority = (g: Scored[], f: (r: Scored) => boolean) => g.filter(f).length * 2 > g.length;

  const specimenIds = new Set(data.specimens.map((s) => s.id));
  return {
    nTrials: n,
    nSpecimens: bySpec.size,
    nUnfinished: data.trials.filter((t) => !t.final && specimenIds.has(t.specimenId)).length,
    photo: { top1: proportion(count((r) => r.photoTop1), n), top3: proportion(count((r) => r.photoTop3), n) },
    final: { top1: proportion(count((r) => r.finalTop1), n), top3: proportion(count((r) => r.finalTop3), n) },
    mcnemar: { a, b, c, d, p: mcnemarExact(b, c) },
    calibration: { photo: calibration(rows, 'photo'), final: calibration(rows, 'final') },
    byLighting: groupBy(rows, (r) => r.trial.conditions.lighting, ['daylight', 'indoor warm', 'indoor cool', 'flash', 'low light']),
    byAngle: groupBy(rows, (r) => r.trial.conditions.angle, ['top', 'side', 'close-up', 'multiple angles']),
    byBackground: groupBy(rows, (r) => r.trial.conditions.background, ['plain', 'cluttered']),
    specimenLevel: {
      photo: proportion(specList.filter((g) => majority(g, (r) => r.photoTop1)).length, specList.length),
      final: proportion(specList.filter((g) => majority(g, (r) => r.finalTop1)).length, specList.length),
    },
    meanTests: n ? rows.reduce((s, r) => s + (r.trial.final?.tests.length ?? 0), 0) / n : null,
    confusedPairs: { photo: confusedPairs(rows, 'photo'), final: confusedPairs(rows, 'final') },
    confusion: confusionList(rows),
  };
}

// ---------- Accuracy Lab (specimen level) ----------

export const LAB_QUESTION = 'How much do observations and simple tests improve image-based identification?';
export const SPECIMEN_RULE = 'Each specimen counts once: its first finished trial.';
export const FINAL_NOT_TESTS =
  'Final accuracy over all specimens is not the effect of tests alone: untested specimens are included.';
export const TESTS_TRUTH_NOTE =
  "“Physical tests” as the true identity is not independent of the app's test-informed answer.";
export const TEST_TYPE_CAVEAT =
  'The app chose which test to suggest for each specimen, so these groups differ. Not a controlled comparison.';

/** Leave out specimens whose true identity is only tentative (and their trials). */
export function excludeTentative(data: StudyData): { data: StudyData; excluded: number } {
  const keep = data.specimens.filter((s) => s.basis !== 'tentative');
  const ids = new Set(keep.map((s) => s.id));
  return {
    data: { ...data, specimens: keep, trials: data.trials.filter((t) => ids.has(t.specimenId)) },
    excluded: data.specimens.length - keep.length,
  };
}

/** "Not sure yet", not a mineral, or no candidate at all. */
export function isInconclusive(stage: { isMineral: boolean; top: TrialTop[]; confidence: Confidence } | null | undefined): boolean {
  return !stage || !stage.isMineral || stage.top.length === 0 || stage.confidence === 'low';
}

/** First finished trial of each specimen (by createdAt, then id). */
export function firstTrials(rows: Scored[]): Scored[] {
  const m = new Map<string, Scored>();
  for (const r of rows) {
    const cur = m.get(r.specimen.id);
    if (!cur || r.trial.createdAt < cur.trial.createdAt || (r.trial.createdAt === cur.trial.createdAt && r.trial.id < cur.trial.id))
      m.set(r.specimen.id, r);
  }
  return [...m.values()];
}

// ----- physical tests used in a trial -----

/** Test types, in display order (the server's next-test ids). */
export const TEST_TYPES = ['streak', 'hardness', 'magnetic', 'acid', 'weight', 'uv', 'cleavage'] as const;
export const TEST_TYPE_LABEL: Record<string, string> = {
  streak: 'Streak',
  hardness: 'Hardness',
  magnetic: 'Magnet',
  acid: 'Vinegar / acid',
  weight: 'Weight for size',
  uv: 'UV light',
  cleavage: 'Cleavage',
};
/** Short names for narrow tables. */
export const TEST_TYPE_SHORT: Record<string, string> = {
  streak: 'Streak',
  hardness: 'Hardness',
  magnetic: 'Magnet',
  acid: 'Acid',
  weight: 'Weight',
  uv: 'UV',
  cleavage: 'Cleavage',
};
const OBS_TEST_KEYS = ['streak', 'hardness', 'magnetic', 'weight', 'acid'] as const;

/** Map a stored test name (server id or a synonym) to a test type. */
export function testType(name: string): string {
  const t = name.toLowerCase().trim();
  if (t.includes('streak')) return 'streak';
  if (t.includes('hard') || t.includes('scratch') || t.includes('mohs')) return 'hardness';
  if (t.includes('magnet')) return 'magnetic';
  if (t.includes('acid') || t.includes('vinegar') || t.includes('fizz')) return 'acid';
  if (t.includes('weight') || t.includes('heft') || t.includes('heavy') || t.includes('density')) return 'weight';
  if (t === 'uv' || t.includes('ultraviolet') || t.includes('fluoresc')) return 'uv';
  if (t.includes('cleav')) return 'cleavage';
  return t || 'other';
}

/**
 * Distinct physical tests behind a trial's final answer: the observations the user recorded
 * (streak, hardness, magnet, weight, acid) plus every guided-test answer. A type done twice counts once.
 */
export function testsUsed(trial: Trial): string[] {
  const set = new Set<string>();
  const obs = trial.observed?.observations;
  if (obs) for (const k of OBS_TEST_KEYS) if (obs[k]) set.add(k);
  for (const t of trial.final?.tests ?? []) set.add(testType(t.test));
  const order = (x: string) => {
    const i = (TEST_TYPES as readonly string[]).indexOf(x);
    return i < 0 ? 99 : i;
  };
  return [...set].sort((a, b) => order(a) - order(b) || a.localeCompare(b));
}

// ----- filters and exclusions -----

export type TruthFilter = 'all' | 'independent';
export type SetFilter = 'all' | 'evaluation';
export type LabOptions = { truth?: TruthFilter; set?: SetFilter };

/** Truth known without the app's tests: specimen label or expert. */
export const isIndependentTruth = (s: Pick<StudySpecimen, 'basis'>) => s.basis === 'label' || s.basis === 'expert';

export type Exclusions = {
  /** Everything recorded, before any rule. */
  totalTrials: number;
  totalSpecimens: number;
  /** Rules, applied in this order. Counts are what each rule removes from what is left. */
  tentative: { specimens: number; trials: number };
  /** Only with "Independent truth only": physical-tests basis or basis not recorded. */
  notIndependent: { specimens: number; trials: number } | null;
  /** Only with "Evaluation only": development or unspecified specimens. */
  notEvaluation: { specimens: number; trials: number } | null;
  unfinishedTrials: number;
  /** Specimens left with no finished trial (all their trials unfinished). */
  noFinishedTrial: number;
  /** Finished trials after a specimen's first, not counted. */
  repeats: { trials: number; specimens: number };
  /** Counted specimens whose basis was never recorded (kept in "all non-tentative"). */
  noBasis: number;
  /** Specimens counted (= Accuracy Lab n). */
  counted: number;
};

const countTrials = (data: StudyData, ids: Set<string>) => data.trials.filter((t) => ids.has(t.specimenId)).length;

/**
 * Apply the lab's filters. Returns the filtered study (specimens and their trials) and the exclusion
 * counts. Trial-level views use the same filtered data so the whole screen agrees.
 */
export function labData(all: StudyData, opts: LabOptions = {}): { data: StudyData; exclusions: Omit<Exclusions, 'unfinishedTrials' | 'noFinishedTrial' | 'repeats' | 'noBasis' | 'counted'> } {
  const known = new Set(all.specimens.map((s) => s.id));
  const trials = all.trials.filter((t) => known.has(t.specimenId));
  let specs = all.specimens;
  const step = (keep: (s: StudySpecimen) => boolean) => {
    const out = specs.filter((s) => !keep(s));
    specs = specs.filter(keep);
    return { specimens: out.length, trials: countTrials({ ...all, trials }, new Set(out.map((s) => s.id))) };
  };
  const tentative = step((s) => s.basis !== 'tentative');
  const notIndependent = opts.truth === 'independent' ? step(isIndependentTruth) : null;
  const notEvaluation = opts.set === 'evaluation' ? step((s) => s.set === 'evaluation') : null;
  const ids = new Set(specs.map((s) => s.id));
  return {
    data: { ...all, specimens: specs, trials: trials.filter((t) => ids.has(t.specimenId)) },
    exclusions: { totalTrials: trials.length, totalSpecimens: all.specimens.length, tentative, notIndependent, notEvaluation },
  };
}

// ----- paired comparisons -----

export type Paired = {
  n: number;
  /** Accuracy of the first and second method on the same specimens. */
  first: Proportion;
  second: Proportion;
  /** a = both right, b = first right only, c = second right only, d = both wrong. */
  a: number;
  b: number;
  c: number;
  d: number;
  /** Exact two-sided McNemar p on b and c. */
  p: number;
};

export function paired<R>(rows: R[], first: (r: R) => boolean, second: (r: R) => boolean): Paired {
  let a = 0, b = 0, c = 0, d = 0;
  for (const r of rows) {
    const x = first(r), y = second(r);
    if (x && y) a++;
    else if (x) b++;
    else if (y) c++;
    else d++;
  }
  const n = rows.length;
  return { n, first: proportion(a + b, n), second: proportion(a + c, n), a, b, c, d, p: mcnemarExact(b, c) };
}

// ----- breakdowns -----

export type ConfusionRow = { trueName: string; predicted: string; photo: number; final: number };
export type MineralRow = { trueName: string; n: number; photoCorrect: number; finalCorrect: number };
export type TestTypeRow = { test: string; label: string; short: string; n: number; photo: Proportion; final: Proportion; fixed: number; broken: number };
export type TestsToId = {
  n: number;
  mean: number | null;
  median: number | null;
  /** Mean number of tests among specimens right at final (null when none). */
  meanWhenFinalCorrect: number | null;
  nFinalCorrect: number;
  /** Specimens with 0, 1, 2 and 3+ tests. */
  distribution: [number, number, number, number];
};

/** Most frequent wrong top-1 answers, photo only and final, as (true → predicted) pairs. */
export function confusionTable(rows: Scored[]): ConfusionRow[] {
  const m = new Map<string, ConfusionRow>();
  const add = (r: Scored, stage: 'photo' | 'final') => {
    const top = (stage === 'photo' ? r.trial.photosOnly.top : (r.trial.final?.top ?? []))[0];
    const predicted = top?.name ?? '(no answer)';
    const k = `${r.specimen.trueName}\u0000${predicted}`;
    const cur = m.get(k) ?? { trueName: r.specimen.trueName, predicted, photo: 0, final: 0 };
    cur[stage]++;
    m.set(k, cur);
  };
  for (const r of rows) {
    if (!r.photoTop1) add(r, 'photo');
    if (!r.finalTop1) add(r, 'final');
  }
  return [...m.values()].sort(
    (x, y) => y.photo + y.final - (x.photo + x.final) || x.trueName.localeCompare(y.trueName) || x.predicted.localeCompare(y.predicted)
  );
}

export function byMineral(rows: Scored[]): MineralRow[] {
  const m = new Map<string, MineralRow>();
  for (const r of rows) {
    const k = r.specimen.trueName;
    const cur = m.get(k) ?? { trueName: k, n: 0, photoCorrect: 0, finalCorrect: 0 };
    cur.n++;
    if (r.photoTop1) cur.photoCorrect++;
    if (r.finalTop1) cur.finalCorrect++;
    m.set(k, cur);
  }
  return [...m.values()].sort((x, y) => y.n - x.n || x.trueName.localeCompare(y.trueName));
}

export function byTestType(rows: Scored[]): TestTypeRow[] {
  const groups = new Map<string, Scored[]>();
  for (const r of rows) for (const t of testsUsed(r.trial)) groups.set(t, [...(groups.get(t) ?? []), r]);
  const order = (x: string) => {
    const i = (TEST_TYPES as readonly string[]).indexOf(x);
    return i < 0 ? 99 : i;
  };
  return [...groups.entries()]
    .map(([test, g]) => ({
      test,
      label: TEST_TYPE_LABEL[test] ?? test,
      short: TEST_TYPE_SHORT[test] ?? test,
      n: g.length,
      photo: proportion(g.filter((r) => r.photoTop1).length, g.length),
      final: proportion(g.filter((r) => r.finalTop1).length, g.length),
      fixed: g.filter((r) => !r.photoTop1 && r.finalTop1).length,
      broken: g.filter((r) => r.photoTop1 && !r.finalTop1).length,
    }))
    .sort((x, y) => order(x.test) - order(y.test) || y.n - x.n || x.test.localeCompare(y.test));
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function testsToIdentification(rows: Scored[]): TestsToId {
  const counts = rows.map((r) => testsUsed(r.trial).length);
  const right = rows.filter((r) => r.finalTop1).map((r) => testsUsed(r.trial).length);
  const dist: [number, number, number, number] = [0, 0, 0, 0];
  for (const c of counts) dist[Math.min(3, c)]++;
  return { n: rows.length, mean: mean(counts), median: median(counts), meanWhenFinalCorrect: mean(right), nFinalCorrect: right.length, distribution: dist };
}

// ----- the lab -----

export type StageMetrics = { top1: Proportion; top3: Proportion };

export type AccuracyLab = {
  options: Required<LabOptions>;
  /** Specimens counted (each by its first finished trial). */
  nSpecimens: number;
  /** Tentative specimens left out. */
  excludedTentative: number;
  /** Counted specimens whose basis was never recorded (saved before the field existed). */
  noBasis: number;
  /** Counted specimens with at least one physical test (observation or guided test). */
  withTests: number;
  exclusions: Exclusions;
  /** True-identity basis of the non-tentative specimens (before the independence filter). */
  basisCounts: { label: number; expert: number; tests: number; notRecorded: number };
  /** All counted specimens. */
  photo: StageMetrics;
  final: StageMetrics;
  /** Paired top-1 on all counted specimens: photo only vs final. */
  mcnemar: { a: number; b: number; c: number; d: number; p: number };
  /** Specimens whose first trial has a photos + observations stage: photo only vs photo + observations. */
  observedPaired: Paired;
  /** Top-3 for the observations stage (same subset). */
  observedTop3: Paired;
  /** Specimens with at least one physical test: photo only vs final. */
  testedPaired: Paired;
  inconclusive: { photo: Proportion; final: Proportion };
  confusion: ConfusionRow[];
  byMineral: MineralRow[];
  byTestType: TestTypeRow[];
  testsToId: TestsToId;
  /** @deprecated kept for the summary text; same as basisCounts. */
  byBasis: { basis: string; n: number }[];
};

export function accuracyLab(all: StudyData, opts: LabOptions = {}): AccuracyLab {
  const options: Required<LabOptions> = { truth: opts.truth ?? 'all', set: opts.set ?? 'all' };
  const { data, exclusions: ex } = labData(all, options);
  // Basis counts: counted specimens with the set filter but without the independence filter.
  const basisPool = options.truth === 'all' ? null : firstTrials(scoreStudy(labData(all, { set: options.set }).data));
  const finished = scoreStudy(data);
  const rows = firstTrials(finished);
  const n = rows.length;
  const count = (f: (r: Scored) => boolean) => rows.filter(f).length;
  const firstIds = new Set(rows.map((r) => r.trial.id));
  const repeats = finished.filter((r) => !firstIds.has(r.trial.id));
  const withTrial = new Set(data.trials.map((t) => t.specimenId));
  const a = count((r) => r.photoTop1 && r.finalTop1);
  const b = count((r) => r.photoTop1 && !r.finalTop1);
  const c = count((r) => !r.photoTop1 && r.finalTop1);
  const obsRows = rows.filter((r) => r.obsTop1 !== null);
  const tested = rows.filter((r) => testsUsed(r.trial).length > 0);
  const bc = { label: 0, expert: 0, tests: 0, notRecorded: 0 };
  for (const { specimen: s } of basisPool ?? rows) {
    if (s.basis === 'label' || s.basis === 'expert' || s.basis === 'tests') bc[s.basis]++;
    else bc.notRecorded++;
  }
  const exclusions: Exclusions = {
    ...ex,
    unfinishedTrials: data.trials.filter((t) => !t.final).length,
    noFinishedTrial: [...withTrial].filter((id) => !rows.some((r) => r.specimen.id === id)).length,
    repeats: { trials: repeats.length, specimens: new Set(repeats.map((r) => r.specimen.id)).size },
    noBasis: count((r) => !r.specimen.basis),
    counted: n,
  };
  const basisCounts = new Map<string, number>();
  for (const r of rows) {
    const k = r.specimen.basis ? SPECIMEN_BASIS_LABEL[r.specimen.basis] : 'Not recorded';
    basisCounts.set(k, (basisCounts.get(k) ?? 0) + 1);
  }
  return {
    options,
    nSpecimens: n,
    excludedTentative: ex.tentative.specimens,
    noBasis: exclusions.noBasis,
    withTests: tested.length,
    exclusions,
    basisCounts: bc,
    photo: { top1: proportion(count((r) => r.photoTop1), n), top3: proportion(count((r) => r.photoTop3), n) },
    final: { top1: proportion(count((r) => r.finalTop1), n), top3: proportion(count((r) => r.finalTop3), n) },
    mcnemar: { a, b, c, d: n - a - b - c, p: mcnemarExact(b, c) },
    observedPaired: paired(obsRows, (r) => r.photoTop1, (r) => !!r.obsTop1),
    observedTop3: paired(obsRows, (r) => r.photoTop3, (r) => !!r.obsTop3),
    testedPaired: paired(tested, (r) => r.photoTop1, (r) => r.finalTop1),
    inconclusive: {
      photo: proportion(count((r) => isInconclusive(r.trial.photosOnly)), n),
      final: proportion(count((r) => isInconclusive(r.trial.final)), n),
    },
    confusion: confusionTable(rows),
    byMineral: byMineral(rows),
    byTestType: byTestType(rows),
    testsToId: testsToIdentification(rows),
    byBasis: [...basisCounts.entries()].map(([basis, k]) => ({ basis, n: k })).sort((x, y) => y.n - x.n),
  };
}

/** One line per exclusion rule, for the screen and the summary. */
export function exclusionLines(e: Exclusions): string[] {
  const L: string[] = [];
  const pl = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  L.push(`Tentative basis: excluded (${pl(e.tentative.specimens, 'specimen')})`);
  if (e.notIndependent) L.push(`Truth from physical tests or not recorded: excluded (${pl(e.notIndependent.specimens, 'specimen')})`);
  if (e.notEvaluation) L.push(`Development or unspecified set: excluded (${pl(e.notEvaluation.specimens, 'specimen')})`);
  L.push(`Unfinished trials: not counted (${e.unfinishedTrials})${e.noFinishedTrial ? `; ${pl(e.noFinishedTrial, 'specimen')} left with none` : ''}`);
  L.push(`Repeat trials (not the first finished): not counted (${pl(e.repeats.trials, 'trial')} across ${pl(e.repeats.specimens, 'specimen')})`);
  if (!e.notIndependent) L.push(`No recorded basis: counted (${e.noBasis})`);
  return L;
}

export const countedLine = (e: Exclusions) =>
  `${e.totalTrials} trials on ${e.totalSpecimens} specimens; each specimen counted once (first finished trial). Counted: ${e.counted}.`;

const pairLine = (x: Paired) => `b=${x.b}, c=${x.c}, ${formatP(x.p)}`;

export function labSummaryText(lab: AccuracyLab): string[] {
  const L: string[] = [];
  L.push(`Accuracy Lab — ${LAB_QUESTION}`);
  L.push(`  Filters: truth = ${lab.options.truth === 'independent' ? 'independent only (label or expert)' : 'all non-tentative'}; set = ${lab.options.set === 'evaluation' ? 'evaluation only' : 'all'}`);
  L.push(`  ${countedLine(lab.exclusions)}`);
  for (const x of exclusionLines(lab.exclusions)) L.push(`    - ${x}`);
  const bc = lab.basisCounts;
  L.push(`  True identity from: label ${bc.label}, expert ${bc.expert}, physical tests ${bc.tests}, not recorded ${bc.notRecorded}. ${TESTS_TRUTH_NOTE}`);
  L.push(`  Specimens: ${lab.nSpecimens}; tentative excluded: ${lab.excludedTentative}; basis not recorded: ${lab.noBasis}`);
  L.push(`  Photo only (all specimens)               top-1: ${formatProportion(lab.photo.top1)}`);
  L.push(`  Final identification (all specimens)     top-1: ${formatProportion(lab.final.top1)}`);
  L.push(`  Photo only (all specimens)               top-3: ${formatProportion(lab.photo.top3)}`);
  L.push(`  Final identification (all specimens)     top-3: ${formatProportion(lab.final.top3)}`);
  L.push(`  ${FINAL_NOT_TESTS}`);
  const o = lab.observedPaired;
  L.push(`  With an observations stage (n=${o.n}), paired:`);
  L.push(`    Photo only            top-1: ${formatProportion(o.first)}`);
  L.push(`    Photo + observations  top-1: ${formatProportion(o.second)}`);
  L.push(`    Exact McNemar: ${pairLine(o)}`);
  const t = lab.testedPaired;
  L.push(`  With at least one physical test (n=${t.n}), paired:`);
  L.push(`    Photo only            top-1: ${formatProportion(t.first)}`);
  L.push(`    Final                 top-1: ${formatProportion(t.second)}`);
  L.push(`    Exact McNemar: ${pairLine(t)}`);
  L.push(`  Inconclusive (final): ${formatProportion(lab.inconclusive.final)}`);
  const m = lab.mcnemar;
  L.push(`  Paired photo vs final, all specimens (exact McNemar): b=${m.b}, c=${m.c}, ${formatP(m.p)}`);
  L.push('  By test type (n, photo top-1, final top-1, fixed, broken):');
  for (const r of lab.byTestType) L.push(`    ${r.label}: n=${r.n}, ${pct(r.photo.p)}, ${pct(r.final.p)}, fixed ${r.fixed}, broken ${r.broken}`);
  L.push(`    ${TEST_TYPE_CAVEAT}`);
  const tt = lab.testsToId;
  L.push(`  Tests per specimen: mean ${tt.mean == null ? '–' : tt.mean.toFixed(2)}, median ${tt.median ?? '–'}; right at final: mean ${tt.meanWhenFinalCorrect == null ? '–' : tt.meanWhenFinalCorrect.toFixed(2)} (n=${tt.nFinalCorrect}); 0/1/2/3+: ${tt.distribution.join('/')}`);
  L.push('  By mineral (n, photo right, final right):');
  for (const r of lab.byMineral) L.push(`    ${r.trueName}: ${r.n}, ${r.photoCorrect}, ${r.finalCorrect}`);
  return L;
}

// ---------- formatting ----------

export const pct = (p: number | null, digits = 0) => (p == null ? '–' : `${(p * 100).toFixed(digits)}%`);

export function formatProportion(x: Proportion): string {
  if (x.n === 0) return 'no data';
  return `${x.k}/${x.n} = ${pct(x.p, 1)} (95% CI ${pct(x.ci!.low, 1)}–${pct(x.ci!.high, 1)})`;
}

export function formatP(p: number): string {
  if (p < 0.001) return 'p < 0.001';
  return `p = ${p.toFixed(3)}`;
}

export const CAVEAT =
  'These numbers describe how GeoLens did on this particular set of specimens, photographed under these conditions. ' +
  'They are not a general accuracy for all rocks and minerals: the specimens were not a random sample, several photos ' +
  'of the same specimen are not independent (see the specimen-level line), and the identification server can change.';

export function summaryText(
  an: StudyAnalysis,
  meta: { appVersion: string; modelNote: string; now?: number },
  lab?: AccuracyLab
): string {
  const L: string[] = [];
  L.push('GeoLens validation study — summary');
  L.push(`Generated: ${new Date(meta.now ?? Date.now()).toISOString()} · app ${meta.appVersion}${meta.modelNote ? ` · run note: ${meta.modelNote}` : ''}`);
  if (lab) L.push('', ...labSummaryText(lab), '', 'Trial level (all finished trials of non-tentative specimens)');
  L.push(`Finished trials: ${an.nTrials} on ${an.nSpecimens} specimens${an.nUnfinished ? ` (${an.nUnfinished} unfinished trials excluded)` : ''}`);
  L.push('');
  L.push('Accuracy (Wilson 95% CI)');
  L.push(`  Photos only  top-1: ${formatProportion(an.photo.top1)}`);
  L.push(`  Photos only  top-3: ${formatProportion(an.photo.top3)}`);
  L.push(`  After tests  top-1: ${formatProportion(an.final.top1)}`);
  L.push(`  After tests  top-3: ${formatProportion(an.final.top3)}`);
  if (an.meanTests != null) L.push(`  Mean tests per trial: ${an.meanTests.toFixed(2)}`);
  L.push('');
  const m = an.mcnemar;
  L.push('Paired top-1, photos only vs after tests (exact McNemar)');
  L.push(`  both right ${m.a}, photos only right ${m.b}, after tests only right ${m.c}, both wrong ${m.d}`);
  L.push(`  discordant b=${m.b}, c=${m.c}, two-sided ${formatP(m.p)}`);
  L.push('');
  L.push('Specimen level (majority of a specimen\'s trials top-1 correct)');
  L.push(`  Photos only: ${formatProportion(an.specimenLevel.photo)}`);
  L.push(`  After tests: ${formatProportion(an.specimenLevel.final)}`);
  L.push('');
  for (const [title, rows] of [
    ['Calibration, photos only', an.calibration.photo],
    ['Calibration, after tests', an.calibration.final],
  ] as const) {
    L.push(`${title} (confidence: n, top-1 accuracy, mean top score)`);
    for (const r of rows)
      L.push(`  ${r.level}: n=${r.n}, ${pct(r.accuracy.p, 1)}, ${r.meanTopProbability == null ? '–' : r.meanTopProbability.toFixed(1)}`);
  }
  L.push('');
  for (const [title, rows] of [
    ['By lighting', an.byLighting],
    ['By angle', an.byAngle],
    ['By background', an.byBackground],
  ] as const) {
    L.push(`${title} (n, photos-only top-1, after-tests top-1)`);
    for (const r of rows) L.push(`  ${r.level}: n=${r.n}, ${pct(r.photoTop1.p, 1)}, ${pct(r.finalTop1.p, 1)}`);
  }
  L.push('');
  L.push('Most confused (true -> predicted top-1, after tests)');
  for (const c of an.confusedPairs.final.slice(0, 10)) L.push(`  ${c.trueName} -> ${c.predicted}: ${c.count}`);
  if (!an.confusedPairs.final.length) L.push('  (none)');
  L.push('Most confused (photos only)');
  for (const c of an.confusedPairs.photo.slice(0, 10)) L.push(`  ${c.trueName} -> ${c.predicted}: ${c.count}`);
  if (!an.confusedPairs.photo.length) L.push('  (none)');
  L.push('');
  L.push(`Caveat: ${CAVEAT}`);
  return L.join('\n');
}

// ---------- CSV ----------

export const CSV_COLUMNS = [
  'trial_id', 'timestamp_utc', 'specimen_code', 'true_id', 'true_name', 'angle', 'lighting', 'background', 'n_photos',
  'photo_top1', 'photo_top2', 'photo_top3', 'photo_p1', 'photo_p2', 'photo_p3', 'photo_confidence', 'photo_agreement',
  'tests_used', 'n_tests', 'final_top1', 'final_top2', 'final_top3', 'final_p1', 'final_p2', 'final_p3', 'final_confidence',
  'photo_top1_correct', 'photo_top3_correct', 'final_top1_correct', 'final_top3_correct', 'app_version', 'model_note',
  'finished', 'n_identify_calls', 'test_answers',
  'true_basis', 'obs_top1', 'obs_top2', 'obs_top3', 'obs_confidence', 'observations', 'obs_top1_correct', 'obs_top3_correct',
  'photo_inconclusive', 'final_inconclusive', 'first_trial_of_specimen', 'in_accuracy_lab',
  'specimen_set', 'independent_truth', 'has_obs_stage', 'tested', 'physical_tests', 'n_physical_tests',
] as const;

/**
 * RFC 4180 field: quoted when it holds a comma, quote, CR/LF or edge spaces; quotes doubled.
 * Text that a spreadsheet would run as a formula (= + - @ at the start) is prefixed with '.
 */
export function csvField(v: string | number | null | undefined, opts: { text?: boolean } = {}): string {
  if (v == null) return '';
  let s = typeof v === 'number' ? (Number.isFinite(v) ? String(v) : '') : v;
  if (opts.text !== false && typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const OBS_CSV_KEYS = ['streak', 'hardness', 'magnetic', 'weight', 'acid'] as const;
const idOrName = (t: TrialTop | undefined) => (t ? (t.id ?? t.name) : '');
const bit = (b: boolean) => (b ? 1 : 0);

export function trialsToCsv(data: StudyData): string {
  const specs = new Map(data.specimens.map((s) => [s.id, s]));
  const lines = [CSV_COLUMNS.join(',')];
  const trials = [...data.trials].sort((a, b) => a.createdAt - b.createdAt);
  const firstIds = new Set(firstTrials(scoreStudy(data)).map((r) => r.trial.id));
  for (const t of trials) {
    const s = specs.get(t.specimenId);
    if (!s) continue;
    const sc = scoreTrial(t, s);
    const p = t.photosOnly.top;
    const f = t.final?.top ?? [];
    const done = !!t.final;
    const used = testsUsed(t);
    const row: (string | number | null)[] = [
      t.id,
      new Date(t.createdAt).toISOString(),
      s.code,
      s.trueId ?? 'other',
      s.trueName,
      t.conditions.angle,
      t.conditions.lighting,
      t.conditions.background,
      t.conditions.nPhotos,
      idOrName(p[0]), idOrName(p[1]), idOrName(p[2]),
      p[0]?.probability ?? null, p[1]?.probability ?? null, p[2]?.probability ?? null,
      t.photosOnly.confidence,
      t.photosOnly.photoAgreement ?? '',
      done ? t.final!.tests.map((x) => x.test).join(';') : '',
      done ? t.final!.tests.length : null,
      done ? idOrName(f[0]) : '', done ? idOrName(f[1]) : '', done ? idOrName(f[2]) : '',
      done ? (f[0]?.probability ?? null) : null, done ? (f[1]?.probability ?? null) : null, done ? (f[2]?.probability ?? null) : null,
      done ? t.final!.confidence : '',
      bit(sc.photoTop1), bit(sc.photoTop3),
      done ? bit(sc.finalTop1) : null, done ? bit(sc.finalTop3) : null,
      t.appVersion,
      t.modelNote,
      bit(done),
      done ? t.final!.identifyCalls : null,
      done ? t.final!.tests.map((x) => `${x.test}=${x.answer}`).join(';') : '',
      s.basis ?? '',
      idOrName(t.observed?.top[0]), idOrName(t.observed?.top[1]), idOrName(t.observed?.top[2]),
      t.observed?.confidence ?? '',
      t.observed ? OBS_CSV_KEYS.filter((k) => t.observed!.observations[k]).map((k) => `${k}=${t.observed!.observations[k]}`).join(';') : '',
      sc.obsTop1 === null ? null : bit(sc.obsTop1),
      sc.obsTop3 === null ? null : bit(sc.obsTop3),
      bit(isInconclusive(t.photosOnly)),
      done ? bit(isInconclusive(t.final)) : null,
      bit(firstIds.has(t.id)),
      bit(firstIds.has(t.id) && s.basis !== 'tentative'),
      s.set ?? '',
      bit(isIndependentTruth(s)),
      bit(!!t.observed),
      done ? bit(used.length > 0) : null,
      done ? used.join(';') : '',
      done ? used.length : null,
    ];
    lines.push(row.map((v) => csvField(v)).join(','));
  }
  return lines.join('\r\n') + '\r\n';
}
