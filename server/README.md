# Mineral ID server (Cloudflare Worker)

A small TypeScript backend for the mineral identification app. The app sends 1-3 photos of one specimen
plus optional home-test results. The Worker asks Claude (Anthropic API) for an identification and returns the
JSON described in [`docs/CONTRACT.md`](../docs/CONTRACT.md) (contract v2). No framework, no SDK.

| Endpoint | Auth | Purpose |
|---|---|---|
| `POST /identify` | `x-app-key` | Identify a specimen (photos + observations + next-test answers) |
| `POST /feedback` | `x-app-key` | **Opt-in** anonymous accuracy record (ids and enums only) |
| `GET /stats` | none (public) | Aggregate accuracy numbers for publishing |
| `GET /health` | none | `{"ok":true,"minerals":<field-guide size>,"feedback":<D1 bound?>}` |

The Anthropic API key lives only on the server. The app only sends a shared `APP_KEY` in the `x-app-key` header.

---

## Deploying (for Yesung)

You deploy this under **your own** Cloudflare and Anthropic accounts. Nothing in this repo contains real keys.

### 0. What you need
- Node.js 20 or newer
- A Cloudflare account (the free plan is enough to start)
- An Anthropic API key: <https://console.anthropic.com> → API Keys. Add a payment method and
  **set a monthly spend limit** before going live.

### 1. Install and log in
```bash
cd server
npm install
npx wrangler login        # opens a browser; log in with your Cloudflare account
```

### 2. Secrets (once)
```bash
npx wrangler secret put ANTHROPIC_API_KEY   # paste your sk-ant-... key when prompted
npx wrangler secret put APP_KEY             # any long random string, e.g. the output of: openssl rand -hex 24
```
- Never put secrets in `wrangler.toml` or in git.
- The app must be built with the same `APP_KEY`, otherwise every request gets 401.
- `APP_KEY` ships inside the app, so it is an **abuse speed bump, not real security**. If it leaks,
  run `wrangler secret put APP_KEY` again and release an app update.

### 3. Feedback database (D1, once)
The opt-in accuracy feature (`/feedback`, `/stats`) stores rows in Cloudflare D1.
```bash
npx wrangler d1 create mineral-feedback
```
Copy the printed `database_id` into `wrangler.toml` (replace the `00000000-...` placeholder under `[[d1_databases]]`), then:
```bash
npx wrangler d1 migrations apply mineral-feedback --remote
```
If you skip this step `/identify` still works; `/feedback` and `/stats` answer 502 until the database exists.

### 4. Deploy
```bash
npm run deploy
```
Wrangler prints a URL like `https://mineral-identify.<your-subdomain>.workers.dev`. Put it in the app as the server URL.

Right before deploying, the build step reads `../data/minerals.json` (if present) and writes
`src/mineral-index.json` (id, name, aliases, safety flags), so Claude returns the same `id`s as the app's field guide.
**If you edit the field guide, run `npm run deploy` again.** Without the file the deploy still works and ids are
guessed as English-name slugs.

### 5. Check
```bash
curl https://<your-worker-url>/health
curl https://<your-worker-url>/stats
```

### Run locally
```bash
cp .dev.vars.example .dev.vars                      # fill in ANTHROPIC_API_KEY and APP_KEY (never commit .dev.vars)
npx wrangler d1 migrations apply mineral-feedback --local
npm run dev                                         # http://localhost:8787
```

### Tests
```bash
npm test            # vitest; Anthropic and D1 are mocked, so no keys and no cost
npm run typecheck   # tsc --noEmit
npx wrangler deploy --dry-run   # bundles without deploying
```

---

## Settings (`[vars]` in `wrangler.toml`)

| Name | Default | Meaning |
|---|---|---|
| `MODEL` | `claude-sonnet-5-5` | Claude model |
| `EFFORT` | `medium` | Reasoning depth `low`/`medium`/`high`. Lower is faster and cheaper but may be less accurate |
| `TIMEOUT_MS` | `55000` | Total budget for the AI call including one retry. Exceeded → 502 "The analysis took too long" |
| `ALLOWED_ORIGINS` | `*` | CORS origins (comma-separated). Irrelevant for the native app; only for a web build |
| `RATE_LIMIT_PER_MIN` | `10` | Per-IP per-minute limit for the in-memory fallback limiter below |
| `FALLBACKS` | `on` | On a safety refusal, retry on Anthropic's server-side fallback model (supported models only) |

Secrets: `ANTHROPIC_API_KEY`, `APP_KEY` (step 2). Bindings: `RATE_LIMITER`, `DB` (D1).

### Rate limiting
- Uses the `[[ratelimits]]` binding `RATE_LIMITER`: **10 requests per IP per 60 s**, counted separately for
  `/identify`, `/feedback` and `/stats`. Over the limit → 429 with `retry-after: 60`.
  Cloudflare counts per data center, so it is best effort.
- Where the binding is unavailable (some local runs), an in-memory per-IP counter is used. It is looser when
  several Worker instances run or restart.
- For stricter limits add a Cloudflare WAF rate limiting rule or a Durable Object.
- IP addresses are only used as rate-limit keys. They are never stored or logged.

### Input validation (`/identify`)
- 1-3 photos, base64 (a `data:` prefix is stripped). Up to ~1.8 MB decoded each, 8 MB per request.
  JPEG/PNG/WebP/GIF, detected from the file's first bytes.
- `observations`: strings or null, 200 characters each (memo 500). The app sends the exact option strings
  listed in the contract.
- `tests`: up to 10 `{test, question, answer}` items from the next-test loop. `test` is a lowercase slug
  (≤32 chars), `question` ≤200, `answer` ≤100 (required).
