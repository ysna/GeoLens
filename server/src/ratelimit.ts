import type { Env } from "./types";

/**
 * IP당 요청 제한.
 * 1) wrangler.toml 의 [[ratelimits]] 바인딩(RATE_LIMITER)이 있으면 그것을 사용 — Cloudflare 위치(colo)별 카운트, 최선노력.
 * 2) 없으면 isolate 메모리의 고정 창(1분) 카운터 — isolate 가 여러 개/재시작되면 느슨해지는 최선노력 제한.
 * 정확한 전역 제한이 필요하면 Durable Object 나 Cloudflare WAF Rate Limiting 규칙을 쓰세요.
 */
const WINDOW_MS = 60_000;
const memory = new Map<string, { start: number; count: number }>();

export function memoryLimit(key: string, limit: number, now = Date.now()): boolean {
  const e = memory.get(key);
  if (!e || now - e.start >= WINDOW_MS) {
    memory.set(key, { start: now, count: 1 });
    if (memory.size > 5_000) {
      for (const [k, v] of memory) if (now - v.start >= WINDOW_MS) memory.delete(k);
    }
    return true;
  }
  e.count++;
  return e.count <= limit;
}

export function _resetMemoryLimiter() {
  memory.clear();
}

export async function checkRateLimit(env: Env, ip: string): Promise<boolean> {
  if (env.RATE_LIMITER) {
    try {
      const { success } = await env.RATE_LIMITER.limit({ key: `identify:${ip}` });
      return success;
    } catch {
      /* 바인딩 오류 시 메모리 방식으로 */
    }
  }
  const limit = Math.max(1, Number(env.RATE_LIMIT_PER_MIN) || 10);
  return memoryLimit(ip, limit);
}
