// Usage: node data/validate-photos.mjs [path/to/photos.json] [path/to/minerals.json] [path/to/app/assets/minerals]
// Checks real mineral photos (see data/PHOTOS.md): mineral ids, file names, image files on disk,
// credit and an allowed open license. Own photos need no source_url; Wikimedia Commons photos must
// link their file page.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] ?? path.join(here, "photos.json");
const mineralsFile = process.argv[3] ?? path.join(here, "minerals.json");
const assetDir = process.argv[4] ?? path.join(here, "..", "app", "assets", "minerals");
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const minerals = new Set(JSON.parse(fs.readFileSync(mineralsFile, "utf8")).map((m) => m.id));
const errors = [];

// Keep in sync with PHOTO_LICENSE_RE in app/src/lib/photos.ts. CC0, public domain, and any version of
// CC BY or CC BY-SA (optionally with a jurisdiction port, e.g. "CC BY-SA 3.0 de"). Never NC or ND.
export const LICENSE_RE = /^(CC0 1\.0|Public domain|CC BY(-SA)? (1\.0|2\.0|2\.5|3\.0|4\.0)( [a-z]{2})?)$/;
export const LICENSES = ["CC0 1.0", "Public domain", "CC BY <version>", "CC BY-SA <version>"];
const isStr = (v) => typeof v === "string" && v.trim().length > 0;
const MAX_PER_MINERAL = 6;
const MAX_BYTES = 400_000;

if (!data || data.version !== 1 || !data.photos || typeof data.photos !== "object" || Array.isArray(data.photos)) {
  errors.push('root must be { version: 1, photos: { "<mineral id>": [ ... ] } }');
}
const files = new Set();
for (const [id, list] of Object.entries(data.photos ?? {})) {
  if (!minerals.has(id)) errors.push(`${id}: not a mineral id in minerals.json`);
  if (!Array.isArray(list) || list.length === 0 || list.length > MAX_PER_MINERAL) {
    errors.push(`${id}: must be a list of 1-${MAX_PER_MINERAL} photos`);
    continue;
  }
  for (const [i, p] of list.entries()) {
    const tag = `${id} #${i}`;
    for (const k of Object.keys(p ?? {})) {
      if (!["file", "caption", "credit", "license", "source_url"].includes(k)) errors.push(`${tag}: unknown field ${k}`);
    }
    if (!isStr(p.file) || !new RegExp(`^${id}-\\d+\\.jpg$`).test(p.file)) errors.push(`${tag}: file must be "${id}-<n>.jpg"`);
    else {
      if (files.has(p.file)) errors.push(`${tag}: duplicate file ${p.file}`);
      files.add(p.file);
      const f = path.join(assetDir, p.file);
      if (!fs.existsSync(f)) errors.push(`${tag}: missing image app/assets/minerals/${p.file}`);
      else if (fs.statSync(f).size > MAX_BYTES) errors.push(`${tag}: ${p.file} is over ${MAX_BYTES / 1000} KB (resize to 800 px, JPEG q≈80)`);
    }
    if (p.caption !== undefined && (typeof p.caption !== "string" || p.caption.length > 80)) errors.push(`${tag}: caption 0-80 chars`);
    if (!isStr(p.credit) || p.credit.length > 100) errors.push(`${tag}: credit 1-100 chars (e.g. "Photo: Yeseong Na")`);
    if (typeof p.license !== "string" || !LICENSE_RE.test(p.license)) errors.push(`${tag}: license must be one of ${LICENSES.join(", ")}`);
    if (p.source_url !== undefined && p.source_url !== "" && !(isStr(p.source_url) && /^https:\/\/\S+$/.test(p.source_url))) {
      errors.push(`${tag}: source_url must be https (or "" for your own photo)`);
    }
    if (isStr(p.source_url) && /wikimedia\.org|wikipedia\.org/.test(p.source_url) && !/\/wiki\/File:/.test(p.source_url)) {
      errors.push(`${tag}: Wikimedia source_url must be the file page (…/wiki/File:…)`);
    }
  }
}

if (errors.length) {
  console.error(`photos.json: ${errors.length} problem(s)\n  ${errors.join("\n  ")}`);
  process.exit(1);
}
const n = Object.values(data.photos).reduce((s, l) => s + l.length, 0);
console.log(`photos.json OK: ${n} photos for ${Object.keys(data.photos).length} minerals.`);
