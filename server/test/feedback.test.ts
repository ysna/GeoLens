import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../src/errors";
import { validateFeedback } from "../src/feedback";
import { handle } from "../src/index";
import { _resetMemoryLimiter } from "../src/ratelimit";
import type { Env } from "../src/types";
import { mockD1 } from "./helpers";

const good = {
  app_version: "1.0.0", photos_only_top: "quartz", final_top: "calcite", final_confidence: "medium",
  tests_used: ["streak", "acid"], user_label: "calcite", user_verdict: "confirmed",
};

function expectBad(b: unknown, re?: RegExp) {
  try {
    validateFeedback(b);
  } catch (e) {
    expect(e).toBeInstanceOf(ApiError);
    expect((e as ApiError).status).toBe(400);
    if (re) expect((e as ApiError).message).toMatch(re);
    return;
  }
  throw new Error(`expected 400 for ${JSON.stringify(b)}`);
}

describe("validateFeedback", () => {
  it("accepts the contract example and fills user_label on confirmed", () => {
    expect(validateFeedback(good)).toEqual(good);
    expect(validateFeedback({ ...good, user_label: null }).user_label).toBe("calcite");
    expect(validateFeedback({ ...good, tests_used: ["streak", "streak"] }).tests_used).toEqual(["streak"]);
    expect(validateFeedback({ ...good, tests_used: undefined, final_confidence: null }).tests_used).toEqual([]);
    expect(validateFeedback({ ...good, user_verdict: "unsure", user_label: null, final_top: null }).user_verdict).toBe("unsure");
  });
  it("rejects unknown fields (no free text, images or device ids)", () => {
    expectBad({ ...good, image: "AAAA" }, /Unknown field/);
    expectBad({ ...good, device_id: "x" }, /Unknown field/);
    expectBad(null);
    expectBad([good]);
  });
  it("rejects non-slug ids and over-long ids", () => {
    expectBad({ ...good, final_top: "Calcite" }, /final_top/);
    expectBad({ ...good, photos_only_top: "quartz crystal" }, /photos_only_top/);
    expectBad({ ...good, user_label: "a".repeat(65), user_verdict: "corrected" }, /user_label/);
    expectBad({ ...good, final_top: 5 });
    expect(validateFeedback({ ...good, final_top: "a".repeat(64), user_label: null }).final_top).toHaveLength(64);
  });
  it("rejects bad enums, versions and tests_used", () => {
    expectBad({ ...good, final_confidence: "certain" }, /final_confidence/);
    expectBad({ ...good, user_verdict: "yes" }, /user_verdict/);
    expectBad({ ...good, user_verdict: undefined }, /user_verdict/);
    expectBad({ ...good, app_version: "" }, /app_version/);
    expectBad({ ...good, app_version: "1.0.0 hello world!!" }, /app_version/);
    expectBad({ ...good, tests_used: "streak" }, /array/);
    expect(validateFeedback({ ...good, tests_used: ["taste", "magnet", "streak"] }).tests_used).toEqual(["magnetic", "streak"]);
    expectBad({ ...good, tests_used: Array(11).fill("streak") }, /at most 10/);
  });
  it("rejects inconsistent verdicts", () => {
    expectBad({ ...good, user_label: "quartz" }, /equal final_top/);
    expectBad({ ...good, final_top: null, user_label: null }, /needs final_top/);
    expectBad({ ...good, user_verdict: "corrected", user_label: "calcite" }, /differ/);
  });
});

