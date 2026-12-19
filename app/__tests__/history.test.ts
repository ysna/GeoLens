import { describe, expect, it } from '@jest/globals';
import {
  createHistoryStore,
  memoryKV,
  MAX_RECORDS,
  migrateRecord,
  newId,
  type HistoryRecord,
} from '../src/lib/history-core';
import { basisLabel } from '../src/lib/labels';
import { normalizeIdentifyResult } from '../src/lib/normalize';
import { EMPTY_OBSERVATIONS, HARDNESS_OPTIONS, optionLabel, STREAK_OPTIONS } from '../src/lib/observations';

function rec(id: string, createdAt: number, name = 'Quartz', patch: Partial<HistoryRecord> = {}): HistoryRecord {
  return {
    v: 2,
    id,
    createdAt,
    updatedAt: createdAt,
    thumbnails: [`file:///${id}.jpg`],
    observations: EMPTY_OBSERVATIONS,
    tests: [],
    photosOnlyTop: { id: name.toLowerCase(), name, probability: 70 },
    result: normalizeIdentifyResult({
      confidence: 'medium',
      candidates: [{ id: name.toLowerCase(), name, probability: 70 }],
    }),
    verdict: null,
    feedbackSent: false,
    ...patch,
  };
}

/** A record exactly as v1 of the app (Korean build) stored it. */
const V1_RECORD = {
  id: 'old1',
  createdAt: 1000,
  thumbnails: ['file:///old1_0.jpg'],
  observations: { streak: '흰색', hardness: null, magnetic: null, weight: null, acid: null, memo: null },
  result: {
    is_mineral: true,
    summary: '석영으로 보여요',
    observed: [],
    candidates: [
      {
        id: 'quartz', name_ko: '석영', name_en: 'Quartz', formula: 'SiO2', probability: 85, mohs: '7',
        streak: '', luster: '', crystal_system: '', density: '', why: '', confirm_tests: ['x'], look_alikes: [],
      },
    ],
    safety: '',
    retake_tips: [],
  },
};
const V1_SUMMARY = { id: 'old1', createdAt: 1000, thumbnail: 'file:///old1_0.jpg', title: '석영', probability: 85, isMineral: true };

describe('history store', () => {
  it('add, get, newest first, remove', async () => {
    const removed: string[] = [];
    const store = createHistoryStore(memoryKV(), (r) => {
      removed.push(r.id);
    });
    await store.put(rec('a', 1));
    await store.put(rec('b', 3, 'Calcite'));
    await store.put(rec('c', 2));
    const list = await store.list();
    expect(list.map((x) => x.id)).toEqual(['b', 'c', 'a']);
    expect(list[0]).toMatchObject({ title: 'Calcite', probability: 70, thumbnail: 'file:///b.jpg', confidence: 'medium' });
    expect(list[0]).toMatchObject({ photoCount: 1, locality: null, hasCoords: false });

    await store.remove('c');
    expect((await store.list()).map((x) => x.id)).toEqual(['b', 'a']);
    expect(await store.get('c')).toBeNull();
    expect(removed).toEqual(['c']);
  });

  it('put with the same id updates one specimen (tests, final top, verdict)', async () => {
    const store = createHistoryStore(memoryKV());
    await store.put(rec('s', 5, 'Quartz'));
    const updated = rec('s', 5, 'Calcite', {
      photosOnlyTop: { id: 'quartz', name: 'Quartz', probability: 55 },
      tests: [{ test: 'acid', question: 'Fizz?', answer: 'Fizzes strongly' }],
    });
    await store.put(updated);
    await store.update('s', (r) => ({
      ...r,
      verdict: { verdict: 'corrected', labelId: 'aragonite', labelName: 'Aragonite', at: 9 },
    }));
    const list = await store.list();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      title: 'Calcite',
      testsUsed: 1,
      photosOnlyTop: 'Quartz',
      finalTop: 'Calcite',
      verdict: 'corrected',
      verdictLabel: 'Aragonite',
    });
    expect(await store.update('missing', (r) => r)).toBeNull();
  });

  it(`keeps at most ${MAX_RECORDS}, dropping the oldest`, async () => {
    const kv = memoryKV();
    const removed: string[] = [];
    const store = createHistoryStore(kv, (r) => {
      removed.push(r.id);
    });
    for (let i = 0; i < MAX_RECORDS + 2; i++) await store.put(rec(`r${i}`, i));
    expect(await store.list()).toHaveLength(MAX_RECORDS);
    expect(removed).toEqual(['r0', 'r1']);
    expect(kv.data.has('history:rec:r0')).toBe(false);
  });

  it('broken index is an empty list', async () => {
    const kv = memoryKV();
    await kv.setItem('history:index', '{not json');
    expect(await createHistoryStore(kv).list()).toEqual([]);
  });

  it('non-mineral summary', async () => {
    const store = createHistoryStore(memoryKV());
    const r = rec('x', 1);
    r.result = { ...r.result, is_mineral: false, candidates: [] };
    await store.put(r);
    expect((await store.list())[0]).toMatchObject({ isMineral: false, probability: null, finalTop: null });
  });

  it('newId is unique', () => {
    expect(newId(1, 0.1)).not.toEqual(newId(1, 0.2));
  });
});

