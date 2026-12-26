import { migrateCoords, type Coords } from './geo';
import { normalizeIdentifyResult } from './normalize';
import { EMPTY_OBSERVATIONS } from './observations';
import type {
  Candidate,
  Confidence,
  IdentifyResult,
  Observations,
  TestAnswer,
  UserVerdict,
  VerdictBasis,
} from './types';
import { isBasis } from './labels';
import type { Look } from './field-match';
import type { PhotoHint } from './photo-hint-core';

/**
 * Field notebook (history) — pure logic. The storage backend (KV) is injected so it can be tested.
 *
 * Storage layout: `history:index` (array of summaries), `history:rec:<id>` (full record),
 * `history:schema` ("2"). Records written by v1 of the app (Korean, no tests/verdict) are migrated
 * in place the first time the notebook is opened; see migrateRecord().
 */

export const SCHEMA_VERSION = 2;

export type TopSnapshot = { id: string | null; name: string; probability: number };

export type VerdictRecord = {
  verdict: UserVerdict;
  /** Encyclopedia id of the user's answer (confirmed top, or a matched correction). */
  labelId: string | null;
  /** Display name of the user's answer. Stays on the device; never sent. */
  labelName: string | null;
  at: number;
  /** "How do you know?" (confirmed/corrected only). Missing on older records = not recorded. */
  basis?: VerdictBasis;
};

export type HistoryRecord = {
  v: 2;
  id: string;
  createdAt: number; // epoch ms
  updatedAt: number;
  thumbnails: string[]; // file:// or data: URIs
  observations: Observations;
  /** Answers from the next-best-test loop. */
  tests: TestAnswer[];
  /** Top candidate of the first (photos-only) result. */
  photosOnlyTop: TopSnapshot | null;
  /** Up to three photos-only candidates (added later; missing on older records). */
  photosOnlyTop3?: TopSnapshot[];
  /** Latest result (after all tests). */
  result: IdentifyResult;
  verdict: VerdictRecord | null;
  feedbackSent: boolean;
  /** Where it was found (typed by the user). Device only; never sent. Optional (added later in v2). */
  locality?: string | null;
  /** Optional coordinates from "Add current location". Device only; never sent. */
  coords?: Coords | null;
  /**
   * The offline "Try a sample specimen" demo. Shown with a "Sample" badge; never sent as feedback,
   * left out of the CSV export, and never part of Study / Accuracy Lab data.
   */
  sample?: true;
  /**
   * Full-size photos of a specimen photographed without signal: file names (web: data URIs), not paths,
   * because iOS moves the app folder on updates. Kept so tests can still re-run identification later.
   */
  fieldPhotos?: string[];
  /** Set while the specimen still waits to be identified; `result` is an empty placeholder until then. */
  pending?: PendingInfo;
};

export type PendingInfo = {
  /** Failed tries that reached the service. Automatic retries stop after a few. */
  attempts: number;
  /** Message of the last failure other than "no connection". */
  error: string | null;
  /** What the user sees, for matching on the phone only. */
  look: Look;
  /** "Guess first": the user's own hypothesis, recorded before GeoLens answers. */
  hypothesis: { id: string; reason: string | null } | null;
  /** What the on-device model made of the photos, once the user asked for it. */
  hint?: PhotoHint;
};

export function newPending(hypothesis: PendingInfo['hypothesis'] = null): PendingInfo {
  return { attempts: 0, error: null, look: { color: null, luster: null }, hypothesis };
}

function migrateHint(v: unknown): PhotoHint | null {
  if (!Array.isArray(v)) return null;
  const out = v.filter((h): h is PhotoHint[number] => !!h && typeof h.id === 'string' && typeof h.p === 'number');
  return out.length ? out.map(({ id, p }) => ({ id, p })) : null;
}

