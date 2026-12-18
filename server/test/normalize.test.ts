import { describe, expect, it } from "vitest";
import { buildLookup } from "../src/mineralIndex";
import { capSum, clampProbability, normalizeResponse } from "../src/normalize";
import { sampleToolInput } from "./helpers";

const cand = (name_ko: string, probability: unknown, extra: Record<string, unknown> = {}) => ({
  id: null, name_ko, name_en: "", formula: "", probability, mohs: "", streak: "", luster: "",
  crystal_system: "", density: "", why: "", confirm_tests: [], look_alikes: [], ...extra,
});

describe("clampProbability", () => {
  it("clamps, rounds and handles junk", () => {
    expect(clampProbability(150)).toBe(100);
    expect(clampProbability(-5)).toBe(0);
    expect(clampProbability(33.6)).toBe(34);
    expect(clampProbability("45")).toBe(45);
    expect(clampProbability(0.7)).toBe(70);
    expect(clampProbability(NaN)).toBe(0);
    expect(clampProbability(null)).toBe(0);
  });
});

describe("normalizeResponse", () => {
  it("passes a well-formed response through", () => {
    const r = normalizeResponse(sampleToolInput);
    expect(r).toEqual(sampleToolInput);
  });

  it("sorts desc, keeps max 3, caps sum at 100", () => {
    const r = normalizeResponse({
      is_mineral: true, summary: "s", observed: [], safety: "", retake_tips: [],
      candidates: [cand("A", 20), cand("B", 90), cand("C", 60), cand("D", 50)],
    });
    expect(r.candidates.map((c) => c.name_ko)).toEqual(["B", "C", "D"]);
    const sum = r.candidates.reduce((a, c) => a + c.probability, 0);
    expect(sum).toBeLessThanOrEqual(100);
    const probs = r.candidates.map((c) => c.probability);
    expect([...probs].sort((a, b) => b - a)).toEqual(probs);
    expect(r.candidates.every((c) => c.probability >= 0 && c.probability <= 100)).toBe(true);
  });

  it("capSum leaves sums <= 100 untouched", () => {
    const cs = normalizeResponse({ candidates: [cand("A", 50), cand("B", 30)] }).candidates;
    expect(capSum(cs).map((c) => c.probability)).toEqual([50, 30]);
  });

  it("drops invalid candidates and duplicates, coerces field types", () => {
    const r = normalizeResponse({
      is_mineral: true,
      candidates: [null, "x", { probability: 10 }, cand("석영", 40, { mohs: 7, confirm_tests: "유리 긁기" }), cand("석영", 30)],
    });
    expect(r.candidates).toHaveLength(1);
    expect(r.candidates[0]!.mohs).toBe("7");
    expect(r.candidates[0]!.confirm_tests).toEqual(["유리 긁기"]);
    expect(r.summary).toContain("석영");
  });

  it("fills defaults for garbage input", () => {
    const r = normalizeResponse("garbage");
    expect(r.is_mineral).toBe(false);
    expect(r.candidates).toEqual([]);
    expect(r.retake_tips.length).toBeGreaterThan(0);
    expect(r.summary).toBeTruthy();
    expect(r.safety).toBe("");
  });

  it("is_mineral=false with no tips gets default retake tips", () => {
    const r = normalizeResponse({ is_mineral: false, summary: "흐림", candidates: [], retake_tips: [] });
    expect(r.retake_tips.length).toBe(3);
  });

  it("maps ids against the mineral index and adds safety from flags", () => {
    const lookup = buildLookup([
      { id: "quartz", ko: "석영", en: "Quartz", aka: ["수정"] },
      { id: "cinnabar", ko: "진사", en: "Cinnabar", toxic: true },
      { id: "uraninite", ko: "우라니나이트", en: "Uraninite", radioactive: true, safety: "방사성: 밀폐 보관" },
    ]);
    const r = normalizeResponse(
      {
        is_mineral: true, summary: "s", observed: [], safety: "", retake_tips: [],
        candidates: [
          cand("진사", 50, { id: "Cinnabar-xx", name_en: "Cinnabar" }),
          cand("수정", 30, { id: "rock-crystal" }),
          cand("우라니나이트", 5, { id: "uraninite" }),
        ],
      },
      lookup,
    );
    expect(r.candidates.map((c) => c.id)).toEqual(["cinnabar", "quartz", "uraninite"]);
    expect(r.safety).toContain("진사");
    expect(r.safety).toContain("밀폐 보관");
  });

  it("unknown ids become null when an index exists; model safety text is kept", () => {
    const lookup = buildLookup([{ id: "quartz", ko: "석영", en: "Quartz" }]);
    const r = normalizeResponse({ is_mineral: false, safety: "주의", candidates: [cand("슬래그", 60, { id: "slag" })] }, lookup);
    expect(r.candidates[0]!.id).toBeNull();
    expect(r.safety).toBe("주의");
  });
});
