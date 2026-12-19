import { describe, expect, it } from "vitest";
import { buildLookup } from "../src/mineralIndex";
import { capSum, clampProbability, normNextTest, normalizeResponse } from "../src/normalize";
import { canonicalTest, usedTests } from "../src/tests";
import { sampleToolInput } from "./helpers";

const cand = (name: string, probability: unknown, extra: Record<string, unknown> = {}) => ({
  id: null, name, formula: "", probability, mohs: "", streak: "", luster: "",
  crystal_system: "", density: "", cleavage: "", formation_environment: "", why: "", look_alikes: [], ...extra,
});
const base = { is_mineral: true, summary: "s", observed: [], safety: "", retake_tips: [], agreement_note: "" };
const nt = (test: string, options: unknown[] = ["A", "B"]) => ({ test, question: "Q?", how: "How.", options });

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
    expect(normalizeResponse(sampleToolInput, { imageCount: 1 })).toEqual(sampleToolInput);
  });

  it("sorts desc, keeps max 3, caps sum at 100", () => {
    const r = normalizeResponse({ ...base, candidates: [cand("A", 20), cand("B", 90), cand("C", 60), cand("D", 50)] });
    expect(r.candidates.map((c) => c.name)).toEqual(["B", "C", "D"]);
    expect(r.candidates.reduce((a, c) => a + c.probability, 0)).toBeLessThanOrEqual(100);
    const probs = r.candidates.map((c) => c.probability);
    expect([...probs].sort((a, b) => b - a)).toEqual(probs);
  });

  it("capSum leaves sums <= 100 untouched", () => {
    const cs = normalizeResponse({ candidates: [cand("A", 50), cand("B", 30)] }).candidates;
    expect(capSum(cs).map((c) => c.probability)).toEqual([50, 30]);
  });

  it("drops invalid candidates and duplicates, coerces field types, accepts v1 name_en", () => {
    const r = normalizeResponse({
      is_mineral: true,
      candidates: [null, "x", { probability: 10 }, cand("Quartz", 40, { mohs: 7, look_alikes: "Calcite" }), cand("Quartz", 30), { ...cand("", 5), name_en: "Pyrite" }],
    });
    expect(r.candidates.map((c) => c.name)).toEqual(["Quartz", "Pyrite"]);
    expect(r.candidates[0]!.mohs).toBe("7");
    expect(r.candidates[0]!.look_alikes).toEqual(["Calcite"]);
    expect(r.candidates[0]).not.toHaveProperty("name_ko");
    expect(r.summary).toContain("Quartz");
  });

  it("fills defaults for garbage input", () => {
    const r = normalizeResponse("garbage", { imageCount: 2 });
    expect(r.is_mineral).toBe(false);
    expect(r.candidates).toEqual([]);
    expect(r.retake_tips.length).toBe(3);
    expect(r.summary).toBeTruthy();
    expect(r.safety).toBe("");
    expect(r.confidence).toBe("low");
    expect(r.photo_agreement).toBe("consistent");
    expect(r.next_test).toBeNull();
  });

  it("maps ids against the index by id / name / alias and adds safety notes", () => {
    const lookup = buildLookup([
      { id: "quartz", name: "Quartz", aliases: ["rock crystal", "amethyst"] },
      { id: "cinnabar", name: "Cinnabar", toxic: true },
      { id: "uraninite", name: "Uraninite", radioactive: true, safety: "Store sealed, away from living spaces." },
    ]);
    const r = normalizeResponse(
      { ...base, candidates: [cand("Cinnabar", 50, { id: "Cinnabar-xx" }), cand("Amethyst", 30, { id: "rock-crystal" }), cand("Uraninite", 5, { id: "uraninite" })] },
      { lookup },
    );
    expect(r.candidates.map((c) => c.id)).toEqual(["cinnabar", "quartz", "uraninite"]);
    expect(r.safety).toContain("Cinnabar:");
    expect(r.safety).toContain("Store sealed");
  });

  it("keeps model safety text, appends index notes for minerals it does not mention", () => {
    const lookup = buildLookup([{ id: "quartz", name: "Quartz" }, { id: "galena", name: "Galena", toxic: true }]);
    const r = normalizeResponse({ ...base, safety: "Careful", candidates: [cand("Slag", 60, { id: "slag" })] }, { lookup });
    expect(r.candidates[0]!.id).toBeNull();
    expect(r.safety).toBe("Careful");
    const g = normalizeResponse({ ...base, safety: "Galena contains lead; wash hands.", candidates: [cand("Galena", 60)] }, { lookup });
    expect(g.safety).toBe("Galena contains lead; wash hands.");
    const g2 = normalizeResponse({ ...base, safety: "Careful.", candidates: [cand("Galena", 60)] }, { lookup });
    expect(g2.safety).toMatch(/^Careful\. Galena: /);
  });

  it("surfaces an index safety note even without toxic/radioactive flags (e.g. asbestos)", () => {
    const lookup = buildLookup([{ id: "serpentine", name: "Serpentine", safety: "Fibrous varieties are asbestos." }]);
    const r = normalizeResponse({ ...base, candidates: [cand("Serpentine", 60)] }, { lookup });
    expect(r.safety).toBe("Serpentine: Fibrous varieties are asbestos.");
  });

  it("fills empty cleavage / formation_environment from the index, keeps model values", () => {
    const lookup = buildLookup([
      { id: "calcite", name: "Calcite", cleavage: "perfect rhombohedral in 3 directions", formation: "Forms in limestone." },
    ]);
    const r = normalizeResponse(
      { ...base, candidates: [cand("Calcite", 50), cand("Slag", 20, { cleavage: 7, formation_environment: ["x"] })] },
      { lookup },
    );
    expect(r.candidates[0]).toMatchObject({ id: "calcite", cleavage: "perfect rhombohedral in 3 directions", formation_environment: "Forms in limestone." });
    expect(r.candidates[1]).toMatchObject({ id: null, cleavage: "7", formation_environment: "" });
    const kept = normalizeResponse({ ...base, candidates: [cand("Calcite", 50, { cleavage: "3 directions", formation_environment: "Caves." })] }, { lookup });
    expect(kept.candidates[0]).toMatchObject({ cleavage: "3 directions", formation_environment: "Caves." });
  });

  it("defaults and caps cleavage / formation_environment", () => {
    const r = normalizeResponse({
      ...base,
      candidates: [{ name: "Quartz", probability: 50 }, cand("Pyrite", 30, { cleavage: "c".repeat(500), formation_environment: "f".repeat(2000) })],
    });
    expect(r.candidates[0]).toMatchObject({ cleavage: "", formation_environment: "" });
    expect(r.candidates[1]!.cleavage).toHaveLength(120);
    expect(r.candidates[1]!.formation_environment).toHaveLength(400);
  });

  it("dedupes candidates that resolve to the same index id", () => {
    const lookup = buildLookup([{ id: "quartz", name: "Quartz", aliases: ["amethyst"] }]);
    const r = normalizeResponse({ ...base, candidates: [cand("Amethyst", 40), cand("Quartz", 30)] }, { lookup });
    expect(r.candidates).toHaveLength(1);
    expect(r.candidates[0]!.probability).toBe(40);
  });

  it("strips healing / metaphysical sentences", () => {
    const r = normalizeResponse({
      ...base,
      summary: "Likely amethyst quartz. It is known for its healing properties and calms the crown chakra.",
      candidates: [cand("Quartz", 60, { why: "Purple hexagonal crystals. Metaphysical lore links it to sobriety." })],
    });
    expect(r.summary).toBe("Likely amethyst quartz.");
    expect(r.candidates[0]!.why).toBe("Purple hexagonal crystals.");
  });
});

