import { identifyWithClaude, type CallOptions } from "./anthropic";
import { ApiError, errorBody } from "./errors";
import { MAX_FEEDBACK_BYTES, computeStats, insertFeedback, validateFeedback } from "./feedback";
import { MINERAL_INDEX, buildLookup } from "./mineralIndex";
import { normalizeResponse } from "./normalize";
import { checkRateLimit } from "./ratelimit";
import { usedTests } from "./tests";
import type { Env } from "./types";
import { parseRequest, readJson } from "./validate";

const lookup = buildLookup(MINERAL_INDEX);

const ROUTES: Record<string, string> = { "/identify": "POST", "/feedback": "POST", "/stats": "GET", "/health": "GET" };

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

/** Constant-time comparison that does not leak the length. */
function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

function requireAppKey(req: Request, env: Env) {
  const appKey = env.APP_KEY;
  const given = req.headers.get("x-app-key") ?? "";
  if (!appKey || !given || !safeEqual(given, appKey)) {
    throw new ApiError("unauthorized", "App authentication failed. Please update the app to the latest version.", 401,
      appKey ? "bad app key" : "APP_KEY not configured");
  }
}

async function requireRateLimit(req: Request, env: Env, scope: string) {
  // The IP is used only as a rate-limit key and is never stored.
  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await checkRateLimit(env, ip, scope))) {
    throw new ApiError("rate_limited", "Too many requests. Please wait about a minute and try again.");
  }
}

function requireDb(env: Env): D1Database {
  if (!env.DB) throw new ApiError("upstream", "Feedback storage is not available on this server.", 502, "DB binding missing");
  return env.DB;
}

export async function handle(req: Request, env: Env, opts: CallOptions = {}): Promise<Response> {
  const cors = corsHeaders(req, env);
  const url = new URL(req.url);
  try {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const method = ROUTES[url.pathname];
    if (!method) throw new ApiError("bad_request", "Not found.", 404);
    if (req.method !== method) throw new ApiError("bad_request", `Only ${method} is supported here.`, 405);

    switch (url.pathname) {
      case "/health":
        return json({ ok: true, minerals: lookup.size, feedback: Boolean(env.DB) }, 200, cors);

      case "/stats": {
        await requireRateLimit(req, env, "stats");
        const stats = await computeStats(requireDb(env));
        return json(stats, 200, { ...cors, "cache-control": "public, max-age=300" });
      }

      case "/feedback": {
        requireAppKey(req, env);
        await requireRateLimit(req, env, "feedback");
        const db = requireDb(env);
        const rec = validateFeedback(await readJson(req, MAX_FEEDBACK_BYTES));
        try {
          await insertFeedback(db, rec);
        } catch (e) {
          throw new ApiError("upstream", "Could not save feedback. Please try again later.", 502, `d1 insert: ${String(e)}`);
        }
        return json({ ok: true }, 200, cors);
      }

      default: {
        // /identify
        requireAppKey(req, env);
        await requireRateLimit(req, env, "identify");
        const input = await parseRequest(req);
        const raw = await identifyWithClaude(env, input, { index: MINERAL_INDEX, ...opts });
        const result = normalizeResponse(raw, {
          lookup,
          imageCount: input.images.length,
          usedTests: usedTests(input.observations, input.tests),
        });
        return json(result, 200, cors);
      }
    }
  } catch (e) {
    const err = e instanceof ApiError ? e : new ApiError("upstream", "Internal server error. Please try again in a moment.", 502, String(e));
    if (err.status >= 500 || err.detail) {
      console.warn(JSON.stringify({ evt: "error", path: url.pathname, code: err.code, status: err.status, detail: err.detail }));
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