describe('history migration v1 → v2', () => {
  it('migrates a v1 record', () => {
    const r = migrateRecord(V1_RECORD)!;
    expect(r.v).toBe(2);
    expect(r.result.candidates[0]).toMatchObject({ id: 'quartz', name: 'Quartz', probability: 85 });
    expect(r.result.confidence).toBe('high'); // derived from 85%
    expect(r.tests).toEqual([]);
    expect(r.photosOnlyTop).toEqual({ id: 'quartz', name: 'Quartz', probability: 85 });
    expect(r.verdict).toBeNull();
    expect(r.feedbackSent).toBe(false);
    expect(r.thumbnails).toEqual(['file:///old1_0.jpg']);
    expect(r.observations.streak).toBe('white/colorless'); // v1 Korean option → v2 string
  });

  it('rejects garbage', () => {
    expect(migrateRecord(null)).toBeNull();
    expect(migrateRecord({ id: 'x' })).toBeNull();
    expect(migrateRecord({ result: {} })).toBeNull();
  });

  it('migrates the stored notebook in place on first open, once', async () => {
    const kv = memoryKV();
    await kv.setItem('history:index', JSON.stringify([V1_SUMMARY, { id: 'gone', createdAt: 1 }]));
    await kv.setItem('history:rec:old1', JSON.stringify(V1_RECORD));
    await kv.setItem('history:rec:broken', '{oops');

    const store = createHistoryStore(kv);
    const list = await store.list();
    expect(list).toHaveLength(1); // the entry without a record is dropped
    expect(list[0]).toMatchObject({ id: 'old1', title: 'Quartz', testsUsed: 0, verdict: null, confidence: 'high' });
    expect(kv.data.get('history:schema')).toBe('2');
    expect(JSON.parse(kv.data.get('history:rec:old1')!).v).toBe(2);

    // New entries go alongside migrated ones; migration does not run again.
    await store.put(rec('new', 2000));
    const again = createHistoryStore(kv);
    expect((await again.list()).map((x) => x.id)).toEqual(['new', 'old1']);
  });
});

describe('observation display labels', () => {
  it('every contract option has a short label; the contract strings are unchanged', () => {
    for (const o of [...STREAK_OPTIONS, ...HARDNESS_OPTIONS]) expect(optionLabel(o).length).toBeLessThanOrEqual(o.length);
    expect(optionLabel('No reaction')).toBe('None');
    expect(optionLabel('Scratched by steel knife (3.5–5.5)')).toBe('Knife 3.5–5.5');
    expect(HARDNESS_OPTIONS[2]).toBe('Scratched by steel knife (3.5–5.5)');
    expect(optionLabel('something new')).toBe('something new');
  });
});

describe('verdict basis', () => {
  it('keeps a valid basis, drops an unknown one, and old records have none', () => {
    const base = { v: 2, id: 'b1', createdAt: 1, result: { is_mineral: true, candidates: [] } };
    const ok = migrateRecord({ ...base, verdict: { verdict: 'confirmed', labelId: 'quartz', labelName: 'Quartz', at: 1, basis: 'tests' } });
    expect(ok?.verdict?.basis).toBe('tests');
    const bad = migrateRecord({ ...base, verdict: { verdict: 'confirmed', labelId: 'quartz', labelName: 'Quartz', at: 1, basis: 'vibes' } });
    expect(bad?.verdict && 'basis' in bad.verdict).toBe(false);
    const old = migrateRecord({ ...base, verdict: { verdict: 'corrected', labelId: null, labelName: 'X', at: 1 } });
    expect(old?.verdict?.basis).toBeUndefined();
    expect(basisLabel(old?.verdict?.basis)).toBe('not recorded');
    expect(basisLabel('guess')).toBe('Just my guess (tentative)');
  });
});