function migratePending(v: unknown): PendingInfo | null {
  if (!v || typeof v !== 'object') return null;
  const p = v as Record<string, unknown>;
  const text = (x: unknown) => (typeof x === 'string' && x ? x : null);
  const look = (p.look ?? {}) as Record<string, unknown>;
  const hyp = (p.hypothesis ?? {}) as Record<string, unknown>;
  const hypId = text(hyp.id);
  const hint = migrateHint(p.hint);
  return {
    attempts: typeof p.attempts === 'number' ? p.attempts : 0,
    error: text(p.error),
    look: { color: text(look.color), luster: text(look.luster) },
    hypothesis: hypId ? { id: hypId, reason: text(hyp.reason) } : null,
    ...(hint ? { hint } : {}),
  };
}

/** The empty result a waiting specimen carries. */
export const WAITING_RESULT: IdentifyResult = normalizeIdentifyResult({ confidence: 'low', candidates: [] });

/** True for records made by the offline sample demo. */
export function isSampleRecord(r: HistoryRecord | HistorySummary | null | undefined): boolean {
  return !!r && 'sample' in r && r.sample === true;
}

export type HistorySummary = {
  id: string;
  createdAt: number;
  thumbnail: string | null;
  title: string;
  probability: number | null;
  isMineral: boolean;
  confidence: Confidence;
  testsUsed: number;
  photosOnlyTop: string | null;
  finalTop: string | null;
  verdict: UserVerdict | null;
  verdictLabel: string | null;
  /** Added later; missing in older index entries. */
  photoCount?: number;
  locality?: string | null;
  hasCoords?: boolean;
  sample?: true;
  /** Waiting for a connection to be identified. */
  pending?: true;
};

export interface KV {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const MAX_RECORDS = 200;
const INDEX_KEY = 'history:index';
const SCHEMA_KEY = 'history:schema';
const recordKey = (id: string) => `history:rec:${id}`;

export function snapshot(c: Candidate | null | undefined): TopSnapshot | null {
  return c ? { id: c.id, name: c.name, probability: c.probability } : null;
}

/** Up to three photos-only candidates of a result (none when it is not a mineral). */
export function snapshotTop3(r: IdentifyResult | null | undefined): TopSnapshot[] {
  if (!r || !r.is_mineral) return [];
  return r.candidates.slice(0, 3).map((c) => ({ id: c.id, name: c.name, probability: c.probability }));
}

export function resultTitle(r: IdentifyResult): string {
  if (!r.is_mineral) return 'Not a rock or mineral?';
  return r.candidates[0]?.name ?? 'No match';
}

export function summarize(r: HistoryRecord): HistorySummary {
  const top = r.result.is_mineral ? r.result.candidates[0] : undefined;
  return {
    id: r.id,
    createdAt: r.createdAt,
    thumbnail: r.thumbnails[0] ?? null,
    title: r.pending ? 'Not identified yet' : resultTitle(r.result),
    probability: top ? top.probability : null,
    isMineral: r.result.is_mineral,
    confidence: r.result.confidence,
    testsUsed: r.tests.length,
    photosOnlyTop: r.photosOnlyTop?.name ?? null,
    finalTop: top?.name ?? null,
    verdict: r.verdict?.verdict ?? null,
    verdictLabel: r.verdict?.labelName ?? null,
    photoCount: r.thumbnails.length,
    locality: r.locality ?? null,
    hasCoords: !!r.coords,
    ...(r.sample === true ? { sample: true as const } : {}),
    ...(r.pending ? { pending: true as const } : {}),
  };
}

export function newId(now = Date.now(), rand = Math.random()): string {
  return `${now.toString(36)}-${Math.floor(rand * 1e8).toString(36)}`;
}

/**
 * Accepts a stored record of any known version and returns a v2 record, or null if unusable.
 * v1 → v2: candidates' name_en (or name_ko) becomes `name`, confidence is derived from the top
 * probability, tests = [], the photos-only top is the stored top, no verdict.
 */
export function migrateRecord(raw: unknown): HistoryRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id) return null;
  let result: IdentifyResult;
  try {
    result = normalizeIdentifyResult(r.result);
  } catch {
    return null;
  }
  const createdAt = typeof r.createdAt === 'number' ? r.createdAt : 0;
  const thumbnails = Array.isArray(r.thumbnails)
    ? r.thumbnails.filter((t): t is string => typeof t === 'string')
    : [];
  const observations = { ...EMPTY_OBSERVATIONS, ...(r.observations as object | undefined) };

  if (r.v === 2) {
    const pending = migratePending(r.pending);
    const tests = Array.isArray(r.tests)
      ? (r.tests as TestAnswer[]).filter((t) => t && typeof t.test === 'string' && typeof t.answer === 'string')
      : [];
    return {
      v: 2,
      id: r.id,
      createdAt,
      updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : createdAt,
      thumbnails,
      observations,
      tests,
      photosOnlyTop: (r.photosOnlyTop as TopSnapshot | null) ?? snapshot(result.candidates[0]),
      ...(Array.isArray(r.photosOnlyTop3)
        ? {
            photosOnlyTop3: (r.photosOnlyTop3 as TopSnapshot[])
              .filter((t) => t && typeof t.name === 'string' && t.name)
              .slice(0, 3)
              .map((t) => ({ id: typeof t.id === 'string' ? t.id : null, name: t.name, probability: typeof t.probability === 'number' ? t.probability : 0 })),
          }
        : {}),
      result,
      verdict: migrateVerdict(r.verdict),
      feedbackSent: r.feedbackSent === true,
      locality: typeof r.locality === 'string' && r.locality.trim() ? r.locality.slice(0, 200) : null,
      coords: migrateCoords(r.coords),
      ...(r.sample === true ? { sample: true as const } : {}),
      ...(Array.isArray(r.fieldPhotos)
        ? { fieldPhotos: r.fieldPhotos.filter((p): p is string => typeof p === 'string') }
        : {}),
      ...(pending ? { pending } : {}),
    };
  }

  // v1 (no `v` field)
  return {
    v: 2,
    id: r.id,
    createdAt,
    updatedAt: createdAt,
    thumbnails,
    observations: migrateObservations(observations),
    tests: [],
    photosOnlyTop: snapshot(result.candidates[0]),
    result,
    verdict: null,
    feedbackSent: false,
  };
}

