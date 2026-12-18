import type { KV } from './history-core';

/** 웹(개발 확인용): localStorage. expo-sqlite 웹 버전은 wasm·COOP 헤더가 필요해 사용하지 않음 */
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