- Errors are `{ "error": { "code", "message" } }` with an English message. Status 400/401/429/502;
  unknown path 404 and wrong method 405 (both with code `bad_request`).

---

## How identification works (developer notes)

- Calls `POST https://api.anthropic.com/v1/messages` directly with `fetch` (`x-api-key`, `anthropic-version: 2023-06-01`).
- Photos go in as image blocks; observations and next-test answers as text inside `<user_data>`, explicitly marked
  as data, not instructions (angle brackets are stripped so the user cannot close the tag).
- The system prompt (an experienced field mineralogist, honest confidence rules, next-best-test rules,
  geology-only and safety rules) plus the field-guide list is prompt-cached.
- The answer comes back through one strict tool, `report_identification`, whose `input_schema` is the response schema.
  **Note:** Claude Sonnet 5.5 / Opus 5.5 reject a forced `tool_choice` (`{type:"tool"}`) with a 400, so the Worker uses
  `tool_choice: auto` plus prompt instructions, and retries once if the tool was not called.
- The server then normalizes the result so the app can trust it:
  - probabilities clamped to integers 0-100, sorted, max 3 candidates, sum ≤ 100, duplicates merged;
  - `id`s matched to the field guide (by id, name or alias), otherwise `null`;
  - `confidence` forced into `high`/`medium`/`low`; `high` is downgraded to `medium` if the top candidate is below 70 %;
    no candidates → `low`;
  - `photo_agreement` is always `single` for one photo and never `single` for several; `agreement_note` only when `mixed`;
  - `next_test` is dropped (set to `null`) if confidence is `high`, there are no candidates, the test id is unknown,
    it repeats a test already in `observations`/`tests`, or it has fewer than 2 distinct options (max 5 kept).
    Test ids: `streak`, `hardness`, `magnetic`, `acid`, `weight`, `uv`, `cleavage` (aliases like `magnet`, `vinegar`,
    `heft`, `scratch` are mapped);
  - sentences making healing / metaphysical claims are removed (geology only);
  - field-guide safety notes (toxic, radioactive, asbestos) are appended to `safety` for any matching candidate.
- Anthropic 429 → 429 to the app; 5xx/529, timeout and refusals → 502 `upstream`. Transient errors are retried once
  within the time budget.

## Open accuracy: `/feedback` and `/stats`

Off by default in the app. When the user opts in and marks a result as confirmed/corrected, the app sends:
```json
{ "app_version": "1.0.0", "photos_only_top": "quartz", "final_top": "calcite", "final_confidence": "medium",
  "tests_used": ["streak", "acid"], "user_label": "calcite", "user_verdict": "confirmed" }
```
- Strict validation: unknown fields are rejected (so no images, free text or device ids can be stored); ids must be
  lowercase slugs ≤64 chars or null; enums for confidence and verdict; `tests_used` ≤10 known test ids; body ≤2 KB.
- Consistency: `confirmed` needs `final_top` (and `user_label`, if given, must equal it); `corrected` with a label
  must differ from `final_top`.
- Stored per row: UTC day (no timestamp), app version, the ids/enums above, number of tests. **No IP addresses.**

`GET /stats` returns, for publishing (cached 5 min):
```json
{ "total": 120, "verdicts": { "confirmed": 70, "corrected": 40, "unsure": 10 }, "labelled": 105,
  "top1": { "photos_only": { "correct": 58, "rate": 0.552 }, "after_tests": { "correct": 71, "rate": 0.676 } },
  "with_tests": 80, "avg_tests": 1.4,
  "by_confidence": { "high": { "labelled": 30, "correct": 28, "rate": 0.933 }, "medium": {...}, "low": {...} },
  "test_usage": { "streak": 50, "hardness": 30, ... }, "note": "..." }
```
A record is *labelled* when the verdict is `confirmed` or `corrected` and `user_label` is set. Rates are top-1
agreement with the user's label among labelled records (photos-only answer vs. answer after the guided tests), and
`by_confidence` shows whether "Confident" really means more accurate. These are self-reported by opted-in users,
not a controlled benchmark; say so when publishing.

---

## Rough cost per identification

Assumes `claude-sonnet-5-5` ($2 input / $10 output, $0.10 cache read, per million tokens) and `EFFORT=medium`.
**Prices change; check Anthropic's pricing page before launch.**

| Item | Tokens (approx.) | Cost |
|---|---|---|
| 1 photo (long edge 1568 px, ~1.15 MP) | ~1,600 | $0.0032 |
| 3 photos | ~4,800 | $0.0096 |
| System prompt + field-guide list (~140 minerals with aliases) | ~4,500 | cache hit ~$0.0005; miss (no request for 5+ min) ~$0.01 |
| Observations + test answers | ~200-400 | ~$0.0006 |
| Output (JSON + internal reasoning) | ~1,500-3,000 | $0.015-0.03 |

- **About $0.02 for one photo, $0.03-0.045 for three.** Each next-test round is another identification call, so a
  specimen that goes through two extra tests costs roughly three times that.
- 100 identifications a day is roughly $60-130 a month. Set a monthly limit in the Anthropic console.
- To cut cost, set `EFFORT=low` or `MODEL=claude-haiku-5-5` (much cheaper). Accuracy may drop; compare on real photos
  (the `/stats` numbers help here).
- Cloudflare Workers free plan: 100,000 requests/day and 10 ms CPU per request; validating three large photos can exceed
  that. If you see "CPU limit exceeded", move to the paid plan ($5/month). Waiting for the AI does not count as CPU time.
  D1's free tier is far more than the feedback feature needs.
