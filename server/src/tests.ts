import type { Observations, TestAnswer } from "./types";

/**
 * Canonical ids of the cheap home tests the "next best test" loop may propose.
 * The app shows next_test.test and logs it in tests_used; /feedback only accepts these ids.
 */
export const TEST_IDS = ["streak", "hardness", "magnetic", "acid", "weight", "uv", "cleavage"] as const;
export type TestId = (typeof TEST_IDS)[number];

const ALIASES: Record<string, TestId> = {
  streak: "streak",
  streak_plate: "streak",
  hardness: "hardness",
  scratch: "hardness",
  scratch_test: "hardness",
  mohs: "hardness",
  magnetic: "magnetic",
  magnet: "magnetic",
  magnetism: "magnetic",
  acid: "acid",
  vinegar: "acid",
  fizz: "acid",
  weight: "weight",
  heft: "weight",
  density: "weight",
  specific_gravity: "weight",
  uv: "uv",
  fluorescence: "uv",
  uv_light: "uv",
  cleavage: "cleavage",
  loupe: "cleavage",
  fracture: "cleavage",
};

/**
 * Tests that scratch, streak or powder the specimen (acid is dripped on a scratched/powdered spot).
 * Never suggested when an asbestos or radioactive mineral is a plausible candidate: they make dust.
 * Still allowed then: magnetic, weight (heft), uv, cleavage (look only).
 */
export const DESTRUCTIVE_TESTS: ReadonlySet<string> = new Set<TestId>(["streak", "hardness", "acid"]);

/** Maps a test name (any case, spaces/hyphens) to its canonical id, or null if unknown. */
export function canonicalTest(name: unknown): TestId | null {
  if (typeof name !== "string") return null;
  const k = name.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return ALIASES[k] ?? null;
}

/** Tests already done for this specimen: answered loop tests plus filled-in observation fields. */
export function usedTests(obs: Observations, tests: TestAnswer[]): Set<string> {
  const used = new Set<string>();
  for (const k of ["streak", "hardness", "magnetic", "weight", "acid"] as const) if (obs[k]) used.add(k);
  for (const t of tests) used.add(canonicalTest(t.test) ?? t.test.toLowerCase());
  return used;
}