describe("confidence", () => {
  it("enforces the enum and derives from top probability when missing", () => {
    expect(normalizeResponse({ ...base, confidence: "very", candidates: [cand("A", 85)] }).confidence).toBe("high");
    expect(normalizeResponse({ ...base, candidates: [cand("A", 55)] }).confidence).toBe("medium");
    expect(normalizeResponse({ ...base, candidates: [cand("A", 20)] }).confidence).toBe("low");
  });
  it("downgrades unjustified high confidence and is low with no candidates", () => {
    expect(normalizeResponse({ ...base, confidence: "high", candidates: [cand("A", 50)] }).confidence).toBe("medium");
    expect(normalizeResponse({ ...base, confidence: "high", candidates: [] }).confidence).toBe("low");
    expect(normalizeResponse({ ...base, confidence: "low", candidates: [cand("A", 90)] }).confidence).toBe("low");
  });
});

describe("photo_agreement", () => {
  it("is always single (with empty note) for one photo", () => {
    const r = normalizeResponse({ ...base, photo_agreement: "mixed", agreement_note: "x", candidates: [cand("A", 50)] }, { imageCount: 1 });
    expect(r.photo_agreement).toBe("single");
    expect(r.agreement_note).toBe("");
  });
  it("never single for several photos; note kept only when mixed", () => {
    const mk = (pa: unknown, note: string) =>
      normalizeResponse({ ...base, photo_agreement: pa, agreement_note: note, candidates: [cand("A", 50)] }, { imageCount: 3 });
    expect(mk("single", "")).toMatchObject({ photo_agreement: "consistent", agreement_note: "" });
    expect(mk("bogus", "Photo 2 looks like a different rock")).toMatchObject({ photo_agreement: "mixed", agreement_note: "Photo 2 looks like a different rock" });
    expect(mk("consistent", "leftover")).toMatchObject({ photo_agreement: "consistent", agreement_note: "" });
    expect(mk("mixed", "differs")).toMatchObject({ photo_agreement: "mixed", agreement_note: "differs" });
  });
});

