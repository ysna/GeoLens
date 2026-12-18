import type { IdentifyResult, Observations } from './types';

/** 기록 저장소의 순수 로직. 실제 저장 백엔드(KV)는 주입받는다 → 테스트 가능. */

export type HistoryRecord = {
  id: string;
  createdAt: number; // epoch ms
  thumbnails: string[]; // file:// 또는 data: URI
  observations: Observations;
  result: IdentifyResult;
};

export type HistorySummary = Pick<HistoryRecord, 'id' | 'createdAt'> & {
  thumbnail: string | null;
  title: string;
  probability: number | null;
  isMineral: boolean;
};

export interface KV {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const MAX_RECORDS = 200;
const INDEX_KEY = 'history:index';
const recordKey = (id: string) => `history:rec:${id}`;

export function summarize(r: HistoryRecord): HistorySummary {
  const top = r.result.candidates[0];
  return {
    id: r.id,
    createdAt: r.createdAt,
    thumbnail: r.thumbnails[0] ?? null,
    title: !r.result.is_mineral ? '광물이 아닌 것 같아요' : top ? top.name_ko : '판별 불가',
    probability: top ? top.probability : null,
    isMineral: r.result.is_mineral,
  };
}

export function newId(now = Date.now(), rand = Math.random()): string {
  return `${now.toString(36)}-${Math.floor(rand * 1e8).toString(36)}`;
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
  async function list(): Promise<HistorySummary[]> {
    return parseIndex(await kv.getItem(INDEX_KEY)).sort((a, b) => b.createdAt - a.createdAt);
  }

  async function get(id: string): Promise<HistoryRecord | null> {
    const raw = await kv.getItem(recordKey(id));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as HistoryRecord;
    } catch {
      return null;
    }
  }

  async function remove(id: string): Promise<void> {
    const rec = await get(id);
    await kv.removeItem(recordKey(id));
    const idx = (await list()).filter((s) => s.id !== id);
    await kv.setItem(INDEX_KEY, JSON.stringify(idx));
    if (rec && onRemove) await onRemove(rec);
  }

  async function add(rec: HistoryRecord): Promise<void> {
    await kv.setItem(recordKey(rec.id), JSON.stringify(rec));
    const idx = [summarize(rec), ...(await list()).filter((s) => s.id !== rec.id)];
    const keep = idx.slice(0, MAX_RECORDS);
    const drop = idx.slice(MAX_RECORDS);
    await kv.setItem(INDEX_KEY, JSON.stringify(keep));
    for (const d of drop) {
      const old = await get(d.id);
      await kv.removeItem(recordKey(d.id));
      if (old && onRemove) await onRemove(old);
    }
  }

  async function clear(): Promise<void> {
    for (const s of await list()) await remove(s.id);
    await kv.removeItem(INDEX_KEY);
  }

  return { list, get, add, remove, clear };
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
