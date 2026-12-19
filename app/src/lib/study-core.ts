import type { KV } from './history-core';
import type { Confidence, IdentifyResult, Observations, PhotoAgreement, TestAnswer } from './types';

/**
 * Study mode (validation study) — pure data layer. Stays on the device; never sent to /feedback.
 *
 * Storage: one versioned document under `study:data` in the same on-device key-value store as the
 * field notebook ({ schema, specimens, trials, modelNote }). Thumbnails live in the app's document
 * folder (see study.ts); backups exclude them.
 *
 * Blind protocol: /identify gets only the photos (plus, optionally, observations and test answers) — no true
 * label, no specimen code, no notes.
 */

export const STUDY_SCHEMA = 1;
const KEY = 'study:data';

export const ANGLES = ['top', 'side', 'close-up', 'multiple angles'] as const;
export const LIGHTINGS = ['daylight', 'indoor warm', 'indoor cool', 'flash', 'low light'] as const;
export const BACKGROUNDS = ['plain', 'cluttered'] as const;
export type Angle = (typeof ANGLES)[number];
export type Lighting = (typeof LIGHTINGS)[number];
export type Background = (typeof BACKGROUNDS)[number];

/** How the true identity is known. "tentative" specimens are left out of accuracy stats. */
export const SPECIMEN_BASES = ['label', 'expert', 'tests', 'tentative'] as const;
export type SpecimenBasis = (typeof SPECIMEN_BASES)[number];
export const SPECIMEN_BASIS_LABEL: Record<SpecimenBasis, string> = {
  label: 'Specimen label',
  expert: 'Expert',
  tests: 'Physical tests',
  tentative: 'Tentative',
};

/**
 * Which part of the study a specimen belongs to. "development" specimens may have been used to tune the
 * app; "evaluation" specimens are held out for the final numbers. Missing on older specimens (unspecified).
 */
export const SPECIMEN_SETS = ['development', 'evaluation'] as const;
export type SpecimenSet = (typeof SPECIMEN_SETS)[number];
export const SPECIMEN_SET_LABEL: Record<SpecimenSet, string> = {
  development: 'Development',
  evaluation: 'Evaluation (held out)',
};
/** Default for new specimens. */
export const DEFAULT_SPECIMEN_SET: SpecimenSet = 'evaluation';

export type StudySpecimen = {
  id: string;
  /** Short code written on the specimen label, e.g. "S01". */
  code: string;
  /** Encyclopedia id of the true mineral, or null for "other". */
  trueId: string | null;
  /** Display name of the true mineral (encyclopedia name, or the typed "other" text). */
  trueName: string;
  /** How the true identity is known; missing on specimens saved before this field existed. */
  basis?: SpecimenBasis;
  /** Development vs evaluation (held out); missing = unspecified (older specimens). */
  set?: SpecimenSet;
  source: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
};

export type TrialTop = { id: string | null; name: string; probability: number };

export type TrialConditions = {
  angle: Angle;
  lighting: Lighting;
  background: Background;
  nPhotos: number;
};

export type TrialPhotosOnly = {
  isMineral: boolean;
  top: TrialTop[]; // up to 3, sorted
  confidence: Confidence;
  photoAgreement: PhotoAgreement | null;
};

/** Optional middle stage: photos + the user's observations, before any guided test. */
export type TrialObserved = {
  isMineral: boolean;
  top: TrialTop[];
  confidence: Confidence;
  observations: Observations;
};

export type TrialFinal = {
  isMineral: boolean;
  top: TrialTop[];
  confidence: Confidence;
  tests: TestAnswer[];
  /** Successful /identify calls for this trial (1 = photos only). */
  identifyCalls: number;
};

export type Trial = {
  v: 1;
  id: string;
  specimenId: string;
  createdAt: number;
  /** null while the trial is unfinished. */
  finishedAt: number | null;
  conditions: TrialConditions;
  thumbnails: string[];
  photosOnly: TrialPhotosOnly;
  /** Photos + observations result (optional; absent in older trials and when skipped). */
  observed?: TrialObserved | null;
  final: TrialFinal | null;
  appVersion: string;
  modelNote: string;
};

export type StudyData = {
  schema: typeof STUDY_SCHEMA;
  specimens: StudySpecimen[];
  trials: Trial[];
  /** Free text recorded with each new trial (e.g. which server/model version was live). */
  modelNote: string;
};

