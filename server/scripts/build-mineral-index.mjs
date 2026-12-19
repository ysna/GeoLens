// Builds src/mineral-index.json from data/minerals.json. Writes [] if the file is missing or broken.
// Keeps only what the server needs: id, name, aliases (for the prompt and id matching) and the
// toxic / radioactive / hazard / safety_note flags (for server-side safety warnings and safe next tests), plus cleavage and formation
// (v3) as a fallback for empty candidate fields. Only id/name/aliases go into the prompt.
// Reads the v2 English fields (name, aliases); falls back to v1 (name_en) while the data is being converted.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = process.env.MINERALS_JSON ? resolve(process.env.MINERALS_JSON) : resolve(here, "../../data/minerals.json");
const out = process.env.MINERAL_INDEX_OUT ? resolve(process.env.MINERAL_INDEX_OUT) : resolve(here, "../src/mineral-index.json");

const str = (v) => (typeof v === "string" ? v.trim() : "");
// Skip Korean / CJK text so v1 values never leak into the English prompt or safety notes.
const isEnglish = (s) => !/[\u1100-\u11ff\u3040-\u30ff\u3130-\u318f\u4e00-\u9fff\uac00-\ud7af]/.test(s);

let list = [];
let v1 = 0;
try {
  const raw = JSON.parse(readFileSync(src, "utf8"));
  if (!Array.isArray(raw)) throw new Error("minerals.json is not an array");
  const seen = new Set();
  for (const m of raw) {
    if (!m || typeof m.id !== "string" || !m.id || seen.has(m.id)) continue;
    seen.add(m.id);
    let name = str(m.name);
    if (!name || !isEnglish(name)) {
      name = str(m.name_en);
      if (name) v1++;
    }
    if (!name) name = m.id.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    const e = { id: m.id, name };
    const aliases = (Array.isArray(m.aliases) ? m.aliases : [])
      .map(str)
      .filter((a) => a && isEnglish(a) && a.toLowerCase() !== name.toLowerCase());
    if (aliases.length) e.aliases = [...new Set(aliases)].slice(0, 8);
    if (m.toxic === true) e.toxic = true;
    if (m.radioactive === true) e.radioactive = true;
    if (m.hazard === "asbestos" || m.hazard === "radioactive" || m.hazard === "toxic") e.hazard = m.hazard;
    const note = str(m.safety_note);
    if (note && isEnglish(note)) e.safety = note;
    const cleavage = str(m.cleavage);
    if (cleavage && isEnglish(cleavage)) e.cleavage = cleavage.slice(0, 120);
    const formation = str(m.formation);
    if (formation && isEnglish(formation)) e.formation = formation.slice(0, 400);
    list.push(e);
  }
  console.log(`[mineral-index] ${list.length} minerals from ${src}${v1 ? ` (${v1} still in v1 format, used name_en)` : ""}`);
} catch (err) {
  console.warn(`[mineral-index] ${src} unavailable (${err.code ?? err.message}); continuing with an empty list`);
}
writeFileSync(out, JSON.stringify(list) + "\n");
