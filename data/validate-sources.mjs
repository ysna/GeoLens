// Usage: node data/validate-sources.mjs [path/to/sources.json]
// Checks the general references shown under "Sources" (mineral pages, everyday-minerals screens).
// Per-property citations are deliberately not part of this file.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] ?? path.join(here, "sources.json");
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const errors = [];

const isStr = (v) => typeof v === "string" && v.trim().length > 0;
const isHttps = (v) => isStr(v) && /^https:\/\/[^\s{}]+$/.test(v);
const SCOPES = ["minerals", "uses"];

if (!data || data.version !== 1 || !Array.isArray(data.references) || !Array.isArray(data.check_links)) {
  errors.push("root must be { version: 1, intro, references: [], check_links: [] }");
}
if (!isStr(data.intro) || data.intro.length > 120) errors.push("intro: 1-120 chars");

const ids = new Set();
for (const [i, r] of (data.references ?? []).entries()) {
  const tag = `reference #${i} (${r?.id ?? "?"})`;
  for (const k of Object.keys(r ?? {})) {
    if (!["id", "scope", "title", "authors", "publisher", "year", "url"].includes(k)) errors.push(`${tag}: unknown field ${k}`);
  }
  if (!isStr(r.id) || !/^[a-z0-9][a-z0-9-]*$/.test(r.id)) errors.push(`${tag}: bad id`);
  if (ids.has(r.id)) errors.push(`${tag}: duplicate id`);
  ids.add(r.id);
  if (!SCOPES.includes(r.scope)) errors.push(`${tag}: scope must be ${SCOPES.join("|")}`);
  if (!isStr(r.title) || r.title.length > 120) errors.push(`${tag}: title 1-120 chars`);
  if (!isStr(r.publisher) || r.publisher.length > 100) errors.push(`${tag}: publisher 1-100 chars`);
  if (r.authors !== undefined && (!isStr(r.authors) || r.authors.length > 120)) errors.push(`${tag}: authors 1-120 chars`);
  if (r.year !== undefined && !(Number.isInteger(r.year) && r.year >= 1900 && r.year <= 2100)) errors.push(`${tag}: bad year`);
  if (!isHttps(r.url)) errors.push(`${tag}: url must be https`);
}
for (const s of SCOPES) {
  if (!(data.references ?? []).some((r) => r.scope === s)) errors.push(`no reference with scope ${s}`);
}

const linkIds = new Set();
for (const [i, l] of (data.check_links ?? []).entries()) {
  const tag = `check_link #${i} (${l?.id ?? "?"})`;
  if (!isStr(l.id) || linkIds.has(l.id)) errors.push(`${tag}: missing or duplicate id`);
  linkIds.add(l.id);
  if (!isStr(l.label) || l.label.length > 30) errors.push(`${tag}: label 1-30 chars`);
  if (!isStr(l.url) || !l.url.startsWith("https://") || (l.url.match(/\{name\}/g) ?? []).length !== 1) {
    errors.push(`${tag}: url must be https and contain {name} exactly once`);
  }
}

if (errors.length) {
  console.error(`sources.json: ${errors.length} problem(s)\n  ${errors.join("\n  ")}`);
  process.exit(1);
}
console.log(`sources.json OK: ${data.references.length} references, ${data.check_links.length} check links.`);
