// Usage: node data/validate-lookalikes.mjs [path/to/lookalikes.json] [path/to/minerals.json]
// Checks the look-alike sets against the mineral list (ids, hazards, polymorph formulas).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] ?? path.join(here, "lookalikes.json");
const mineralsFile = process.argv[3] ?? path.join(here, "minerals.json");
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const minerals = new Map(JSON.parse(fs.readFileSync(mineralsFile, "utf8")).map((m) => [m.id, m]));
const errors = [];

/** Keys the app can fill from minerals.json when a set gives no value. */
export const DERIVED = ["hardness", "streak", "density", "acid", "magnetic", "cleavage", "crystal_system", "luster", "fluorescence", "formula"];
/** Keys that only the set file can supply (every mineral needs a value). */
export const OWN = ["tenacity", "color", "optics"];
export const TESTS = ["streak", "hardness", "acid", "magnet", "heft", "uv", "visual"];
/** Allowed as the best test when any mineral in the set is hazardous (no scratching, streaking or powder). */
export const SAFE_TESTS = ["magnet", "heft", "uv", "visual"];

const isStr = (v) => typeof v === "string" && v.trim().length > 0;
const short = (v, n) => isStr(v) && v.length <= n;

if (!data || typeof data !== "object" || data.version !== 1 || !Array.isArray(data.sets)) errors.push("root must be { version: 1, sets: [] }");
const ids = new Set();
for (const [i, s] of (data.sets ?? []).entries()) {
  const tag = `#${i} (${s?.id ?? "?"})`;
  const known = ["id", "minerals", "title", "lesson", "polymorph", "properties", "best_test", "tell_apart"];
  for (const k of Object.keys(s ?? {})) if (!known.includes(k)) errors.push(`${tag}: unknown field ${k}`);
  if (!isStr(s.id) || !/^[a-z][a-z0-9-]*$/.test(s.id)) errors.push(`${tag}: bad id`);
  if (ids.has(s.id)) errors.push(`${tag}: duplicate id`);
  ids.add(s.id);
  const ms = Array.isArray(s.minerals) ? s.minerals : [];
  if (ms.length < 2 || ms.length > 4 || new Set(ms).size !== ms.length) errors.push(`${tag}: minerals must be 2-4 distinct ids`);
  for (const m of ms) if (!minerals.has(m)) errors.push(`${tag}: unknown mineral ${m}`);
  if (!short(s.title, 40)) errors.push(`${tag}: title must be 1-40 chars`);
  if (!short(s.lesson, 140)) errors.push(`${tag}: lesson must be 1-140 chars`);
  if (!short(s.tell_apart, 160)) errors.push(`${tag}: tell_apart must be 1-160 chars`);
  if (s.polymorph !== undefined && typeof s.polymorph !== "boolean") errors.push(`${tag}: polymorph must be boolean`);
  if (s.polymorph) {
    const f = new Set(ms.map((m) => minerals.get(m)?.formula));
    if (f.size !== 1) errors.push(`${tag}: polymorph set needs one shared formula`);
  }
  const props = Array.isArray(s.properties) ? s.properties : [];
  if (props.length < 2 || props.length > 4) errors.push(`${tag}: 2-4 properties`);
  if (!props.some((p) => p?.decisive === true)) errors.push(`${tag}: at least one decisive property`);
  const keys = new Set();
  for (const p of props) {
    if (!DERIVED.includes(p?.key) && !OWN.includes(p?.key)) errors.push(`${tag}: unknown property key ${p?.key}`);
    if (keys.has(p.key)) errors.push(`${tag}: duplicate property ${p.key}`);
    keys.add(p.key);
    if (p.decisive !== undefined && typeof p.decisive !== "boolean") errors.push(`${tag}: ${p.key}.decisive must be boolean`);
    if (p.values !== undefined || OWN.includes(p.key)) {
      const v = p.values ?? {};
      for (const m of ms) if (!short(v[m], 40)) errors.push(`${tag}: ${p.key} needs a 1-40 char value for ${m}`);
      for (const k of Object.keys(v)) if (!ms.includes(k)) errors.push(`${tag}: ${p.key} has a value for ${k}, not in the set`);
    }
  }
  const bt = s.best_test ?? {};
  if (!TESTS.includes(bt.test)) errors.push(`${tag}: best_test.test must be one of ${TESTS.join(", ")}`);
  if (!short(bt.text, 140)) errors.push(`${tag}: best_test.text must be 1-140 chars`);
  const hazardous = ms.filter((m) => (minerals.get(m)?.hazard ?? "none") !== "none");
  if (hazardous.length && !SAFE_TESTS.includes(bt.test))
    errors.push(`${tag}: ${hazardous.join(", ")} is hazardous; best_test must be one of ${SAFE_TESTS.join(", ")}`);
  if (/\b(taste|lick)\b/i.test(JSON.stringify({ ...s, lesson: "" }))) errors.push(`${tag}: never suggest tasting or licking`);
}

if (errors.length) {
  console.error(`FAIL: ${errors.length} problem(s)\n` + errors.join("\n"));
  process.exit(1);
}
console.log(`OK: ${data.sets.length} look-alike sets, ids unique, minerals known`);
