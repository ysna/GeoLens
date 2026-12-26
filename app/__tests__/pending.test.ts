import { describe, expect, it, jest } from '@jest/globals';

import {
  createHistoryStore,
  memoryKV,
  migrateRecord,
  newPending,
  WAITING_RESULT,
  type HistoryRecord,
} from '../src/lib/history-core';
import { normalizeIdentifyResult } from '../src/lib/normalize';
import { notebookToCsv } from '../src/lib/notebook-csv';
import { EMPTY_OBSERVATIONS } from '../src/lib/observations';
import { createPendingSync, MAX_AUTO_ATTEMPTS, type SyncDeps } from '../src/lib/pending-core';
import type { ApiErrorCode } from '../src/lib/types';

const waiting = (id: string, createdAt: number, patch: Partial<HistoryRecord> = {}): HistoryRecord => ({
  v: 2,
  id,
  createdAt,
  updatedAt: createdAt,
  thumbnails: [],
  fieldPhotos: [`${id}_full_0.jpg`],
  observations: EMPTY_OBSERVATIONS,
  tests: [],
  photosOnlyTop: null,
  result: WAITING_RESULT,
  verdict: null,
  feedbackSent: false,
  pending: newPending(),
  ...patch,
});

const QUARTZ = normalizeIdentifyResult({ confidence: 'high', candidates: [{ id: 'quartz', name: 'Quartz', probability: 90 }] });
const fails = (code: ApiErrorCode) => async () => {
  throw { code, message: `failed: ${code}` };
};

async function setup(patch: Partial<SyncDeps> = {}, records = [waiting('a', 1), waiting('b', 2)]) {
  const store = createHistoryStore(memoryKV());
  for (const r of records) await store.put(r);
  const identify = jest.fn<SyncDeps['identify']>(async () => QUARTZ);
  const sync = createPendingSync({
    list: store.list,
    get: store.get,
    update: store.update,
    readPhotos: async (r) => r.fieldPhotos ?? [],
    identify,
    errorOf: (e) => e as { code: ApiErrorCode; message: string },
    reachable: async () => true,
    allowed: async () => true,
    ...patch,
  });
  return { store, sync, identify };
}

describe('specimens saved without signal', () => {
  it('survive a reload and are labelled as waiting', () => {
    const rec = waiting('a', 1, {
      pending: { attempts: 2, error: 'x', look: { color: 'red', luster: null }, hypothesis: { id: 'quartz', reason: null } },
    });
    expect(migrateRecord(JSON.parse(JSON.stringify(rec)))).toMatchObject(rec);
    expect(notebookToCsv([rec])).toContain('Not identified yet');
  });

  it('are identified oldest first and keep where and when they were found', async () => {
    const { store, sync, identify } = await setup({}, [waiting('b', 2), waiting('a', 1, { locality: 'Quartzsite' })]);
    expect((await store.list())[0]).toMatchObject({ title: 'Not identified yet', pending: true });
    expect(await sync.auto()).toBe('done');
    expect(identify.mock.calls.map((c) => c[0][0])).toEqual(['a_full_0.jpg', 'b_full_0.jpg']);
    const a = await store.get('a');
    expect(a).toMatchObject({ createdAt: 1, locality: 'Quartzsite', result: { candidates: [{ id: 'quartz' }] }, photosOnlyTop: { id: 'quartz' } });
    expect(a!.pending).toBeUndefined();
    expect(a!.fieldPhotos).toEqual(['a_full_0.jpg']);
    await sync.auto();
    expect(identify).toHaveBeenCalledTimes(2);
  });

  it('upload nothing without permission or a reachable server', async () => {
    const identify = jest.fn<SyncDeps['identify']>(async () => QUARTZ);
    expect(await (await setup({ identify, allowed: async () => false })).sync.auto()).toBe('not_allowed');
    expect(await (await setup({ identify, reachable: async () => false })).sync.auto()).toBe('offline');
    expect(identify).not.toHaveBeenCalled();
  });

  it('stop the round and do not count a try when the connection drops', async () => {
    const identify = jest.fn<SyncDeps['identify']>(fails('network'));
    const { store, sync } = await setup({ identify });
    expect(await sync.auto()).toBe('offline');
    expect(identify).toHaveBeenCalledTimes(1);
    expect((await store.get('a'))!.pending).toMatchObject({ attempts: 0, error: null });
  });

  it('stop automatic retries after repeated failures, but can still be retried by hand', async () => {
    const identify = jest.fn<SyncDeps['identify']>(fails('upstream'));
    const { store, sync } = await setup({ identify }, [waiting('a', 1)]);
    for (let i = 0; i < MAX_AUTO_ATTEMPTS + 2; i++) await sync.auto();
    expect(identify).toHaveBeenCalledTimes(MAX_AUTO_ATTEMPTS);
    expect((await store.get('a'))!.pending!.error).toBe('failed: upstream');
    identify.mockImplementation(async () => QUARTZ);
    expect(await sync.identifyNow('a')).toBe('done');
    expect((await store.get('a'))!.pending).toBeUndefined();
  });

  it('identify each specimen once when rounds overlap', async () => {
    const { sync, identify } = await setup();
    await Promise.all([sync.auto(), sync.auto(), sync.identifyNow('a')]);
    expect(identify).toHaveBeenCalledTimes(2);
  });

  it('report the hypothesis recorded before the answer', async () => {
    const onIdentified = jest.fn();
    const { sync } = await setup({ onIdentified }, [waiting('a', 1, { pending: newPending({ id: 'calcite', reason: 'fizzed' }) })]);
    await sync.auto();
    expect(onIdentified).toHaveBeenCalledWith(expect.objectContaining({ pending: expect.objectContaining({ hypothesis: { id: 'calcite', reason: 'fizzed' } }) }), QUARTZ);
  });

  it('keep every notebook entry when writes overlap', async () => {
    const kv = memoryKV();
    const slow = { ...kv, setItem: async (k: string, v: string) => { await new Promise((r) => setTimeout(r, 1)); await kv.setItem(k, v); } };
    const store = createHistoryStore(slow);
    await Promise.all(['a', 'b', 'c', 'd'].map((id, i) => store.put(waiting(id, i))));
    expect((await store.list()).map((s) => s.id)).toEqual(['d', 'c', 'b', 'a']);
  });
});
