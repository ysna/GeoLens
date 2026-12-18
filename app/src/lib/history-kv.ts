import Storage from 'expo-sqlite/kv-store';

import type { KV } from './history-core';

/** Native: SQLite-backed key-value store. */
export const kv: KV = {
  getItem: (k) => Storage.getItem(k),
  setItem: (k, v) => Storage.setItem(k, v),
  removeItem: (k) => Storage.removeItem(k),
};