export const EMPTY_STUDY: StudyData = { schema: STUDY_SCHEMA, specimens: [], trials: [], modelNote: '' };

export function topFromResult(r: IdentifyResult): TrialTop[] {
  if (!r.is_mineral) return [];
  return r.candidates.slice(0, 3).map((c) => ({ id: c.id, name: c.name, probability: c.probability }));
}

export function photosOnlyFrom(r: IdentifyResult): TrialPhotosOnly {
  return {
    isMineral: r.is_mineral,
    top: topFromResult(r),
    confidence: r.confidence,
    photoAgreement: r.photo_agreement,
  };
}

export function observedFrom(r: IdentifyResult, observations: Observations): TrialObserved {
  return { isMineral: r.is_mineral, top: topFromResult(r), confidence: r.confidence, observations: { ...observations } };
}

export function finalFrom(r: IdentifyResult, tests: TestAnswer[], identifyCalls: number): TrialFinal {
  return {
    isMineral: r.is_mineral,
    top: topFromResult(r),
    confidence: r.confidence,
    tests: tests.map(({ test, question, answer }) => ({ test, question, answer })),
    identifyCalls: Math.max(1, identifyCalls),
  };
}

// ---------- migration / validation ----------

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const num = (v: unknown, fallback = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T =>
  list.includes(v as T) ? (v as T) : fallback;
const CONF: Confidence[] = ['high', 'medium', 'low'];
const AGREE: PhotoAgreement[] = ['consistent', 'mixed', 'single'];

function migrateTop(v: unknown): TrialTop[] {
  if (!Array.isArray(v)) return [];
  const out: TrialTop[] = [];
  for (const x of v) {
    if (typeof x === 'string' && x) {
      out.push({ id: x, name: x, probability: 0 }); // pre-release drafts stored bare ids
      continue;
    }
    if (!x || typeof x !== 'object') continue;
    const r = x as Record<string, unknown>;
    const name = str(r.name) || str(r.id);
    if (!name) continue;
    out.push({ id: typeof r.id === 'string' && r.id ? r.id : null, name, probability: num(r.probability) });
  }
  return out.slice(0, 3);
}

function migrateTests(v: unknown): TestAnswer[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((t) => t && typeof t === 'object' && typeof t.test === 'string' && typeof t.answer === 'string')
    .map((t) => ({ test: t.test, question: str(t.question), answer: t.answer }));
}

const OBS_KEYS = ['streak', 'hardness', 'magnetic', 'weight', 'acid', 'memo'] as const;
function migrateObservations(v: unknown): Observations {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const out = {} as Observations;
  for (const k of OBS_KEYS) out[k] = typeof o[k] === 'string' && (o[k] as string).trim() ? (o[k] as string) : null;
  return out;
}

export function migrateSpecimen(raw: unknown): StudySpecimen | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = str(r.id);
  const code = str(r.code).trim();
  if (!id || !code) return null;
  const trueId = typeof r.trueId === 'string' && r.trueId ? r.trueId : null;
  const trueName = str(r.trueName).trim() || trueId || '';
  if (!trueName) return null;
  const createdAt = num(r.createdAt);
  const basis = SPECIMEN_BASES.includes(r.basis as SpecimenBasis) ? (r.basis as SpecimenBasis) : undefined;
  const set = SPECIMEN_SETS.includes(r.set as SpecimenSet) ? (r.set as SpecimenSet) : undefined;
  return {
    id,
    code,
    trueId,
    trueName,
    ...(basis ? { basis } : {}),
    ...(set ? { set } : {}),
    source: str(r.source),
    notes: str(r.notes),
    createdAt,
    updatedAt: num(r.updatedAt, createdAt),
  };
}

/**
 * Accepts a stored trial of any known shape and returns a current (v1) trial, or null if unusable.
 * Pre-release drafts (no `v`): flat `angle`/`lighting`/`background`, `photoTop` (array of ids) and
 * `finalTop` are lifted into the v1 structure. Unknown condition values become the first option.
 */
