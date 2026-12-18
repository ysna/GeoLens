import type { Env } from "./types";

/**
 * Per-IP request limiting, per endpoint scope ("identify", "feedback", "stats").
 * 1) If the wrangler.toml [[ratelimits]] binding (RATE_LIMITER) exists, use it: counted per Cloudflare
 *    location (colo), best effort.
 * 2) Otherwise a fixed 1-minute window counter in isolate memory: best effort, looser when several isolates
 *    run or restart.
 * For an exact global limit use a Durable Object or a Cloudflare WAF rate limiting rule.
 * IPs are only used as in-memory / rate-limiter keys; they are never stored.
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

export async function checkRateLimit(env: Env, ip: string, scope = "identify"): Promise<boolean> {
  const key = `${scope}:${ip}`;
  if (env.RATE_LIMITER) {
    try {
      const { success } = await env.RATE_LIMITER.limit({ key });
      return success;
    } catch {
      /* binding error: fall back to the in-memory limiter */
    }
  }
  const limit = Math.max(1, Number(env.RATE_LIMIT_PER_MIN) || 10);
  return memoryLimit(key, limit);
}