describe("POST /feedback and GET /stats (mock D1)", () => {
  let d1: ReturnType<typeof mockD1>;
  let env: Env;
  const post = (b: unknown, headers: Record<string, string> = {}) =>
    handle(
      new Request("https://w.example/feedback", {
        method: "POST",
        headers: { "content-type": "application/json", "x-app-key": "secret", "cf-connecting-ip": "5.6.7.8", ...headers },
        body: typeof b === "string" ? b : JSON.stringify(b),
      }),
      env,
    );
  const stats = async () => {
    const res = await handle(new Request("https://w.example/stats", { headers: { "cf-connecting-ip": "5.6.7.8" } }), env);
    expect(res.status).toBe(200);
    return (await res.json()) as any;
  };

  beforeEach(() => {
    _resetMemoryLimiter();
    d1 = mockD1();
    env = { APP_KEY: "secret", RATE_LIMIT_PER_MIN: "100", DB: d1.db };
  });

  it("stores only ids/enums/day (no IP) and returns ok", async () => {
    const res = await post(good);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const rows = d1.raw.prepare("SELECT * FROM feedback").all();
    expect(rows).toHaveLength(1);
    const row = { ...rows[0] };
    expect(row).toMatchObject({ app_version: "1.0.0", photos_only_top: "quartz", final_top: "calcite", tests_used: '["streak","acid"]', n_tests: 2, user_verdict: "confirmed" });
    expect(row.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(JSON.stringify(row)).not.toContain("5.6.7.8");
  });

  it("requires the app key, valid JSON and a small body", async () => {
    expect((await post(good, { "x-app-key": "nope" })).status).toBe(401);
    expect((await post("{oops")).status).toBe(400);
    expect((await post({ ...good, app_version: "1".repeat(3000) })).status).toBe(400);
    expect((await post({ ...good, user_verdict: "maybe" })).status).toBe(400);
    expect(d1.raw.prepare("SELECT COUNT(*) AS n FROM feedback").get().n).toBe(0);
  });

  it("is rate limited per IP, separately from /identify", async () => {
    env.RATE_LIMIT_PER_MIN = "2";
    expect((await post(good)).status).toBe(200);
    expect((await post(good)).status).toBe(200);
    const res = await post(good);
    expect(res.status).toBe(429);
    expect(((await res.json()) as any).error.code).toBe("rate_limited");
    const limiter = { limit: vi.fn(async () => ({ success: true })) };
    env = { ...env, RATE_LIMITER: limiter };
    expect((await post(good)).status).toBe(200);
    expect(limiter.limit).toHaveBeenCalledWith({ key: "feedback:5.6.7.8" });
  });

  it("502 when D1 is not bound or the insert fails", async () => {
    env = { APP_KEY: "secret", RATE_LIMIT_PER_MIN: "100" };
    const r1 = await post(good);
    expect(r1.status).toBe(502);
    expect(((await r1.json()) as any).error.code).toBe("upstream");
    env.DB = d1.db;
    d1.failInsert(true);
    expect((await post(good)).status).toBe(502);
  });

  it("GET /stats on an empty table", async () => {
    const s = await stats();
    expect(s).toMatchObject({
      total: 0, labelled: 0, verdicts: { confirmed: 0, corrected: 0, unsure: 0 },
      top1: { photos_only: { correct: 0, rate: null }, after_tests: { correct: 0, rate: null } }, avg_tests: null,
    });
  });

  it("GET /stats aggregates top-1 agreement among labelled records", async () => {
    const recs = [
      // photos-only wrong, after tests right, confirmed
      { ...good },
      // both right, confirmed, high
      { ...good, photos_only_top: "pyrite", final_top: "pyrite", user_label: "pyrite", final_confidence: "high", tests_used: [] },
      // after tests wrong, corrected to hematite; photos-only right
      { ...good, photos_only_top: "hematite", final_top: "magnetite", user_label: "hematite", user_verdict: "corrected", tests_used: ["magnetic"] },
      // corrected without a label: not labelled
      { ...good, final_top: "quartz", user_label: null, user_verdict: "corrected", final_confidence: "low" },
      // unsure: never labelled even if a label slipped in
      { ...good, user_label: "calcite", user_verdict: "unsure" },
    ];
    for (const r of recs) expect((await post(r)).status).toBe(200);
    const s = await stats();
    expect(s.total).toBe(5);
    expect(s.verdicts).toEqual({ confirmed: 2, corrected: 2, unsure: 1 });
    expect(s.labelled).toBe(3);
    expect(s.top1.photos_only).toEqual({ correct: 2, rate: 0.667 });
    expect(s.top1.after_tests).toEqual({ correct: 2, rate: 0.667 });
    expect(s.with_tests).toBe(4);
    expect(s.by_confidence.high).toEqual({ labelled: 1, correct: 1, rate: 1 });
    expect(s.by_confidence.medium).toEqual({ labelled: 2, correct: 1, rate: 0.5 });
    expect(s.by_confidence.low).toEqual({ labelled: 0, correct: 0, rate: null });
    expect(s.test_usage).toMatchObject({ streak: 3, acid: 3, magnetic: 1, uv: 0 });
  });

  it("/stats needs no app key, is cacheable, and 502 without D1", async () => {
    const res = await handle(new Request("https://w.example/stats"), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("max-age=300");
    const none = await handle(new Request("https://w.example/stats"), { APP_KEY: "secret" });
    expect(none.status).toBe(502);
  });
});
