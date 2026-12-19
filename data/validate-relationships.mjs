// Usage: node data/validate-relationships.mjs [path/to/relationships.json] [path/to/minerals.json]
// Checks typed mineral relationships (polymorph, variety, weathering, alteration, associated) and
// named varieties: every id exists, no self-relations, no duplicates, one short sentence each.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] ?? path.join(here, "relationships.json");
const mineralsFile = process.argv[3] ?? path.join(here, "minerals.json");
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const minerals = new Map(JSON.parse(fs.readFileSync(mineralsFile, "utf8")).map((m) => [m.id, m]));
const errors = [];

export const TYPES = ["polymorph", "variety", "weathering", "alteration", "associated"];
/** Types where from/to order carries no meaning. */
const SYMMETRIC = new Set(["polymorph", "associated"]);
const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7AF\uD7B0-\uD7FF]/;
const BANNED = /\bAI\b|\bmodels?\b|\b(heal|healing|cure|cures|chakra|detox)\b/i;
const isStr = (v) => typeof v === "string" && v.trim().length > 0;
const norm = (f) => String(f ?? "").replace(/\s+/g, "");

if (!data || data.version !== 1 || !Array.isArray(data.relations) || typeof data.varieties !== "object") {
  errors.push("root must be { version: 1, relations: [], varieties: {} }");
}
const seen = new Set();
for (const [i, r] of (data.relations ?? []).entries()) {
  const tag = `relation #${i} (${r?.type} ${r?.from} -> ${r?.to})`;
  for (const k of Object.keys(r ?? {})) if (!["type", "from", "to", "text"].includes(k)) errors.push(`${tag}: unknown field ${k}`);
  if (!TYPES.includes(r.type)) errors.push(`${tag}: type must be one of ${TYPES.join(", ")}`);
  if (!minerals.has(r.from)) errors.push(`${tag}: unknown mineral ${r.from}`);
  if (!minerals.has(r.to)) errors.push(`${tag}: unknown mineral ${r.to}`);
  if (r.from === r.to) errors.push(`${tag}: self-relation`);
  const key = SYMMETRIC.has(r.type) ? `${r.type}:${[r.from, r.to].sort().join("|")}` : `${r.type}:${r.from}|${r.to}`;
  if (seen.has(key)) errors.push(`${tag}: duplicate`);
  seen.add(key);
  if (!isStr(r.text) || r.text.length > 140 || !/[.]$/.test(r.text.trim())) errors.push(`${tag}: text must be one sentence, 1-140 chars, ending in "."`);
  // Polymorphs must share a chemical formula in the encyclopedia.
  if (r.type === "polymorph" && minerals.has(r.from) && minerals.has(r.to)) {
    const a = norm(minerals.get(r.from).formula).replace(/^\((K,Na)\)/, "K");
    const b = norm(minerals.get(r.to).formula).replace(/^\((K,Na)\)/, "K");
    if (a !== b) errors.push(`${tag}: polymorphs need the same formula (${a} vs ${b})`);
  }
}
if (seen.size < 20) errors.push("need at least 20 relations");

for (const [id, names] of Object.entries(data.varieties ?? {})) {
  const m = minerals.get(id);
  if (!m) {
    errors.push(`varieties: unknown mineral ${id}`);
    continue;
  }
  const aliases = new Set((m.aliases ?? []).map((a) => a.toLowerCase()));
  if (!Array.isArray(names) || names.length === 0 || new Set(names).size !== names.length) errors.push(`varieties ${id}: 1+ distinct names`);
  for (const n of names ?? []) if (!aliases.has(String(n).toLowerCase())) errors.push(`varieties ${id}: "${n}" is not one of its aliases`);
}

const text = JSON.stringify(data);
if (HANGUL.test(text)) errors.push("contains Korean (Hangul) text; data must be English-only");
const banned = text.match(BANNED);
if (banned) errors.push(`banned word in text: ${banned[0]}`);

if (errors.length) {
  console.error(`FAIL: ${errors.length} problem(s)\n` + errors.join("\n"));
  process.exit(1);
}
const byType = TYPES.map((t) => `${data.relations.filter((r) => r.type === t).length} ${t}`).join(", ");
console.log(`OK: ${data.relations.length} relations (${byType}), varieties for ${Object.keys(data.varieties).length} minerals`);
