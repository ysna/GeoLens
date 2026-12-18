import type { KV } from './history-core';

/** Web (dev preview only): localStorage. expo-sqlite on web needs wasm + COOP headers, so it is not used. */
export const kv: KV = {
  async getItem(k) {
    return globalThis.localStorage?.getItem(k) ?? null;
  },
  async setItem(k, v) {
    globalThis.localStorage?.setItem(k, v);
  },
  async removeItem(k) {
    globalThis.localStorage?.removeItem(k);
  },
};
