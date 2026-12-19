// Usage: node data/validate-questions.mjs [path/to/questions.json] [path/to/minerals.json]
// Checks curated "Questions to explore": known mineral ids, 2-4 open questions each, short hints.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] ?? path.join(here, "questions.json");
const mineralsFile = process.argv[3] ?? path.join(here, "minerals.json");
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const minerals = new Set(JSON.parse(fs.readFileSync(mineralsFile, "utf8")).map((m) => m.id));
const errors = [];

const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7AF\uD7B0-\uD7FF]/;
const BANNED = /\bAI\b|\bmodels?\b|\b(heal|healing|cure|cures|chakra|detox)\b/i;
const isStr = (v) => typeof v === "string" && v.trim().length > 0;

if (!data || data.version !== 1 || !data.minerals || typeof data.minerals !== "object") errors.push("root must be { version: 1, minerals: {} }");
const entries = Object.entries(data.minerals ?? {});
for (const [id, qs] of entries) {
  const tag = `questions ${id}`;
  if (!minerals.has(id)) errors.push(`${tag}: unknown mineral`);
  if (!Array.isArray(qs) || qs.length < 2 || qs.length > 4) errors.push(`${tag}: 2-4 questions`);
  const seen = new Set();
  for (const x of qs ?? []) {
    for (const k of Object.keys(x ?? {})) if (!["q", "hint"].includes(k)) errors.push(`${tag}: unknown field ${k}`);
    if (!isStr(x.q) || x.q.length > 120 || !x.q.trim().endsWith("?")) errors.push(`${tag}: question 1-120 chars ending in "?": ${x.q}`);
    if (seen.has(x.q)) errors.push(`${tag}: duplicate question`);
    seen.add(x.q);
    if (x.hint !== undefined && (!isStr(x.hint) || x.hint.length > 100)) errors.push(`${tag}: hint 1-100 chars`);
  }
}
if (entries.length < 25) errors.push("need curated questions for at least 25 minerals");

const text = JSON.stringify(data);
if (HANGUL.test(text)) errors.push("contains Korean (Hangul) text; data must be English-only");
const banned = text.match(BANNED);
if (banned) errors.push(`banned word in text: ${banned[0]}`);

if (errors.length) {
  console.error(`FAIL: ${errors.length} problem(s)\n` + errors.join("\n"));
  process.exit(1);
}
const n = entries.reduce((a, [, qs]) => a + qs.length, 0);
console.log(`OK: ${n} curated questions for ${entries.length} minerals`);
