import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { feedbackFromRecord } from '../src/lib/feedback';
import { isSampleRecord, migrateRecord, summarize, type HistoryRecord } from '../src/lib/history-core';
import { notebookToCsv } from '../src/lib/notebook-csv';
import { EMPTY_OBSERVATIONS } from '../src/lib/observations';
import { isPhotoLicense } from '../src/lib/photos';
import {
  SAMPLE_LABEL,
  SAMPLE_PHOTO_CREDITS,
  SAMPLE_PHOTO_MODULES,
  SAMPLE_PHOTO_SIZES,
  SAMPLE_PHOTOS_ARE_ILLUSTRATIONS,
  sampleCreditLine,
  SAMPLE_RESPONSES,
  sampleIdentify,
  sampleResult,
  sampleStep,
} from '../src/lib/sample';
import { answerTest, applyResult, EMPTY_SPECIMEN } from '../src/lib/specimen';
import { settings } from '../src/lib/use-settings';
import { saveVerdict } from '../src/lib/verdict';

// One in-memory store for notebook, settings and study data; api.sendFeedback is a spy.
jest.mock('../src/lib/history-kv', () => {
  const { memoryKV } = jest.requireActual<typeof import('../src/lib/history-core')>('../src/lib/history-core');
  return { kv: memoryKV() };
});
jest.mock('../src/lib/history', () => {
  const core = jest.requireActual<typeof import('../src/lib/history-core')>('../src/lib/history-core');
  const { kv } = jest.requireMock<{ kv: import('../src/lib/history-core').KV }>('../src/lib/history-kv');
  return { history: core.createHistoryStore(kv), newId: core.newId, snapshot: core.snapshot, snapshotTop3: core.snapshotTop3 };
});
jest.mock('../src/lib/api', () => ({ sendFeedback: jest.fn(), identify: jest.fn() }));

const acid = (answer: string) => ({ test: 'acid', question: SAMPLE_RESPONSES.photoOnly.next_test.question, answer });
const hard = (answer: string) => ({ test: 'hardness', question: SAMPLE_RESPONSES.noFizz.next_test.question, answer });