function migrateVerdict(v: unknown): VerdictRecord | null {
  if (!v || typeof v !== 'object') return null;
  const x = v as VerdictRecord;
  const { basis, ...rest } = x;
  return isBasis(basis) && x.verdict !== 'unsure' ? { ...rest, basis } : rest;
}

/** v1 stored the Korean option strings; map them to the v2 (English) contract strings. */
const V1_OPTION_MAP: Record<string, string> = {
  '흰색': 'white/colorless', '회색': 'gray', '검은색': 'black', '적갈색': 'reddish-brown',
  '황갈색': 'yellowish-brown', '노란색': 'yellow', '초록색': 'green', '파란색': 'blue',
  '손톱에 긁힘 (≤2.5)': 'Scratched by fingernail (≤2.5)',
  '동전에 긁힘 (2.5~3.5)': 'Scratched by copper coin (2.5–3.5)',
  '칼·못에 긁힘 (3.5~5.5)': 'Scratched by steel knife (3.5–5.5)',
  '유리를 긁음 (5.5~6.5)': 'Scratches glass (5.5–6.5)',
  '줄로도 안 긁힘 (≥6.5)': 'Not scratched by steel file (≥6.5)',
  '강하게 붙음': 'Strongly attracted', '약하게 반응': 'Weakly attracted', '반응 없음': 'No reaction',
  '크기에 비해 가벼움': 'Light for its size', '보통': 'Average', '크기에 비해 무거움': 'Heavy for its size',
  '거품이 활발히 남': 'Fizzes strongly', '가루로 만들면 약하게 거품': 'Fizzes only when powdered',
};

function migrateObservations(o: Observations): Observations {
  const out = { ...o };
  for (const k of ['streak', 'hardness', 'magnetic', 'weight', 'acid'] as const) {
    const v = out[k];
    if (v && V1_OPTION_MAP[v]) out[k] = V1_OPTION_MAP[v];
  }
  return out;
}

function parseIndex(raw: string | null): HistorySummary[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x) => x && typeof x.id === 'string') : [];
  } catch {
    return [];
  }
}

