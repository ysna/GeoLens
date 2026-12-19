# Shared contract v2 (app <-> server <-> data)

The app is **English-only** (all UI, prompts, data, READMEs, store text). Free, open source (MIT), no ads, no accounts.
Product principles (differentiators vs. existing rock-ID apps):
1. **Guided "next best test" loop** – each result proposes the ONE cheap home test that best separates the top candidates; the user taps an answer, it is appended to observations and identification re-runs. Tests used per specimen are logged.
2. **Honest confidence** – `confidence` high/medium/low shown as "Confident" / "Likely" / "Not sure yet"; slag, glass and man-made look-alikes are valid candidates.
3. **One verdict per specimen** – 1-3 photos judged together, `photo_agreement` consistent/mixed/single shown.
4. **Geology only** – safety warnings for toxic/radioactive/asbestos; never healing/metaphysical claims.
5. **Free for good** – no subscription/ads/account; MIT licensed.
6. **Field notebook** – local history with thumbnail, top candidate, confidence, number of tests.
7. **Open accuracy (opt-in, off by default)** – user may mark the final answer as confirmed/corrected; anonymous record of (photos-only top-1, after-tests top-1, confirmed label) can be sent to POST /feedback so the project can publish its own accuracy numbers. No photos are stored unless the user separately opts in.

## POST /identify
Header `x-app-key: <APP_KEY>`. JSON body:
```json
{
  "images": ["<base64 jpeg, no data: prefix>"],          // 1-3, each <= 1.8 MB decoded, long edge <= 1568
  "observations": {
    "streak": "white" | null, "hardness": "...", "magnetic": "...", "weight": "...", "acid": "...",
    "memo": "free text" | null
  },
  "tests": [ { "test": "streak", "question": "...", "answer": "reddish-brown" } ]   // answers from the next-test loop, may be []
}
```
Observation option strings (exact, shared in app `src/lib/observations.ts`):
- streak: white/colorless, gray, black, reddish-brown, yellowish-brown, yellow, green, blue, other
- hardness: "Scratched by fingernail (≤2.5)", "Scratched by copper coin (2.5–3.5)", "Scratched by steel knife (3.5–5.5)", "Scratches glass (5.5–6.5)", "Not scratched by steel file (≥6.5)"
- magnetic: "Strongly attracted", "Weakly attracted", "No reaction"
- weight: "Light for its size", "Average", "Heavy for its size"
- acid: "Fizzes strongly", "Fizzes only when powdered", "No reaction"

Response 200:
```json
{
  "is_mineral": true,
  "summary": "one or two sentences",
  "confidence": "high" | "medium" | "low",
  "photo_agreement": "consistent" | "mixed" | "single",
  "agreement_note": "",
  "observed": ["features seen in the photos"],
  "candidates": [ {
      "id": "quartz" | null, "name": "Quartz", "formula": "SiO2",
      "probability": 72, "mohs": "7", "streak": "white", "luster": "vitreous",
      "crystal_system": "trigonal", "density": "2.65",
      "why": "evidence", "look_alikes": ["confusable mineral and how to tell apart"] } ],   // max 3, sorted, sum <= 100
  "next_test": { "test": "streak", "question": "What color is the powder?", "how": "1-2 safe sentences",
                 "options": ["2-5 mutually exclusive answers"] } | null,   // null if confidence high or nothing useful left; never repeat a test already in tests/observations
  "safety": "",
  "retake_tips": ["..."]
}
```
Errors: `{ "error": { "code": "bad_request"|"unauthorized"|"rate_limited"|"upstream", "message": "English message" } }` 400/401/429/502.

## POST /feedback (opt-in only)
```json
{ "app_version": "1.0.0", "photos_only_top": "quartz"|null, "final_top": "calcite"|null,
  "final_confidence": "medium", "tests_used": ["streak","acid"], "user_label": "calcite"|null,
  "user_verdict": "confirmed"|"corrected"|"unsure" }
```
No images, no free text, no device ids. Server stores in Cloudflare KV/D1 (aggregate-friendly) and `GET /stats` returns aggregate accuracy (top-1 photos-only vs after-tests vs user_label, counts) for publishing.

