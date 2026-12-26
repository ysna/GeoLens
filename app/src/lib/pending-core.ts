/**
 * Identifies specimens saved without signal, one at a time (pure; storage and network are injected).
 *
 * Automatic rounds only run when photo identification is allowed and the server answers a small
 * request first. Failures that reached the service are counted, so a photo the server keeps
 * rejecting is not uploaded forever; the user can still retry it by hand.
 */
import { snapshot, snapshotTop3, type HistoryRecord, type HistorySummary } from './history-core';
import { topCandidate } from './specimen';
import type { ApiErrorCode, IdentifyResult, Observations, TestAnswer } from './types';

export const MAX_AUTO_ATTEMPTS = 3;

export type SyncOutcome = 'done' | 'offline' | 'not_allowed' | 'failed';

export type SyncDeps = {
  list(): Promise<HistorySummary[]>;
  get(id: string): Promise<HistoryRecord | null>;
  update(id: string, fn: (r: HistoryRecord) => HistoryRecord): Promise<HistoryRecord | null>;
  readPhotos(r: HistoryRecord): Promise<string[]>;
  identify(images: string[], obs: Observations, tests: TestAnswer[]): Promise<IdentifyResult>;
  errorOf(e: unknown): { code: ApiErrorCode; message: string };
  reachable(): Promise<boolean>;
  allowed(): Promise<boolean>;
  /** Called once with the record as it was while waiting and its new result. */
  onIdentified?(waiting: HistoryRecord, result: IdentifyResult): void;
};

export function createPendingSync(deps: SyncDeps) {
  let activeId: string | null = null;
  let tail: Promise<unknown> = Promise.resolve();
  let autoQueued = false;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  /** Identify one waiting specimen. */
  async function one(id: string, auto: boolean): Promise<{ outcome: SyncOutcome; stop: boolean }> {
    const rec = await deps.get(id);
    if (!rec?.pending || (auto && rec.pending.attempts >= MAX_AUTO_ATTEMPTS)) return { outcome: 'done', stop: false };
    activeId = id;
    emit();
    try {
      let images: string[];
      try {
        images = await deps.readPhotos(rec);
      } catch {
        await fail(id, "The saved photos couldn't be read.", MAX_AUTO_ATTEMPTS);
        return { outcome: 'failed', stop: false };
      }
      try {
        const result = await deps.identify(images, rec.observations, rec.tests);
        const saved = await deps.update(id, (r) => {
          const { pending: _done, ...rest } = r;
          return {
            ...rest,
            result,
            photosOnlyTop: snapshot(topCandidate(result)),
            photosOnlyTop3: snapshotTop3(result),
          };
        });
        if (saved) deps.onIdentified?.(rec, result);
        return { outcome: 'done', stop: false };
      } catch (e) {
        const { code, message } = deps.errorOf(e);
        if (code === 'network') return { outcome: 'offline', stop: true };
        // Too many requests is about the moment, not this specimen: try again in a later round.
        await fail(id, message, code === 'rate_limited' ? 0 : 1);
        return { outcome: 'failed', stop: ['rate_limited', 'timeout', 'unauthorized', 'config'].includes(code) };
      }
    } finally {
      activeId = null;
      emit();
    }
  }

  const fail = (id: string, error: string, add: number) =>
    deps.update(id, (r) => (r.pending ? { ...r, pending: { ...r.pending, error, attempts: r.pending.attempts + add } } : r));

  function queue<T>(fn: () => Promise<T>): Promise<T> {
    const run = tail.then(fn, fn);
    tail = run.catch(() => undefined);
    return run;
  }

  return {
    /** The specimen being identified right now. */
    activeId: () => activeId,
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    /** "Identify now". The caller has already asked for permission. */
    identifyNow: (id: string): Promise<SyncOutcome> => queue(async () => (await one(id, false)).outcome),
    /** Try everything that waits. Cheap when nothing does; a second call while one is queued is ignored. */
    async auto(): Promise<SyncOutcome> {
      if (autoQueued) return 'done';
      autoQueued = true;
      try {
        return await queue(async () => {
          const waiting = (await deps.list()).filter((s) => s.pending).reverse(); // oldest first
          const ready: string[] = [];
          for (const s of waiting) {
            const r = await deps.get(s.id);
            if (r?.pending && r.pending.attempts < MAX_AUTO_ATTEMPTS) ready.push(s.id);
          }
          if (!ready.length) return 'done';
          if (!(await deps.allowed())) return 'not_allowed';
          if (!(await deps.reachable())) return 'offline';
          let last: SyncOutcome = 'done';
          for (const id of ready) {
            const { outcome, stop } = await one(id, true);
            last = outcome;
            if (stop) break;
          }
          return last;
        });
      } finally {
        autoQueued = false;
      }
    },
  };
}
