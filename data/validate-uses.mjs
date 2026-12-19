// Usage: node data/validate-uses.mjs [path/to/uses.json] [path/to/minerals.json]
// Checks "Minerals in everyday life": themes, items, critical-minerals cards and discussion questions.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] ?? path.join(here, "uses.json");
const mineralsFile = process.argv[3] ?? path.join(here, "minerals.json");
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const minerals = new Set(JSON.parse(fs.readFileSync(mineralsFile, "utf8")).map((m) => m.id));
const errors = [];

/** Icons the app can draw (Ionicons names). */
export const ICONS = [
  "phone-portrait-outline", "car-sport-outline", "sunny-outline", "business-outline", "restaurant-outline",
  "medkit-outline", "diamond-outline", "alert-circle-outline", "magnet-outline", "flask-outline", "earth-outline",
];
const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7AF\uD7B0-\uD7FF]/;
/** Not in UI text: "AI"/"model" (app rule), and no healing or health claims. */
const BANNED = /\bAI\b|\bmodels?\b|\b(heal|healing|cure|cures|chakra|detox)\b/i;
const isStr = (v) => typeof v === "string" && v.trim().length > 0;
const short = (v, n) => isStr(v) && v.length <= n;
const words = (v) => (isStr(v) ? v.trim().split(/\s+/).length : 0);
const checkIds = (tag, ids, min) => {
  if (!Array.isArray(ids) || ids.length < min || new Set(ids).size !== ids.length) errors.push(`${tag}: minerals must be ${min}+ distinct ids`);
  for (const id of ids ?? []) if (!minerals.has(id)) errors.push(`${tag}: unknown mineral ${id}`);
};
const checkQuestions = (tag, qs) => {
  if (!Array.isArray(qs) || qs.length < 3 || qs.length > 5) errors.push(`${tag}: 3-5 questions`);
  for (const q of qs ?? []) if (!short(q, 140) || !q.trim().endsWith("?")) errors.push(`${tag}: question must be 1-140 chars ending in "?": ${q}`);
};

if (!data || data.version !== 1 || !Array.isArray(data.themes) || !data.critical) errors.push("root must be { version: 1, themes: [], critical: {} }");
const ids = new Set();
for (const [i, t] of (data.themes ?? []).entries()) {
  const tag = `theme #${i} (${t?.id ?? "?"})`;
  const known = ["id", "title", "short", "icon", "hook", "critical", "items", "questions"];
  for (const k of Object.keys(t ?? {})) if (!known.includes(k)) errors.push(`${tag}: unknown field ${k}`);
  if (!isStr(t.id) || !/^[a-z][a-z0-9-]*$/.test(t.id) || t.id === "critical") errors.push(`${tag}: bad id`);
  if (ids.has(t.id)) errors.push(`${tag}: duplicate id`);
  ids.add(t.id);
  if (!short(t.title, 40)) errors.push(`${tag}: title 1-40 chars`);
  if (!short(t.short, 18)) errors.push(`${tag}: short 1-18 chars`);
  if (!ICONS.includes(t.icon)) errors.push(`${tag}: icon must be one of ${ICONS.join(", ")}`);
  if (!short(t.hook, 90)) errors.push(`${tag}: hook 1-90 chars`);
  if (t.critical !== undefined && typeof t.critical !== "boolean") errors.push(`${tag}: critical must be boolean`);
  const items = Array.isArray(t.items) ? t.items : [];
  if (items.length < 3) errors.push(`${tag}: at least 3 items`);
  const mats = new Set();
  for (const [j, it] of items.entries()) {
    const itag = `${tag} item #${j} (${it?.material ?? "?"})`;
    for (const k of Object.keys(it ?? {})) if (!["material", "does", "minerals", "other", "note"].includes(k)) errors.push(`${itag}: unknown field ${k}`);
    if (!short(it.material, 32)) errors.push(`${itag}: material 1-32 chars`);
    if (mats.has(it.material)) errors.push(`${itag}: duplicate material`);
    mats.add(it.material);
    if (!isStr(it.does) || words(it.does) > 12) errors.push(`${itag}: "does" must be 1-12 words`);
    checkIds(itag, it.minerals, 1);
    if (it.other !== undefined && !short(it.other, 40)) errors.push(`${itag}: other 1-40 chars`);
    if (it.note !== undefined && !short(it.note, 120)) errors.push(`${itag}: note 1-120 chars`);
  }
  checkQuestions(tag, t.questions);
}
if (ids.size < 7) errors.push("need at least 7 themes");

const c = data.critical ?? {};
if (c.id !== "critical" || !short(c.title, 40) || !short(c.hook, 90)) errors.push("critical: id 'critical', title 1-40, hook 1-90");
const cards = Array.isArray(c.cards) ? c.cards : [];
if (cards.length < 3 || cards.length > 6) errors.push("critical: 3-6 cards");
const cids = new Set();
for (const [i, k] of cards.entries()) {
  const tag = `critical card #${i} (${k?.id ?? "?"})`;
  for (const f of Object.keys(k ?? {})) if (!["id", "title", "icon", "summary", "minerals", "body"].includes(f)) errors.push(`${tag}: unknown field ${f}`);
  if (!isStr(k.id) || cids.has(k.id)) errors.push(`${tag}: bad or duplicate id`);
  cids.add(k.id);
  if (!short(k.title, 40)) errors.push(`${tag}: title 1-40 chars`);
  if (!ICONS.includes(k.icon)) errors.push(`${tag}: unknown icon`);
  if (!short(k.summary, 32)) errors.push(`${tag}: summary 1-32 chars`);
  if (k.minerals !== undefined) checkIds(tag, k.minerals, 1);
  if (!Array.isArray(k.body) || k.body.length < 2 || k.body.length > 8 || !k.body.every((p) => short(p, 260))) errors.push(`${tag}: body must be 2-8 paragraphs of 1-260 chars`);
}
checkQuestions("critical", c.questions);

const text = JSON.stringify(data);
if (HANGUL.test(text)) errors.push("contains Korean (Hangul) text; data must be English-only");
const banned = text.match(BANNED);
if (banned) errors.push(`banned word in text: ${banned[0]}`);

if (errors.length) {
  console.error(`FAIL: ${errors.length} problem(s)\n` + errors.join("\n"));
  process.exit(1);
}
const nItems = data.themes.reduce((a, t) => a + t.items.length, 0);
console.log(`OK: ${data.themes.length} themes, ${nItems} items, ${cards.length} critical-mineral cards, minerals known`);
