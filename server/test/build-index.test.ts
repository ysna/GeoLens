import { describe, expect, it } from "vitest";

const proc = (globalThis as any).process;
const fs = proc.getBuiltinModule("node:fs");
const os = proc.getBuiltinModule("node:os");
const path = proc.getBuiltinModule("node:path");
const { execFileSync } = proc.getBuiltinModule("node:child_process");

function build(minerals: unknown): any[] {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mi-"));
  const src = path.join(dir, "minerals.json");
  const out = path.join(dir, "index.json");
  if (minerals !== undefined) fs.writeFileSync(src, typeof minerals === "string" ? minerals : JSON.stringify(minerals));
  execFileSync(proc.execPath, ["scripts/build-mineral-index.mjs"], {
    env: { ...proc.env, MINERALS_JSON: src, MINERAL_INDEX_OUT: out },
    stdio: "pipe",
  });
  return JSON.parse(fs.readFileSync(out, "utf8"));
}

describe("scripts/build-mineral-index.mjs", () => {
  it("reads v2 English fields", () => {
    expect(
      build([
        { id: "quartz", name: "Quartz", aliases: ["rock crystal", "amethyst", "Quartz"], toxic: false, radioactive: false, safety_note: "" },
        { id: "cinnabar", name: "Cinnabar", aliases: [], toxic: true, radioactive: false, safety_note: "Contains mercury." },
        { id: "quartz", name: "Duplicate" },
        { name: "No id" },
      ]),
    ).toEqual([
      { id: "quartz", name: "Quartz", aliases: ["rock crystal", "amethyst"] },
      { id: "cinnabar", name: "Cinnabar", toxic: true, safety: "Contains mercury." },
    ]);
  });
  it("carries cleavage and formation (v3) for the server-side fallback", () => {
    expect(
      build([{ id: "calcite", name: "Calcite", cleavage: "perfect rhombohedral", formation: "Forms in limestone.", composition: [{ element: "Ca", wt_pct: 40.04 }] }]),
    ).toEqual([{ id: "calcite", name: "Calcite", cleavage: "perfect rhombohedral", formation: "Forms in limestone." }]);
  });
  it("carries the hazard enum (omitted for none or junk)", () => {
    expect(
      build([
        { id: "chrysotile", name: "Chrysotile", toxic: true, hazard: "asbestos", safety_note: "Asbestos." },
        { id: "quartz", name: "Quartz", hazard: "none" },
        { id: "x", name: "X", hazard: "spicy" },
      ]),
    ).toEqual([
      { id: "chrysotile", name: "Chrysotile", toxic: true, hazard: "asbestos", safety: "Asbestos." },
      { id: "quartz", name: "Quartz" },
      { id: "x", name: "X" },
    ]);
  });
  it("falls back to v1 (name_en) and drops Korean text", () => {
    expect(
      build([{ id: "galena", name_ko: "방연석", name_en: "Galena", aliases_ko: ["방연광"], toxic: true, safety_note: "납 성분" }]),
    ).toEqual([{ id: "galena", name: "Galena", toxic: true }]);
  });
  it("writes [] for a missing or broken file", () => {
    expect(build(undefined)).toEqual([]);
    expect(build("{not json")).toEqual([]);
    expect(build({ not: "an array" })).toEqual([]);
  });
});
