// Usage: node data/validate-places.mjs [path/to/places.json] [path/to/minerals.json]
// Map pins for `us_localities`. Every "ST|place" in minerals.json needs a pin or an entry in `regions`
// (areas too large for one honest pin). Coordinates come from USGS GNIS features, named in `feature`.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(fs.readFileSync(process.argv[2] ?? path.join(here, "places.json"), "utf8"));
const minerals = JSON.parse(fs.readFileSync(process.argv[3] ?? path.join(here, "minerals.json"), "utf8"));
const errors = [];
const used = new Set(minerals.flatMap((m) => m.us_localities.map((l) => `${l.state}|${l.place}`)));
const pins = Object.entries(data.places ?? {});
const regions = data.regions ?? [];

if (data.version !== 1 || typeof data.source !== "string" || !pins.length) errors.push("root must be { version: 1, source, places: {}, regions: [] }");
for (const [key, p] of pins) {
  if (!used.has(key)) errors.push(`${key}: not in minerals.json`);
  if (!(p.lat >= 18 && p.lat <= 72 && p.lon >= -180 && p.lon <= -66)) errors.push(`${key}: outside the US`);
  if (typeof p.feature !== "string" || !p.feature) errors.push(`${key}: missing feature`);
  if (!Number.isInteger(p.gnis)) errors.push(`${key}: missing gnis id`);
  if (regions.includes(key)) errors.push(`${key}: both a pin and a region`);
}
for (const key of regions) if (!used.has(key)) errors.push(`${key}: region not in minerals.json`);
for (const key of used) if (!data.places?.[key] && !regions.includes(key)) errors.push(`${key}: no pin and not a region`);

if (errors.length) {
  console.error(`FAIL: ${errors.length} problem(s)\n` + errors.join("\n"));
  process.exit(1);
}
console.log(`OK: ${pins.length} map pins, ${regions.length} regions without a pin`);
