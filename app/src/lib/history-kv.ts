import Storage from 'expo-sqlite/kv-store';

import type { KV } from './history-core';

/** 네이티브: SQLite 기반 key-value 저장소 */
export const kv: KV = {
  getItem: (k) => Storage.getItem(k),
  setItem: (k, v) => Storage.setItem(k, v),
  removeItem: (k) => Storage.removeItem(k),
};