export function migrateTrial(raw: unknown): Trial | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.v === 'number' && r.v > 1) return null;
  const id = str(r.id);
  const specimenId = str(r.specimenId);
  if (!id || !specimenId) return null;

  const c = (r.conditions && typeof r.conditions === 'object' ? r.conditions : r) as Record<string, unknown>;
  const thumbnails = Array.isArray(r.thumbnails) ? r.thumbnails.filter((t): t is string => typeof t === 'string') : [];
  const conditions: TrialConditions = {
    angle: oneOf(c.angle, ANGLES, 'top'),
    lighting: oneOf(c.lighting, LIGHTINGS, 'daylight'),
    background: oneOf(c.background, BACKGROUNDS, 'plain'),
    nPhotos: Math.min(3, Math.max(1, Math.round(num(c.nPhotos, thumbnails.length || 1)))),
  };

  const po = (r.photosOnly && typeof r.photosOnly === 'object' ? r.photosOnly : null) as Record<string, unknown> | null;
  const photosOnly: TrialPhotosOnly = po
    ? {
        isMineral: po.isMineral !== false,
        top: migrateTop(po.top),
        confidence: oneOf(po.confidence, CONF, 'low'),
        photoAgreement: AGREE.includes(po.photoAgreement as PhotoAgreement) ? (po.photoAgreement as PhotoAgreement) : null,
      }
    : {
        isMineral: true,
        top: migrateTop(r.photoTop),
        confidence: oneOf(r.photoConfidence, CONF, 'low'),
        photoAgreement: null,
      };

  let final: TrialFinal | null = null;
  const f = (r.final && typeof r.final === 'object' ? r.final : null) as Record<string, unknown> | null;
  if (f) {
    final = {
      isMineral: f.isMineral !== false,
      top: migrateTop(f.top),
      confidence: oneOf(f.confidence, CONF, 'low'),
      tests: migrateTests(f.tests),
      identifyCalls: Math.max(1, Math.round(num(f.identifyCalls, 1))),
    };
  } else if (Array.isArray(r.finalTop)) {
    const tests = migrateTests(r.tests);
    final = {
      isMineral: true,
      top: migrateTop(r.finalTop),
      confidence: oneOf(r.finalConfidence, CONF, 'low'),
      tests,
      identifyCalls: 1 + tests.length,
    };
  }

  const ob = (r.observed && typeof r.observed === 'object' ? r.observed : null) as Record<string, unknown> | null;
  const observed: TrialObserved | null = ob
    ? {
        isMineral: ob.isMineral !== false,
        top: migrateTop(ob.top),
        confidence: oneOf(ob.confidence, CONF, 'low'),
        observations: migrateObservations(ob.observations),
      }
    : null;

  const createdAt = num(r.createdAt);
  const finishedAt = final ? num(r.finishedAt, createdAt) : null;
  return {
    v: 1,
    id,
    specimenId,
    createdAt,
    finishedAt,
    conditions,
    thumbnails,
    photosOnly,
    ...(observed ? { observed } : {}),
    final,
    appVersion: str(r.appVersion, '0.0.0'),
    modelNote: str(r.modelNote),
  };
}

export class StudySchemaError extends Error {}

/**
 * Parse stored study data or a backup. Throws StudySchemaError for a newer schema (so an import
 * never silently drops fields written by a newer app). Unusable records are dropped; trials whose
 * specimen is missing are dropped.
 */
export function migrateStudy(raw: unknown): StudyData {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_STUDY };
  const r = raw as Record<string, unknown>;
  const schema = typeof r.schema === 'number' ? r.schema : 0;
  if (schema > STUDY_SCHEMA) {
    throw new StudySchemaError(`This study data uses schema ${schema}; this app reads up to ${STUDY_SCHEMA}. Update the app.`);
  }
  const specimens = dedupe(
    (Array.isArray(r.specimens) ? r.specimens : []).map(migrateSpecimen).filter((s): s is StudySpecimen => !!s)
  );
  const ids = new Set(specimens.map((s) => s.id));
  const trials = dedupe(
    (Array.isArray(r.trials) ? r.trials : [])
      .map(migrateTrial)
      .filter((t): t is Trial => !!t && ids.has(t.specimenId))
  );
  return { schema: STUDY_SCHEMA, specimens, trials, modelNote: str(r.modelNote) };
}

function dedupe<T extends { id: string }>(xs: T[]): T[] {
  const m = new Map<string, T>();
  for (const x of xs) m.set(x.id, x);
  return [...m.values()];
}

// ---------- backup ----------

export const BACKUP_KIND = 'geolens-study-backup';

