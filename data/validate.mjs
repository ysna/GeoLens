// Usage: node data/validate.mjs [path/to/minerals.json]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const file = process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), "minerals.json");
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const errors = [];
const isStr = (v) => typeof v === "string";
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const isBool = (v) => typeof v === "boolean";
const isStrArr = (v) => Array.isArray(v) && v.every(isStr);
const schema = {
  id: (v) => isStr(v) && /^[a-z][a-z0-9_-]*$/.test(v),
  name_ko: (v) => isStr(v) && v.length > 0,
  name_en: (v) => isStr(v) && v.length > 0,
  aliases_ko: isStrArr,
  formula: (v) => isStr(v) && v.length > 0,
  class: (v) => isStr(v) && v.length > 0,
  mohs_min: (v) => isNum(v) && v >= 1 && v <= 10,
  mohs_max: (v) => isNum(v) && v >= 1 && v <= 10,
  streak: (v) => isStr(v) && v.length > 0,
  luster: (v) => isStr(v) && v.length > 0,
  colors: (v) => isStrArr(v) && v.length > 0,
  crystal_system: (v) => isStr(v) && v.length > 0,
  density_min: (v) => isNum(v) && v > 0 && v < 25,
  density_max: (v) => isNum(v) && v > 0 && v < 25,
  cleavage: (v) => isStr(v) && v.length > 0,
  magnetic: isBool,
  acid_reaction: (v) => isStr(v) && v.length > 0,
  toxic: isBool,
  radioactive: isBool,
  safety_note: isStr,
  korea_localities: isStrArr,
  description: (v) => isStr(v) && v.length > 0,
  tests: (v) => isStrArr(v) && v.length > 0,
};

if (!Array.isArray(data)) errors.push("root must be an array");
const ids = new Set();
const namesKo = new Set();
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
  if (ids.has(m.id)) errors.push(`${tag}: duplicate id`);
  ids.add(m.id);
  if (namesKo.has(m.name_ko)) errors.push(`${tag}: duplicate name_ko ${m.name_ko}`);
  namesKo.add(m.name_ko);
});

if (errors.length) {
  console.error(`FAIL: ${errors.length} problem(s)\n` + errors.join("\n"));
  process.exit(1);
}
console.log(`OK: ${data.length} minerals, ids unique, all required fields valid`);
