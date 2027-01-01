// Usage: node data/validate-missions.mjs [path/to/missions.json] [path/to/minerals.json]
// Checks Field Missions: no collecting, short steps, a safety line, links only to in-app screens
// that exist, and a `kind`: "observe" (no scratch/streak/acid steps), "lab" (must carry LAB_RULE:
// known, safe specimens only) or "guided" (with a teacher or parent).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] ?? path.join(here, "missions.json");
const mineralsFile = process.argv[3] ?? path.join(here, "minerals.json");
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const minerals = new Set(JSON.parse(fs.readFileSync(mineralsFile, "utf8")).map((m) => m.id));
const errors = [];

/** In-app screens a mission may open. "/mineral/<id>" is also allowed for known ids. */
export const LINKS = ["/", "/minerals-near", "/lookalikes", "/uses", "/history", "/quiz"];
export const ICONS = [
  "search-outline", "map-outline", "rainy-outline", "business-outline", "brush-outline",
  "git-compare-outline", "images-outline", "camera-outline", "compass-outline", "flask-outline",
];
export const KINDS = ["observe", "lab", "guided"];
export const LAB_RULE = "Use only known, safe specimens you own or a teaching kit. Don't test unknown or protected specimens.";
/** Hands-on tests that belong in "lab" missions only. */
const HANDS_ON = /\b(scratch\w*|streak\w*|acid|vinegar|fizz\w*|magnet\w*|hardness)\b/i;
const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7AF\uD7B0-\uD7FF]/;
const BANNED = /\bAI\b|\bmodels?\b|\b(heal|healing|cure|cures|chakra|detox)\b/i;
/** Missions never ask the student to take anything home. */
const TAKING = /\b(collect|collecting|take (it|one|some) home|bring (it|one|some) home|pick up|pocket|hammer (it|off)|dig (it|out|up))\b/i;
const isStr = (v) => typeof v === "string" && v.trim().length > 0;
const short = (v, n) => isStr(v) && v.length <= n;

if (!data || data.version !== 1 || !Array.isArray(data.missions)) errors.push("root must be { version: 1, missions: [] }");
const ms = data.missions ?? [];
for (const k of KINDS) if (!ms.some((m) => m?.kind === k)) errors.push(`no "${k}" mission`);
if (ms.length < 6 || ms.length > 8) errors.push("6-8 missions");
const ids = new Set();
for (const [i, m] of ms.entries()) {
  const tag = `mission #${i} (${m?.id ?? "?"})`;
  for (const k of Object.keys(m ?? {})) if (!["id", "kind", "title", "icon", "goal", "steps", "record", "safety", "rule", "link"].includes(k)) errors.push(`${tag}: unknown field ${k}`);
  if (!isStr(m.id) || !/^[a-z][a-z0-9-]*$/.test(m.id) || ids.has(m.id)) errors.push(`${tag}: bad or duplicate id`);
  ids.add(m.id);
  if (!KINDS.includes(m.kind)) errors.push(`${tag}: kind must be one of ${KINDS.join(", ")}`);
  if (m.kind === "lab" && m.rule !== LAB_RULE) errors.push(`${tag}: lab missions must have rule "${LAB_RULE}"`);
  if (m.kind !== "lab" && m.rule !== undefined) errors.push(`${tag}: only lab missions have a rule`);
  if (m.kind === "observe") {
    const hands = [m.goal, ...(m.steps ?? []), ...(m.record ?? [])].join(" ").match(HANDS_ON);
    if (hands) errors.push(`${tag}: observe missions are observation only, found "${hands[0]}"`);
  }
  if (!short(m.title, 40)) errors.push(`${tag}: title 1-40 chars`);
  if (!ICONS.includes(m.icon)) errors.push(`${tag}: icon must be one of ${ICONS.join(", ")}`);
  if (!short(m.goal, 70)) errors.push(`${tag}: goal 1-70 chars`);
  if (!Array.isArray(m.steps) || m.steps.length < 3 || m.steps.length > 4 || !m.steps.every((s) => short(s, 90))) errors.push(`${tag}: 3-4 steps of 1-90 chars`);
  if (!Array.isArray(m.record) || m.record.length < 1 || m.record.length > 4 || !m.record.every((s) => short(s, 40))) errors.push(`${tag}: record 1-4 items of 1-40 chars`);
  if (!short(m.safety, 100)) errors.push(`${tag}: safety 1-100 chars`);
  if (m.link !== undefined) {
    const h = m.link?.href;
    const mineral = typeof h === "string" && h.startsWith("/mineral/") ? h.slice(9) : null;
    if (!short(m.link?.label, 30)) errors.push(`${tag}: link label 1-30 chars`);
    if (!(LINKS.includes(h) || (mineral && minerals.has(mineral)))) errors.push(`${tag}: link href ${h} is not an in-app screen`);
  }
  const words = [m.title, m.goal, ...(m.steps ?? []), ...(m.record ?? [])].join(" ");
  const take = words.match(TAKING);
  if (take) errors.push(`${tag}: missions are photos only, found "${take[0]}"`);
}

const text = JSON.stringify(data);
if (HANGUL.test(text)) errors.push("contains Korean (Hangul) text; data must be English-only");
const banned = text.match(BANNED);
if (banned) errors.push(`banned word in text: ${banned[0]}`);

if (errors.length) {
  console.error(`FAIL: ${errors.length} problem(s)\n` + errors.join("\n"));
  process.exit(1);
}
console.log(`OK: ${ms.length} field missions (${KINDS.map((k) => `${ms.filter((m) => m.kind === k).length} ${k}`).join(", ")}), links valid`);
