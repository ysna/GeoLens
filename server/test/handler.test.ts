import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildRequestBody, extractToolInput } from "../src/anthropic";
import { handle } from "../src/index";
import { _resetMemoryLimiter } from "../src/ratelimit";
import type { Env } from "../src/types";
import { anthropicOk, fakeJpegB64, sampleToolInput } from "./helpers";

const env: Env = { ANTHROPIC_API_KEY: "test-key-not-real", APP_KEY: "secret", RATE_LIMIT_PER_MIN: "100" };
const body = (extra: Record<string, unknown> = {}) => JSON.stringify({ images: [fakeJpegB64()], observations: { magnetic: "반응 없음" }, ...extra });
const req = (b = body(), headers: Record<string, string> = {}, path = "/identify", method = "POST") =>
  new Request(`https://w.example${path}`, {
    method,
    headers: { "content-type": "application/json", "x-app-key": "secret", "cf-connecting-ip": "1.2.3.4", ...headers },
    body: method === "POST" ? b : undefined,
  });
const noSleep = async () => {};

beforeEach(() => _resetMemoryLimiter());

describe("POST /identify", () => {
  it("calls Anthropic with images + tool, returns normalized JSON", async () => {
    const fetchImpl = vi.fn(async () => anthropicOk({ ...sampleToolInput, candidates: [...sampleToolInput.candidates, { ...sampleToolInput.candidates[0], id: "x", name_ko: "방해석", probability: 140 }] }));
    const res = await handle(req(), env, { fetchImpl, sleep: noSleep });
    expect(res.status).toBe(200);
    const json = (await res.json()) as any;
    expect(json.candidates[0].name_ko).toBe("방해석");
    expect(json.candidates.reduce((a: number, c: any) => a + c.probability, 0)).toBeLessThanOrEqual(100);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    const h = init.headers as Record<string, string>;
    expect(h["x-api-key"]).toBe("test-key-not-real");
    expect(h["anthropic-version"]).toBe("2023-06-01");
    const sent = JSON.parse(init.body as string);
    expect(sent.model).toBe("claude-sonnet-5-5");
    expect(sent.tools[0].name).toBe("report_identification");
    expect(sent.tools[0].strict).toBe(true);
    expect(sent.messages[0].content[0]).toMatchObject({ type: "image", source: { type: "base64", media_type: "image/jpeg" } });
    expect(sent.messages[0].content.at(-1).text).toContain("자성: 반응 없음");
  });

  it("401 without / with wrong app key, and when APP_KEY unset", async () => {
    const f = vi.fn();
    for (const r of [req(body(), { "x-app-key": "" }), req(body(), { "x-app-key": "nope" })]) {
      const res = await handle(r, env, { fetchImpl: f });
      expect(res.status).toBe(401);
      expect(((await res.json()) as any).error.code).toBe("unauthorized");
    }
    expect((await handle(req(), { ...env, APP_KEY: undefined }, { fetchImpl: f })).status).toBe(401);
    expect(f).not.toHaveBeenCalled();
  });

  it("400 with Korean message for bad input", async () => {
    const res = await handle(req(JSON.stringify({ images: [] })), env, { fetchImpl: vi.fn() });
    expect(res.status).toBe(400);
    const j = (await res.json()) as any;
    expect(j).toEqual({ error: { code: "bad_request", message: expect.stringMatching(/사진/) } });
  });

  it("429 after per-IP limit (in-memory fallback)", async () => {
    const fetchImpl = vi.fn(async () => anthropicOk(sampleToolInput));
    const e = { ...env, RATE_LIMIT_PER_MIN: "2" };
    expect((await handle(req(), e, { fetchImpl })).status).toBe(200);
    expect((await handle(req(), e, { fetchImpl })).status).toBe(200);
    const res = await handle(req(), e, { fetchImpl });
    expect(res.status).toBe(429);
    expect(((await res.json()) as any).error.code).toBe("rate_limited");
    // 다른 IP 는 통과
    expect((await handle(req(body(), { "cf-connecting-ip": "9.9.9.9" }), e, { fetchImpl })).status).toBe(200);
  });

  it("uses the Cloudflare rate limit binding when present", async () => {
    const limiter = { limit: vi.fn(async () => ({ success: false })) };
    const res = await handle(req(), { ...env, RATE_LIMITER: limiter }, { fetchImpl: vi.fn() });
    expect(res.status).toBe(429);
    expect(limiter.limit).toHaveBeenCalledWith({ key: "identify:1.2.3.4" });
  });

  it("502 upstream on Anthropic 400/401 without retry", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 401 }));
    const res = await handle(req(), env, { fetchImpl, sleep: noSleep });
    expect(res.status).toBe(502);
    expect(((await res.json()) as any).error.code).toBe("upstream");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("retries once on 529/5xx then succeeds", async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(new Response("overloaded", { status: 529 }))
      .mockResolvedValueOnce(anthropicOk(sampleToolInput));
    const res = await handle(req(), env, { fetchImpl, sleep: noSleep });
    expect(res.status).toBe(200);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("retries once when the model did not call the tool", async () => {
    const noTool = new Response(JSON.stringify({ content: [{ type: "text", text: "음..." }], stop_reason: "end_turn" }), { status: 200 });
    const fetchImpl = vi.fn().mockResolvedValueOnce(noTool).mockResolvedValueOnce(anthropicOk(sampleToolInput));
    const res = await handle(req(), env, { fetchImpl, sleep: noSleep });
    expect(res.status).toBe(200);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("maps refusal to 502 upstream", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ content: [], stop_reason: "refusal" }), { status: 200 }));
    const res = await handle(req(), env, { fetchImpl, sleep: noSleep });
    expect(res.status).toBe(502);
  });

  it("maps timeout (abort) to 502 with Korean message", async () => {
    const fetchImpl = vi.fn((_u: string, init: RequestInit) =>
      new Promise<Response>((_, rej) => init.signal!.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" })))),
    );
    const res = await handle(req(), { ...env, TIMEOUT_MS: "5000" }, { fetchImpl: fetchImpl as any, sleep: noSleep });
    expect(res.status).toBe(502);
    expect(((await res.json()) as any).error.message).toMatch(/시간/);
  }, 10_000);

  it("CORS preflight, /health, 404, 405", async () => {
    const pre = await handle(req(undefined, { origin: "https://a.com" }, "/identify", "OPTIONS"), env);
    expect(pre.status).toBe(204);
    expect(pre.headers.get("access-control-allow-headers")).toContain("x-app-key");
    expect((await handle(req(undefined, {}, "/health", "GET"), env)).status).toBe(200);
    expect((await handle(req(undefined, {}, "/nope", "GET"), env)).status).toBe(404);
    expect((await handle(req(undefined, {}, "/identify", "GET"), env)).status).toBe(405);
    const restricted = await handle(req(undefined, { origin: "https://evil.com" }, "/health", "GET"), { ...env, ALLOWED_ORIGINS: "https://a.com" });
    expect(restricted.headers.get("access-control-allow-origin")).toBeNull();
  });
});

