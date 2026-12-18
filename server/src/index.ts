import { identifyWithClaude, type CallOptions } from "./anthropic";
import { ApiError, errorBody } from "./errors";
import { MINERAL_INDEX, buildLookup } from "./mineralIndex";
import { normalizeResponse } from "./normalize";
import { checkRateLimit } from "./ratelimit";
import type { Env } from "./types";
import { parseRequest } from "./validate";

const lookup = buildLookup(MINERAL_INDEX);

function corsHeaders(req: Request, env: Env): Record<string, string> {
  const allowed = (env.ALLOWED_ORIGINS ?? "*").split(",").map((s) => s.trim()).filter(Boolean);
  const origin = req.headers.get("origin");
  let allow = "";
  if (allowed.includes("*")) allow = "*";
  else if (origin && allowed.includes(origin)) allow = origin;
  const h: Record<string, string> = {
    "access-control-allow-methods": "POST, GET, OPTIONS",
    "access-control-allow-headers": "content-type, x-app-key",
    "access-control-max-age": "86400",
    vary: "origin",
  };
  if (allow) h["access-control-allow-origin"] = allow;
  return h;
}

function json(data: unknown, status: number, extra: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}

/** 길이 노출 없는 상수 시간 비교 */
function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export async function handle(req: Request, env: Env, opts: CallOptions = {}): Promise<Response> {
  const cors = corsHeaders(req, env);
  const url = new URL(req.url);
  try {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (url.pathname === "/health" && req.method === "GET") {
      return json({ ok: true, minerals: lookup.size }, 200, cors);
    }
    if (url.pathname !== "/identify") throw new ApiError("bad_request", "존재하지 않는 주소입니다.", 404);
    if (req.method !== "POST") throw new ApiError("bad_request", "POST 요청만 지원합니다.", 405);

    const appKey = env.APP_KEY;
    const given = req.headers.get("x-app-key") ?? "";
    if (!appKey || !given || !safeEqual(given, appKey)) {
      throw new ApiError("unauthorized", "앱 인증에 실패했습니다. 앱을 최신 버전으로 업데이트해 주세요.", 401,
        appKey ? "bad app key" : "APP_KEY not configured");
    }

    const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    if (!(await checkRateLimit(env, ip))) {
      throw new ApiError("rate_limited", "요청이 너무 잦습니다. 1분 정도 후에 다시 시도해 주세요.");
    }

    const input = await parseRequest(req);
    const raw = await identifyWithClaude(env, input, { index: MINERAL_INDEX, ...opts });
    return json(normalizeResponse(raw, lookup), 200, cors);
  } catch (e) {
    const err = e instanceof ApiError ? e : new ApiError("upstream", "서버 내부 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.", 502, String(e));
    if (err.status >= 500 || err.detail) {
      console.warn(JSON.stringify({ evt: "error", code: err.code, status: err.status, detail: err.detail }));
    }
    const extra = err.code === "rate_limited" ? { ...cors, "retry-after": "60" } : cors;
    return json(errorBody(err), err.status, extra);
  }
}

export default {
  fetch(req: Request, env: Env): Promise<Response> {
    return handle(req, env);
  },
} satisfies ExportedHandler<Env>;
