// Usage: node data/validate.mjs [path/to/minerals.json]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { composition as computeComposition } from "./composition.mjs";

const file = process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), "minerals.json");
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const errors = [];
const isStr = (v) => typeof v === "string";
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const isBool = (v) => typeof v === "boolean";
const isStrArr = (v) => Array.isArray(v) && v.every(isStr);
const MAGNETIC = ["none", "weak", "strong"];
const HAZARDS = ["none", "asbestos", "radioactive", "toxic"];
const ENVIRONMENTS = ["igneous", "metamorphic", "sedimentary", "hydrothermal", "weathering", "evaporite", "pegmatite", "biogenic"];
const isCompEntry = (e) => e && typeof e === "object" && isStr(e.element) && /^[A-Z][a-z]?$/.test(e.element) && isNum(e.wt_pct) && e.wt_pct > 0 && e.wt_pct <= 100 && Object.keys(e).length === 2;
const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7AF\uD7B0-\uD7FF]/;
const nonEmpty = (v) => isStr(v) && v.trim().length > 0;
// USPS codes: 50 states + DC.
const US_STATES = new Set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" "));
const isUsLocality = (e) =>
  e && typeof e === "object" && Object.keys(e).length === 2 && US_STATES.has(e.state) && nonEmpty(e.place) && e.place.length <= 48 && e.place === e.place.trim();
const schema = {
  id: (v) => isStr(v) && /^[a-z][a-z0-9_-]*$/.test(v),
  name: nonEmpty,
  aliases: isStrArr,
  formula: nonEmpty,
  class: (v) => nonEmpty(v) && v === v.toLowerCase(),
  mohs_min: (v) => isNum(v) && v >= 1 && v <= 10,
  mohs_max: (v) => isNum(v) && v >= 1 && v <= 10,
  streak: nonEmpty,
  luster: nonEmpty,
  colors: (v) => isStrArr(v) && v.length > 0,
  crystal_system: nonEmpty,
  density_min: (v) => isNum(v) && v > 0 && v < 25,
  density_max: (v) => isNum(v) && v > 0 && v < 25,
  cleavage: nonEmpty,
  magnetic: (v) => MAGNETIC.includes(v),
  acid_reaction: nonEmpty,
  fluorescence: isStr,
  toxic: isBool,
  radioactive: isBool,
  // Most serious handling hazard: asbestos > radioactive > toxic > none.
  hazard: (v) => HAZARDS.includes(v),
  safety_note: isStr,
  localities: isStrArr,
  // Notable US localities (0-6) and states where it is common in ordinary rocks (["*"] = widespread nationwide).
  us_localities: (v) => Array.isArray(v) && v.length <= 6 && v.every(isUsLocality),
  us_states_common: (v) =>
    isStrArr(v) && new Set(v).size === v.length && ((v.length === 1 && v[0] === "*") || v.every((s) => US_STATES.has(s))),
  description: nonEmpty,
  tests: (v) => isStrArr(v) && v.length > 0,
  // v3
  environments: (v) => isStrArr(v) && v.length >= 1 && v.length <= 4 && v.every((e) => ENVIRONMENTS.includes(e)) && new Set(v).size === v.length,
  formation: nonEmpty,
  composition: (v) => Array.isArray(v) && v.every(isCompEntry),
  composition_note: isStr,
};

if (!Array.isArray(data)) errors.push("root must be an array");
const ids = new Set();
const names = new Set();
(Array.isArray(data) ? data : []).forEach((m, i) => {
  const tag = `#${i} (${m?.id ?? "?"})`;
  for (const [k, check] of Object.entries(schema)) {
    if (!(k in m)) errors.push(`${tag}: missing ${k}`);
    else if (!check(m[k])) errors.push(`${tag}: bad ${k} = ${JSON.stringify(m[k])}`);
  }
  for (const k of Object.keys(m)) if (!(k in schema)) errors.push(`${tag}: unknown field ${k}`);
  if (isNum(m.mohs_min) && isNum(m.mohs_max) && m.mohs_min > m.mohs_max) errors.push(`${tag}: mohs_min > mohs_max`);
  if (isNum(m.density_min) && isNum(m.density_max) && m.density_min > m.density_max) errors.push(`${tag}: density_min > density_max`);
  if ((m.toxic || m.radioactive) && !m.safety_note) errors.push(`${tag}: toxic/radioactive but empty safety_note`);
  if (HAZARDS.includes(m.hazard)) {
    if (m.hazard !== "none" && !m.safety_note) errors.push(`${tag}: hazard ${m.hazard} but empty safety_note`);
    if (m.hazard === "none" && (m.toxic || m.radioactive)) errors.push(`${tag}: toxic/radioactive but hazard is "none"`);
    if (m.radioactive && m.hazard !== "radioactive" && m.hazard !== "asbestos") errors.push(`${tag}: radioactive needs hazard "radioactive"`);
    if (m.hazard === "radioactive" && !m.radioactive) errors.push(`${tag}: hazard "radioactive" but radioactive is false`);
    if (m.hazard === "asbestos" && !/asbestos|fibrous|fiber/i.test(m.safety_note)) errors.push(`${tag}: hazard "asbestos" but safety_note doesn't mention fibers/asbestos`);
  }
  if (Array.isArray(m.composition) && m.composition.every(isCompEntry)) {
    if (m.composition.length > 0) {
      const sum = m.composition.reduce((a, e) => a + e.wt_pct, 0);
      if (sum < 99 || sum > 101) errors.push(`${tag}: composition wt% sums to ${sum.toFixed(2)} (expected 99-101)`);
      if (new Set(m.composition.map((e) => e.element)).size !== m.composition.length) errors.push(`${tag}: duplicate element in composition`);
      // Cross-check against the formula when it is an ideal (parsable) formula.
      try {
        const expected = computeComposition(m.formula);
        const got = new Map(m.composition.map((e) => [e.element, e.wt_pct]));
        const off = expected.filter((e) => Math.abs((got.get(e.element) ?? 0) - e.wt_pct) > 0.02);
        if (off.length || expected.length !== got.size) errors.push(`${tag}: composition does not match formula ${m.formula}`);
      } catch {
        /* variable formula notation (e.g. "(Mg,Fe)2SiO4"): sum check only */
      }
    } else if (!nonEmpty(m.composition_note)) {
      errors.push(`${tag}: empty composition needs a composition_note`);
    }
  }
  if (Array.isArray(m.us_localities)) {
    const keys = m.us_localities.map((e) => `${e?.state}|${e?.place}`);
    if (new Set(keys).size !== keys.length) errors.push(`${tag}: duplicate us_localities entry`);
  }
  if (ids.has(m.id)) errors.push(`${tag}: duplicate id`);
  ids.add(m.id);
  const nameKey = isStr(m.name) ? m.name.toLowerCase() : m.name;
  if (names.has(nameKey)) errors.push(`${tag}: duplicate name ${m.name}`);
  names.add(nameKey);
  if (HANGUL.test(JSON.stringify(m))) errors.push(`${tag}: contains Korean (Hangul) text; data must be English-only`);
});

if (errors.length) {
  console.error(`FAIL: ${errors.length} problem(s)\n` + errors.join("\n"));
  process.exit(1);
}
console.log(`OK: ${data.length} minerals, ids unique, all required fields valid`);