describe("next_test", () => {
  const withNext = (next: unknown, extra: Record<string, unknown> = {}, used = new Set<string>()) =>
    normalizeResponse({ ...base, confidence: "medium", candidates: [cand("A", 50), cand("B", 30)], next_test: next, ...extra }, { usedTests: used }).next_test;

  it("keeps a valid next test, canonicalises aliases, dedupes and caps options", () => {
    expect(withNext(nt("Magnet", ["Strongly attracted", "strongly attracted", "Weakly attracted", "No reaction", "x", "y", "z"]))).toEqual({
      test: "magnetic", question: "Q?", how: "How.", options: ["Strongly attracted", "Weakly attracted", "No reaction", "x", "y"],
    });
  });
  it("is null when confidence is high, there are no candidates, or the test is unknown", () => {
    expect(normalizeResponse({ ...base, confidence: "high", candidates: [cand("A", 90)], next_test: nt("streak") }).next_test).toBeNull();
    expect(normalizeResponse({ ...base, confidence: "low", candidates: [], next_test: nt("streak") }).next_test).toBeNull();
    expect(withNext(nt("taste"))).toBeNull();
    expect(withNext(null)).toBeNull();
    expect(withNext("streak")).toBeNull();
  });
  it("is null with fewer than 2 usable options or no question", () => {
    expect(withNext(nt("streak", ["white"]))).toBeNull();
    expect(withNext(nt("streak", ["white", " WHITE ", ""]))).toBeNull();
    expect(withNext({ ...nt("streak"), question: "" })).toBeNull();
  });
  it("is null when it repeats a test already done (observation or loop answer)", () => {
    const used = usedTests(
      { streak: null, hardness: null, magnetic: "No reaction", weight: null, acid: null, memo: null },
      [{ test: "vinegar", question: "", answer: "No reaction" }],
    );
    expect([...used].sort()).toEqual(["acid", "magnetic"]);
    expect(withNext(nt("magnetic"), {}, used)).toBeNull();
    expect(withNext(nt("acid"), {}, used)).toBeNull();
    expect(withNext(nt("streak"), {}, used)).not.toBeNull();
  });
  it("normNextTest + canonicalTest helpers", () => {
    expect(canonicalTest("UV light")).toBe("uv");
    expect(canonicalTest("heft")).toBe("weight");
    expect(canonicalTest("scratch-test")).toBe("hardness");
    expect(canonicalTest("lick")).toBeNull();
    expect(normNextTest(nt("cleavage"), new Set())?.test).toBe("cleavage");
  });
});

describe("next_test safety with asbestos / radioactive candidates", () => {
  const lookup = buildLookup([
    { id: "quartz", name: "Quartz" },
    { id: "serpentine", name: "Serpentine", safety: "Fibrous varieties are asbestos." },
    { id: "chrysotile", name: "Chrysotile", toxic: true, hazard: "asbestos", safety: "Asbestos." },
    { id: "autunite", name: "Autunite", toxic: true, radioactive: true, hazard: "radioactive", safety: "Radioactive." },
    { id: "galena", name: "Galena", toxic: true, hazard: "toxic", safety: "Lead." },
  ]);
  const run = (names: string[], test: string) =>
    normalizeResponse(
      { ...base, confidence: "low", candidates: names.map((n, i) => cand(n, 40 - i * 10)), next_test: nt(test) },
      { lookup },
    ).next_test;

  it.each(["streak", "hardness", "scratch", "acid", "vinegar"])("drops destructive %s when chrysotile is a candidate", (t) => {
    expect(run(["Serpentine", "Chrysotile"], t)).toBeNull();
    expect(run(["Chrysotile"], t)).toBeNull();
  });
  it("drops destructive tests when a radioactive mineral is in the top 3", () => {
    expect(run(["Quartz", "Galena", "Autunite"], "streak")).toBeNull();
  });
  it.each(["magnetic", "weight", "uv", "cleavage"])("keeps the non-destructive %s test", (t) => {
    expect(run(["Chrysotile", "Autunite"], t)?.test).toBe(t);
  });
  it("leaves tests alone for toxic-only, plain or unknown candidates", () => {
    expect(run(["Galena", "Quartz"], "streak")?.test).toBe("streak");
    expect(run(["Serpentine"], "hardness")?.test).toBe("hardness");
    expect(run(["Mystery rock"], "acid")?.test).toBe("acid");
  });
  it("a hazard candidate below the top 3 does not count", () => {
    const r = normalizeResponse(
      { ...base, confidence: "low", candidates: [cand("Quartz", 40), cand("Galena", 30), cand("Serpentine", 20), cand("Chrysotile", 5)], next_test: nt("streak") },
      { lookup },
    );
    expect(r.candidates.map((c) => c.id)).toEqual(["quartz", "galena", "serpentine"]);
    expect(r.next_test?.test).toBe("streak");
  });
});