## data/minerals.json
Array, English text:
```json
{ "id": "quartz", "name": "Quartz", "aliases": ["rock crystal","amethyst"], "formula": "SiO2", "class": "silicate",
  "mohs_min": 7, "mohs_max": 7, "streak": "white", "luster": "vitreous", "colors": ["colorless","white","purple"],
  "crystal_system": "trigonal", "density_min": 2.65, "density_max": 2.65, "cleavage": "none (conchoidal fracture)",
  "magnetic": "none"|"weak"|"strong", "acid_reaction": "none", "fluorescence": "", "toxic": false, "radioactive": false,
  "safety_note": "", "localities": ["notable world localities"], "description": "2-3 sentences", "tests": ["distinguishing tests"] }
```

## v3 additions (2026-12-19) — differentiation plan
Candidate (in /identify response) gains:
- `cleavage`: string, e.g. "perfect rhombohedral in 3 directions" ("" if unknown)
- `formation_environment`: string, 1-2 sentences on how/where it forms (igneous / metamorphic / sedimentary / hydrothermal / weathering etc.)

data/minerals.json entries gain:
- `environments`: array of enums from ["igneous","metamorphic","sedimentary","hydrothermal","weathering","evaporite","pegmatite","biogenic"] (1-4)
- `formation`: string, 1-2 sentences on formation environment and typical associated minerals
- `composition`: array of {"element":"Si","wt_pct":46.74} computed from the ideal end-member formula (rounded to 2 dp, sums ~100); [] when the formula is variable/solid-solution, in which case `composition_note` explains (e.g. "Mg–Fe solid solution; Mg-rich forsterite ~ Mg 34.6%, Si 20.0%, O 45.5%")
- `composition_note`: string ("" if none)

## Safety, scores and look-alikes (2026-12-19)
data/minerals.json entries gain:
- `hazard`: "none" | "asbestos" | "radioactive" | "toxic" — the most serious handling hazard (asbestos > radioactive > toxic). Asbestos = chrysotile and the asbestiform amphiboles (tremolite, actinolite, riebeckite/crocidolite, grunerite/amosite). Must agree with `toxic` / `radioactive` (checked by data/validate.mjs).

Rule (server normalize + app): if any top-3 candidate has hazard asbestos or radioactive, `next_test` is never a destructive test (streak, hardness/scratch, acid); such a next_test becomes null. Magnetic, weight (heft), uv and cleavage (look only) stay allowed. The prompt tells the model the same.

Candidate `probability` keeps its name on the wire, but it is a **candidate score** (0–100) that ranks candidates; it is not a calibrated probability. The app shows "Score 58" / "58/100", never "58%".

data/lookalikes.json (new, validated by data/validate-lookalikes.mjs, copied into the app by `npm run sync-data`): `{ "version": 1, "sets": [{ id, minerals[2-4], title, lesson, polymorph?, properties[2-4]: { key, decisive?, values?: { <mineral id>: short text } }, best_test: { test: streak|hardness|acid|magnet|heft|uv|visual, text }, tell_apart }] }`. Values may be omitted for keys the app derives from minerals.json (hardness, streak, density, acid, magnetic, cleavage, crystal_system, luster, fluorescence, formula); `tenacity`, `color`, `optics` need values. Sets with a hazardous mineral must use a non-destructive best test (magnet, heft, uv, visual).

App-only (never sent to server): Study mode records, locality text and optional coordinates in the field notebook.

## US localities (2026-12-19)
data/minerals.json entries gain (checked by data/validate.mjs; caveats in data/US_LOCALITIES_NOTES.md):
- `us_localities`: array (0-6) of `{ "state": "AZ", "place": "Bisbee" }` — USPS code (50 states + DC) and a short name of a well-known US locality/district for that mineral. `[]` when none is clearly notable.
- `us_states_common`: USPS codes where the mineral is common in ordinary rocks, or `["*"]` = widespread nationwide; `[]` if neither.

App-only: "Minerals near you" finds the state on the device (bundled outlines, app/assets/us-states.json); location is never sent to the server. "Show local geology" (user tap) calls Macrostrat's public API directly with coordinates rounded to 0.01°.
