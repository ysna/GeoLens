# GeoLens

**Your Pocket Geoscience Lab** — *Observe. Hypothesize. Test. Discover.*

A free, open-source mobile app that identifies minerals from photos — and, unlike photo-only rock-ID apps, **coaches you through the hands-on tests a geologist would use** until the answer is trustworthy.

> No ads. No account. No subscription. MIT licensed.

GeoLens starts with minerals; the plan is to grow into broader field geology (rocks, textures, fossils, outcrops) using the same "photos + guided tests" approach.

## Why it is different

| Typical rock-ID apps | GeoLens |
|---|---|
| One photo, one confident-looking answer | 1–3 photos judged together, with a **photo agreement** check |
| Always sounds sure | **Honest confidence**: Confident / Likely / *Not sure yet* |
| Answer ends the conversation | **Next best test loop**: suggests the one cheap test (streak, scratch, magnet, vinegar, heft, UV, cleavage) that best separates the top candidates, then re-identifies with your answer |
| Needs a signal in the field | **Works without signal**: saves the photos, narrows the minerals down on the phone from your tests, and identifies the specimen when you are back online. A small on-device model can add a [photo hint](docs/PHOTO_MODEL.md), with its limits and measured accuracy stated first |
| Healing / metaphysical text, paywalls | Geology only, safety warnings for toxic, radioactive and asbestos minerals |
| Accuracy claims you can't check | **Open accuracy**: opt-in, anonymous records (no photos, no text) let the project publish its own measured accuracy — photos-only vs. after-tests — at `GET /stats` |

## Repository layout

- `app/` – Expo (React Native) app for iOS and Android: camera, observations, results with the test loop, field notebook, offline encyclopedia of 140 minerals, settings. See `app/README.md` for running and store publishing.
- `server/` – Cloudflare Worker: `POST /identify` (Claude vision), `POST /feedback` and `GET /stats` (D1). See `server/README.md` for deployment.
- `data/` – `minerals.json`, the open mineral reference dataset (140 species, English), plus `validate.mjs`; `sources.json`, the general references shown under "Sources" in the app (checked by `validate-sources.mjs`).
- `docs/PHOTO_MODEL.md` – the offline photo hint model: accuracy, limits, photo sources and licenses.
- `docs/CONTRACT.md` – the API and data contract shared by all three parts.

## Quick start

```bash
cd server && npm install && npm test         # 65 tests
cd ../app && npm install && npx jest         # 43 tests
npm run sync-data                            # copy data/minerals.json into the app
npx expo start                               # run on a phone with Expo Go
```

## Disclaimer

Identification from photos can never be certain. Do not taste, lick or grind unknown minerals; some are toxic or radioactive.