export function createHistoryStore(kv: KV, onRemove?: (r: HistoryRecord) => Promise<void> | void) {
  let migration: Promise<void> | null = null;

  // Writes rewrite the whole index, and waiting specimens are identified in the background while the
  // user saves others, so writes run one at a time.
  let tail: Promise<unknown> = Promise.resolve();
  function locked<T>(fn: () => Promise<T>): Promise<T> {
    const run = tail.then(fn, fn);
    tail = run.catch(() => undefined);
    return run;
  }

  async function readRecord(id: string): Promise<HistoryRecord | null> {
    const raw = await kv.getItem(recordKey(id));
    if (!raw) return null;
    try {
      return migrateRecord(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  async function migrate(): Promise<void> {
    if ((await kv.getItem(SCHEMA_KEY)) === String(SCHEMA_VERSION)) return;
    const old = parseIndex(await kv.getItem(INDEX_KEY));
    const summaries: HistorySummary[] = [];
    for (const s of old) {
      const rec = await readRecord(s.id);
      if (rec) {
        await kv.setItem(recordKey(rec.id), JSON.stringify(rec));
        summaries.push(summarize(rec));
      } else {
        await kv.removeItem(recordKey(s.id));
      }
    }
    await kv.setItem(INDEX_KEY, JSON.stringify(summaries));
    await kv.setItem(SCHEMA_KEY, String(SCHEMA_VERSION));
  }

  function ready(): Promise<void> {
    if (!migration) {
      migration = migrate().catch((e) => {
        migration = null;
        throw e;
      });
    }
    return migration;
  }

  async function list(): Promise<HistorySummary[]> {
    await ready();
    return parseIndex(await kv.getItem(INDEX_KEY)).sort((a, b) => b.createdAt - a.createdAt);
  }

  async function get(id: string): Promise<HistoryRecord | null> {
    await ready();
    return readRecord(id);
  }

  async function removeNow(id: string): Promise<void> {
    const rec = await get(id);
    await kv.removeItem(recordKey(id));
    const idx = (await list()).filter((s) => s.id !== id);
    await kv.setItem(INDEX_KEY, JSON.stringify(idx));
    if (rec && onRemove) await onRemove(rec);
  }

  /** Insert or replace a record (same id = same specimen, updated after each test). */
  async function putNow(rec: HistoryRecord): Promise<void> {
    await ready();
    await kv.setItem(recordKey(rec.id), JSON.stringify(rec));
    const idx = [summarize(rec), ...(await list()).filter((s) => s.id !== rec.id)].sort(
      (a, b) => b.createdAt - a.createdAt
    );
    const keep = idx.slice(0, MAX_RECORDS);
    const drop = idx.slice(MAX_RECORDS);
    await kv.setItem(INDEX_KEY, JSON.stringify(keep));
    for (const d of drop) {
      const old = await readRecord(d.id);
      await kv.removeItem(recordKey(d.id));
      if (old && onRemove) await onRemove(old);
    }
  }

  /** Read-modify-write. Returns the updated record, or null if it no longer exists. */
  const update = (id: string, fn: (r: HistoryRecord) => HistoryRecord): Promise<HistoryRecord | null> =>
    locked(async () => {
      const rec = await get(id);
      if (!rec) return null;
      const next = { ...fn(rec), id: rec.id, updatedAt: Date.now() };
      await putNow(next);
      return next;
    });

  const put = (rec: HistoryRecord): Promise<void> => locked(() => putNow(rec));
  const remove = (id: string): Promise<void> => locked(() => removeNow(id));
  const clear = (): Promise<void> =>
    locked(async () => {
      for (const s of await list()) await removeNow(s.id);
      await kv.removeItem(INDEX_KEY);
    });

  return { list, get, put, add: put, update, remove, clear };
}

export function memoryKV(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    async getItem(k) {
      return data.has(k) ? data.get(k)! : null;
    },
    async setItem(k, v) {
      data.set(k, v);
    },
    async removeItem(k) {
      data.delete(k);
    },
  };
}