describe("anthropic request building", () => {
  const input = { images: [{ data: "AAAA", mediaType: "image/jpeg" as const, bytes: 3 }], observations: { streak: null, hardness: null, magnetic: null, weight: null, acid: null, memo: null } };
  it("uses MODEL env, effort, fallbacks only for supported models", () => {
    const a = buildRequestBody({ MODEL: "claude-haiku-5-5", EFFORT: "low" }, input, []);
    expect(a.body.model).toBe("claude-haiku-5-5");
    expect(a.body.output_config).toEqual({ effort: "low" });
    expect(a.useFallbacks).toBe(false);
    const b = buildRequestBody({}, input, [{ id: "quartz", ko: "석영", en: "Quartz" }]);
    expect(b.useFallbacks).toBe(true);
    expect(b.body.fallbacks).toBe("default");
    expect((b.body.system as any)[0].text).toContain("quartz|석영|Quartz");
    expect(b.body.tool_choice).toEqual({ type: "auto", disable_parallel_tool_use: true });
  });
  it("extractToolInput falls back to JSON in text", () => {
    expect(extractToolInput({ content: [{ type: "text", text: 'x {"candidates": [], "is_mineral": false} y' }] })).toEqual({ candidates: [], is_mineral: false });
    expect(extractToolInput({ content: [{ type: "text", text: "no json" }] })).toBeNull();
  });
});