describe('sample canned responder', () => {
  it('starts photo-only: Quartz 60, Calcite 30, Halite 10, medium, vinegar test next', () => {
    const r = sampleResult([]);
    expect(r.candidates.map((c) => [c.id, c.probability])).toEqual([
      ['quartz', 60],
      ['calcite', 30],
      ['halite', 10],
    ]);
    expect(r.confidence).toBe('medium');
    expect(r.next_test?.test).toBe('acid');
    expect(r.next_test?.options).toEqual(['It fizzes', 'No fizz']);
  });

  it('fizz → calcite, high confidence, no more tests', () => {
    const r = sampleResult([acid('It fizzes')]);
    expect(r.candidates[0].id).toBe(SAMPLE_LABEL.id);
    expect(r.confidence).toBe('high');
    expect(r.next_test).toBeNull();
  });

  it('no fizz → quartz stays, medium, then a steel-nail hardness test', () => {
    expect(sampleStep([acid('No fizz')])).toBe('noFizz');
    const r = sampleResult([acid('No fizz')]);
    expect(r.candidates[0].id).toBe('quartz');
    expect(r.confidence).toBe('medium');
    expect(r.next_test?.test).toBe('hardness');
    expect(sampleResult([acid('No fizz'), hard('Not scratched')]).candidates[0].id).toBe('quartz');
    expect(sampleResult([acid('No fizz'), hard('Scratched by a steel nail')]).candidates[0].id).toBe('halite');
  });

  it('every canned response is a valid contract reply (scores ≤ 100, next test never repeats)', () => {
    for (const tests of [[], [acid('It fizzes')], [acid('No fizz')], [acid('No fizz'), hard('Not scratched')], [acid('No fizz'), hard('Scratched by a steel nail')]]) {
      const r = sampleResult(tests);
      expect(r.is_mineral).toBe(true);
      expect(r.candidates).toHaveLength(3);
      expect(r.candidates.reduce((s, c) => s + c.probability, 0)).toBeLessThanOrEqual(100);
      if (r.next_test) expect(tests.map((t) => t.test)).not.toContain(r.next_test.test);
    }
  });

  it('runs the real test loop and never touches the network', async () => {
    const fetchSpy = jest.fn();
    const g = globalThis as { fetch?: unknown };
    const saved = g.fetch;
    g.fetch = fetchSpy;
    try {
      const first = await sampleIdentify([], EMPTY_OBSERVATIONS, [], undefined, 0);
      let s = applyResult(EMPTY_SPECIMEN, first);
      s = answerTest(s, first.next_test!, 'It fizzes');
      s = applyResult(s, await sampleIdentify([], EMPTY_OBSERVATIONS, s.tests, undefined, 0));
      expect(s.photosOnly?.candidates[0].name).toBe('Quartz');
      expect(s.current?.candidates[0].name).toBe('Calcite');
    } finally {
      g.fetch = saved;
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('can be cancelled', async () => {
    const c = new AbortController();
    const p = sampleIdentify([], EMPTY_OBSERVATIONS, [], c.signal, 50);
    c.abort();
    await expect(p).rejects.toThrow('cancelled');
  });

  it('ships two real, credited sample photos with their sizes', () => {
    expect(SAMPLE_PHOTO_MODULES).toHaveLength(2);
    expect(SAMPLE_PHOTO_SIZES).toHaveLength(2);
    expect(SAMPLE_PHOTOS_ARE_ILLUSTRATIONS).toBe(false);
    expect(SAMPLE_PHOTO_CREDITS).toHaveLength(2);
    for (const c of SAMPLE_PHOTO_CREDITS) {
      expect(c.author).toBeTruthy();
      expect(isPhotoLicense(c.license)).toBe(true);
      expect(c.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(sampleCreditLine(c)).toBe(`Photo: ${c.author}, ${c.license}, Wikimedia Commons`);
    }
  });
});

function sampleRecord(patch: Partial<HistoryRecord> = {}): HistoryRecord {
  const result = sampleResult([acid('It fizzes')]);
  return {
    v: 2,
    id: 'sample-1',
    createdAt: 1,
    updatedAt: 1,
    thumbnails: [],
    observations: EMPTY_OBSERVATIONS,
    tests: [acid('It fizzes')],
    photosOnlyTop: { id: 'quartz', name: 'Quartz', probability: 60 },
    result,
    verdict: { verdict: 'confirmed', labelId: 'calcite', labelName: 'Calcite', at: 2, basis: 'label' },
    feedbackSent: false,
    sample: true,
    ...patch,
  };
}

describe('sample records stay out of feedback, export and studies', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('are flagged, and the flag survives storage', () => {
    const rec = sampleRecord();
    expect(isSampleRecord(rec)).toBe(true);
    expect(summarize(rec).sample).toBe(true);
    expect(migrateRecord(JSON.parse(JSON.stringify(rec)))?.sample).toBe(true);
    const { sample: _s, ...real } = rec;
    expect(isSampleRecord(real)).toBe(false);
    expect(summarize(real).sample).toBeUndefined();
  });

  it('never produce a feedback payload', () => {
    expect(feedbackFromRecord(sampleRecord(), '1.0.0')).toBeNull();
    const { sample: _s, ...real } = sampleRecord();
    expect(feedbackFromRecord(real, '1.0.0')).not.toBeNull();
  });

  it('are left out of the notebook CSV', () => {
    const { sample: _s, ...real } = sampleRecord({ id: 'real', createdAt: 5 });
    const csv = notebookToCsv([sampleRecord(), real]).trim().split('\n');
    expect(csv).toHaveLength(2); // header + the real specimen only
  });

  it('saveVerdict sends nothing for a sample even with accuracy sharing on, and writes no study data', async () => {
    const { history } = jest.requireMock<{ history: ReturnType<typeof import('../src/lib/history-core').createHistoryStore> }>('../src/lib/history');
    const api = jest.requireMock<{ sendFeedback: jest.Mock }>('../src/lib/api');
    const { kv } = jest.requireMock<{ kv: import('../src/lib/history-core').KV }>('../src/lib/history-kv');
    await settings.set({ shareAccuracy: true });

    await history.put(sampleRecord({ verdict: null }));
    const saved = await saveVerdict('sample-1', { verdict: 'confirmed', labelId: 'calcite', labelName: 'Calcite', basis: 'label' });
    expect(saved?.verdict?.basis).toBe('label');
    expect(saved?.feedbackSent).toBe(false);
    expect(api.sendFeedback).not.toHaveBeenCalled();

    // A real specimen with the same answers is sent — so the exclusion is the sample flag.
    const { sample: _s, ...real } = sampleRecord({ id: 'real-1', verdict: null });
    await history.put(real);
    await saveVerdict('real-1', { verdict: 'confirmed', labelId: 'calcite', labelName: 'Calcite', basis: 'label' });
    expect(api.sendFeedback).toHaveBeenCalledTimes(1);

    // The Accuracy Lab keeps its own document; the sample flow never creates it.
    expect(await kv.getItem('study:data')).toBeNull();
  });
});
