// data/minerals.json 이 있으면 src/mineral-index.json 을 만든다. 없거나 깨졌으면 [] 를 쓴다.
// 프롬프트에는 id/한글명/영문명만, 서버측 안전 경고용으로 toxic/radioactive/safety_note 도 담는다.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = process.env.MINERALS_JSON ? resolve(process.env.MINERALS_JSON) : resolve(here, "../../data/minerals.json");
const out = resolve(here, "../src/mineral-index.json");

let list = [];
try {
  const raw = JSON.parse(readFileSync(src, "utf8"));
  if (!Array.isArray(raw)) throw new Error("minerals.json is not an array");
  const seen = new Set();
  for (const m of raw) {
    if (!m || typeof m.id !== "string" || !m.id || seen.has(m.id)) continue;
    seen.add(m.id);
    const e = { id: m.id, ko: String(m.name_ko ?? ""), en: String(m.name_en ?? "") };
    const aliases = Array.isArray(m.aliases_ko) ? m.aliases_ko.filter((a) => typeof a === "string" && a) : [];
    if (aliases.length) e.aka = aliases;
    if (m.toxic === true) e.toxic = true;
    if (m.radioactive === true) e.radioactive = true;
    if (typeof m.safety_note === "string" && m.safety_note.trim()) e.safety = m.safety_note.trim();
    list.push(e);
  }
  console.log(`[mineral-index] ${list.length} minerals from ${src}`);
} catch (err) {
  console.warn(`[mineral-index] ${src} 사용 불가 (${err.code ?? err.message}) → 빈 목록으로 진행`);
}
writeFileSync(out, JSON.stringify(list) + "\n");