/** JSON backup. Thumbnails are device file paths, so they are left out. */
export function buildBackup(data: StudyData, now = Date.now()): string {
  return JSON.stringify(
    {
      kind: BACKUP_KIND,
      schema: STUDY_SCHEMA,
      exported_at: new Date(now).toISOString(),
      modelNote: data.modelNote,
      specimens: data.specimens,
      trials: data.trials.map((t) => ({ ...t, thumbnails: [] })),
    },
    null,
    2
  );
}

export function parseBackup(text: string): StudyData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new StudySchemaError('This file is not valid JSON.');
  }
  if (!raw || typeof raw !== 'object' || (raw as Record<string, unknown>).kind !== BACKUP_KIND) {
    throw new StudySchemaError('This is not a GeoLens study backup.');
  }
  return migrateStudy(raw);
}

/** Merge a backup into the current data; records with the same id are replaced by the backup's. */
export function mergeStudy(current: StudyData, incoming: StudyData): StudyData {
  const thumbs = new Map(current.trials.map((t) => [t.id, t.thumbnails]));
  return migrateStudy({
    schema: STUDY_SCHEMA,
    modelNote: current.modelNote || incoming.modelNote,
    specimens: [...current.specimens, ...incoming.specimens],
    trials: [
      ...current.trials,
      ...incoming.trials.map((t) => ({ ...t, thumbnails: t.thumbnails.length ? t.thumbnails : (thumbs.get(t.id) ?? []) })),
    ],
  });
}

// ---------- store ----------

export function createStudyStore(kv: KV, onRemoveTrial?: (t: Trial) => Promise<void> | void) {
  let cache: StudyData | null = null;
  const listeners = new Set<(d: StudyData) => void>();

  async function load(): Promise<StudyData> {
    if (cache) return cache;
    const raw = await kv.getItem(KEY);
    let data: StudyData;
    try {
      data = raw ? migrateStudy(JSON.parse(raw)) : { ...EMPTY_STUDY };
    } catch (e) {
      if (e instanceof StudySchemaError) throw e;
      data = { ...EMPTY_STUDY };
    }
    cache = data;
    return data;
  }

  async function save(next: StudyData): Promise<StudyData> {
    cache = next;
    await kv.setItem(KEY, JSON.stringify(next));
    listeners.forEach((l) => l(next));
    return next;
  }

  async function mutate(fn: (d: StudyData) => StudyData): Promise<StudyData> {
    return save(fn(await load()));
  }

  return {
    load,
    subscribe(l: (d: StudyData) => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    setModelNote: (modelNote: string) => mutate((d) => ({ ...d, modelNote })),
    putSpecimen: (s: StudySpecimen) =>
      mutate((d) => ({ ...d, specimens: [...d.specimens.filter((x) => x.id !== s.id), s] })),
    async removeSpecimen(id: string) {
      const d = await load();
      const gone = d.trials.filter((t) => t.specimenId === id);
      await save({ ...d, specimens: d.specimens.filter((s) => s.id !== id), trials: d.trials.filter((t) => t.specimenId !== id) });
      if (onRemoveTrial) for (const t of gone) await onRemoveTrial(t);
    },
    putTrial: (t: Trial) => mutate((d) => ({ ...d, trials: [...d.trials.filter((x) => x.id !== t.id), t] })),
    async updateTrial(id: string, fn: (t: Trial) => Trial): Promise<Trial | null> {
      const d = await load();
      const t = d.trials.find((x) => x.id === id);
      if (!t) return null;
      const next = { ...fn(t), id };
      await save({ ...d, trials: d.trials.map((x) => (x.id === id ? next : x)) });
      return next;
    },
    async removeTrial(id: string) {
      const d = await load();
      const t = d.trials.find((x) => x.id === id);
      await save({ ...d, trials: d.trials.filter((x) => x.id !== id) });
      if (t && onRemoveTrial) await onRemoveTrial(t);
    },
    async importBackup(text: string): Promise<StudyData> {
      const incoming = parseBackup(text);
      return save(mergeStudy(await load(), incoming));
    },
    async clear() {
      const d = await load();
      await save({ ...EMPTY_STUDY });
      if (onRemoveTrial) for (const t of d.trials) await onRemoveTrial(t);
    },
  };
}

/** Next free specimen code: S01, S02, … */
export function nextSpecimenCode(specimens: StudySpecimen[]): string {
  let max = 0;
  for (const s of specimens) {
    const m = /^S(\d+)$/i.exec(s.code.trim());
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `S${String(max + 1).padStart(2, '0')}`;
}
