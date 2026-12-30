# GeoLens — mobile app

> **Android quick start (Yeseong):** bundle id `com.yeseong.geolens` and the server URL
> `https://geolens-api.yeseong.workers.dev` are already set. From `app/`:
> 1. `npm install && npm run sync-data`
> 2. `npx eas-cli@latest login` then `npx eas-cli@latest init` — copy the printed projectId into
>    `EAS_PROJECT_ID` in `app.config.ts` (this file is dynamic, so eas init can't write it for you).
> 3. `npx eas-cli@latest env:create --environment production --environment preview --name EXPO_PUBLIC_APP_KEY --value <same value as the server APP_KEY> --visibility plaintext`
> 4. Test on your phone first: `npx eas-cli@latest build -p android --profile preview` (APK).
> 5. Store build: `npx eas-cli@latest build -p android --profile production` (AAB) and upload the first AAB by hand in Play Console.

Point the camera at a rock or mineral and get an honest answer — then narrow it down with **one cheap home
test at a time**. Free, open source (MIT), no ads, no account, no subscription.

The app talks to the identification server (`POST /identify`, opt-in `POST /feedback`). The shared contract
between app, server and data is [`../docs/CONTRACT.md`](../docs/CONTRACT.md) (v2).

- Expo SDK 58 · React Native 0.88 · TypeScript · expo-router
- English-only UI

## What makes it different

| | Typical rock-ID apps | GeoLens |
| --- | --- | --- |
| After the photo | One answer, take it or leave it | **Guided "Next best test"**: the single cheap test (streak, scratch, magnet, vinegar…) that best separates the top candidates. Tap the answer → it re-identifies with the same photos. |
| Confidence | A big percentage | **Honest tags**: Confident / Likely / Not sure yet, plus a **candidate score** (0–100) that only ranks candidates against each other — never shown as a percent chance. Slag, glass and man-made look-alikes are valid answers. |
| Several photos | Each judged separately | **One verdict per specimen** from 1–3 photos, with a "Photos agree / disagree" tag and note. |
| Content | Often crystal-healing claims | **Geology only**, with a **Safety guide** and red warning cards for asbestos, radioactive and toxic minerals; no scratch, streak or acid test is ever suggested while an asbestos or radioactive mineral is a candidate. |
| Learning | — | **Look-alikes**: 13 classic confusion sets (gold/pyrite, quartz/calcite, calcite/aragonite polymorphs…) with a comparison table and the one best home test. |
| Business model | Subscriptions, ads, accounts | **Free for good**, MIT licensed. |
| History | Cloud account | **Field notebook** on the device: thumbnail, final answer, confidence, tests used, photos-only guess, your verdict. |
| Accuracy | Marketing claims | **Open accuracy (opt-in, off by default)**: anonymous "photos-only vs after-tests vs confirmed" records so the project can publish real numbers. |
| Look-alikes | A list of names | **Compare** the top candidates side by side (formula, hardness, streak, luster, cleavage, density, magnetism, acid…), differing rows highlighted, and the row the next test checks marked. |
| Validation | None | **Study mode**: blind trials on your own known specimens → top-1/top-3 accuracy with 95% Wilson intervals, exact McNemar (photos vs after tests), calibration, by-condition accuracy, confusion pairs, CSV export. |

## Screens

```
src/app/(tabs)/_layout.tsx       Five tabs: Identify | Near you | Learn | Notebook | About (checked by __tests__/tabs.test.ts)
src/app/(tabs)/index.tsx         Identify: camera + photo library, up to 3 photos of one specimen; "Guess first" switch (Discovery)
src/app/observe.tsx              Optional observations (streak, hardness, magnet, weight, acid, notes)
src/app/result.tsx               Result: verdict + confidence, candidates, Next best test loop, "mark the answer"
src/app/(tabs)/history.tsx       Field notebook (list)
src/app/record/[id].tsx          Field notebook entry (you can mark/change the answer here too)
src/app/(tabs)/learn.tsx         Learn: encyclopedia search, topic cards (Mystery, Quiz, Look-alikes, Everyday minerals, Field missions), all minerals A–Z
src/app/encyclopedia.tsx         Redirect: old /encyclopedia address → /learn
src/app/mineral/[id].tsx         Encyclopedia entry (illustrated hero, 2×2 key facts, collapsible rows)
src/app/quiz.tsx                 Mineral quiz: 10 offline questions, instant feedback, best score
src/app/safety.tsx               Safety guide (from About and every Safety row/card)
src/app/lookalikes/index.tsx     Look-alike sets (pairs of illustrated tiles)
src/app/uses/index.tsx           Everyday minerals hub (phone, EVs, wind & solar, buildings, kitchen, medicine, jewelry & art)
src/app/uses/[id].tsx            One theme: material → what it does → source-mineral chips, discussion questions
src/app/uses/critical.tsx        Critical minerals & rare earths (collapsible cards, discussion questions)
src/app/(tabs)/near.tsx          Near you (src/components/near-view.tsx; minerals-near.tsx is the same screen opened from a mineral or lesson): Google map of notable finds, state from location (offline) or picker, notable finds, common minerals, optional bedrock
src/app/lookalikes/[id].tsx      One set: comparison table (decisive rows marked), how to tell them apart, best home test
src/app/(tabs)/settings.tsx      About: developer, MIT/GitHub, privacy link, accuracy + Study mode toggles, Appearance (Light default / Dark / System)
src/app/study/index.tsx          Validation study hub (About → "Open validation study" when Study mode is on): specimens, trials, model note
src/app/study/specimen.tsx       Create/edit a study specimen (code, true mineral, source, notes)
src/app/study/new-trial.tsx      Blind trial: specimen code + conditions + 1–3 photos → identify → test loop → Finish
src/app/study/trial/[id].tsx     Trial detail (true mineral revealed, answers scored)
src/app/study/analysis.tsx       Statistics, caveat, CSV / summary / JSON backup export and import
```

```
src/lib/normalize.ts     Cleans up /identify responses (v2 fields, enums, next_test validation)
src/lib/specimen.ts      Next-best-test loop state (pure, unit-tested)
src/lib/history-core.ts  Field notebook storage + v1→v2 migration (pure, unit-tested)
src/lib/feedback.ts      /feedback payload builder (whitelisted keys, slug-only values)
src/lib/observations.ts  Observation option strings — must match the contract byte-for-byte
src/lib/minerals.ts      Encyclopedia loader/search (reads v2 + optional v3 fields, tolerates a v1 asset)
src/lib/quiz.ts         Quiz generator (seeded; never ambiguous: every distractor contradicts a clue) (pure, unit-tested)
src/lib/formula.ts      Formula subscripts (SiO₂), Mohs "7 / 10", first sentence, hero tint (pure, unit-tested)
src/lib/compare.ts       Candidate comparison table + next-test → property mapping (pure, unit-tested)
src/lib/field-match.ts   Offline shortlist from color, shine and tests; best next field test (pure, unit-tested)
src/lib/pending-core.ts  Identifies specimens saved without signal, once there is a connection (pure, unit-tested)
src/lib/photo-hint-core.ts  Offline photo hint: limits text, crop, model output → ranked minerals (pure, unit-tested)
src/lib/photo-hint.ts    Runs assets/model/photo-hint.tflite on the saved photos (native only; .web.ts is a stub)
src/lib/safety.ts        Hazard labels, "no destructive test near asbestos/radioactive" rule, Safety guide text (pure, unit-tested)
src/lib/lookalikes.ts    Look-alike sets loader, table rows, set lookup for a mineral / top-2 candidates (pure, unit-tested)
src/lib/uses.ts          Everyday uses loader + "Used in" lookup for mineral pages (pure, unit-tested)
src/lib/study-core.ts    Study specimens/trials: versioned schema, migration, store, backup (pure, unit-tested)
src/lib/study-stats.ts   Wilson CI, exact McNemar, calibration, confusion, CSV, summary (pure, unit-tested)
src/components/ui.tsx    Theme-aware building blocks (BrandTitle header logo, CoralGradient, Expandable, chips)
src/constants/theme.ts   Coral/navy/teal palette (light default + dark), contrast notes
src/lib/geo.ts           Field-notebook coordinates + Macrostrat map link (pure, unit-tested)
src/lib/us-states.ts     Offline US state lookup from bundled outlines (point-in-polygon, ~20 km coast slack) (pure, unit-tested)
src/lib/near-me.ts       "Notable finds in <state>" / "Common in rocks around you" lists (pure, unit-tested)
src/lib/macrostrat.ts    "Show local geology": Macrostrat geologic_units/map lookup, 8 s timeout, parser (unit-tested)
src/lib/share.ts         Share a text file via the OS share sheet; clipboard / download fallback
assets/minerals.json     Bundled encyclopedia (refresh with `npm run sync-data`)
assets/lookalikes.json   Bundled look-alike sets (copied from ../data/lookalikes.json by `npm run sync-data`)
assets/uses.json         Everyday uses + critical minerals (from ../data/uses.json, checked by ../data/validate-uses.mjs)
assets/us-states.json    Simplified state outlines (50 + DC, ~112 KB) built by `node scripts/build-us-states.js` from us-atlas (Census, public domain)
app.config.ts            App name, bundle id, permission strings
eas.json                 EAS build/submit profiles
```

## 1. Run it locally (Expo Go)

You need Node.js 22+ and the **Expo Go** app on your phone.

```bash
cd app
npm install
cp .env.example .env      # fill in the values (see below)
npm run sync-data         # copy ../data/minerals.json into the app (see "Encyclopedia data")
npx expo start            # scan the QR code with Expo Go (Android) or the Camera app (iOS)
```

- Your computer and phone must be on the same Wi-Fi. If that fails: `npx expo start --tunnel`.
- Every native module used (expo-camera, expo-image-picker, expo-image-manipulator, expo-sqlite,
  expo-file-system, expo-location, expo-sharing, expo-clipboard, expo-document-picker) ships inside Expo Go,
  so no development build is needed.
- The web build (`npm run web`) works for quick checks; the field notebook then uses localStorage.

### Environment variables

| Name | Meaning |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | Server URL, no trailing `/`, e.g. `https://mineral-api.example.com`. For a local server from a phone use `http://<your computer's LAN IP>:<port>`. |
| `EXPO_PUBLIC_APP_KEY` | Same value as the server's `APP_KEY`; sent as the `x-app-key` header. |

Anything starting with `EXPO_PUBLIC_` is **bundled into the app and is not secret**. It only discourages
casual abuse. Never put real secrets (e.g. the Anthropic API key) in the app — they live on the server only.

### Commands

```bash
npm run typecheck   # tsc --noEmit
npm test            # jest: normalization, next-test loop, notebook migration, feedback has no PII, encyclopedia,
                    #       study statistics (Wilson, McNemar, CSV, schema migration), compare table, location
npm run doctor      # expo-doctor
npm run sync-data   # ../data/minerals.json → assets/minerals.json (validates the v2 format)
npx expo export --platform android   # production bundle smoke test
```

### Encyclopedia data

`assets/minerals.json` currently holds a **3-mineral v2 placeholder** (quartz, calcite, magnetite).
The full English v2 dataset lives in `../data/minerals.json`; run `npm run sync-data` once it has been
converted to v2. The script refuses a v1 (Korean `name_ko`) file. The loader also reads a v1 asset without
crashing, so the app never breaks mid-conversion.

### Field notebook storage and migration

Entries are stored on the device only (SQLite key-value store; thumbnails in the app's document folder).
Notebooks written by the earlier Korean build (v1) are migrated in place the first time the notebook
opens: candidate names switch to the English name, confidence is derived from the top probability, known
observation strings are translated, and tests/verdict start empty. Unreadable entries are dropped.

## 2. Privacy (what leaves the phone)

- **Identify:** 1–3 resized JPEG photos + the observations/notes you entered + your answers in the test loop
  go to the server, which asks an AI model. The project does not keep photos.
- **Help improve accuracy (OFF by default):** when ON, marking an answer sends exactly this — no photos,
  no notes or typed text, no device/user ids:
  ```json
  { "app_version": "1.0.0", "photos_only_top": "quartz", "final_top": "calcite", "final_confidence": "medium",
    "tests_used": ["acid"], "user_label": "calcite", "user_verdict": "corrected" }
  ```
  Mineral ids and test names are forced to short lower-case slugs, so a typed correction can never be sent
  (it maps to an id only on an exact encyclopedia match; otherwise `user_label` is `null`). Sent once per
  specimen, fire-and-forget. This is covered by `__tests__/feedback.test.ts`.
- **Field notebook locality and location:** the place you type and the optional coordinates from
  "Add current location" (foreground permission, asked only when you tap it) are stored **only on the device**.
  They are never sent with an identification or with accuracy feedback. "Open geologic map" opens
  macrostrat.org in your browser with those coordinates — only when you tap it.
- **Minerals near you:** "Use my location" reads the position once (foreground permission) and finds the US
  state **on the phone** from bundled outlines; nothing is stored or sent. Only "Show local geology" sends the
  coordinates, rounded to 0.01° (~1 km), straight to Macrostrat's public API (University of Wisconsin–Madison).
  Location never goes to the GeoLens server.
- **Study mode:** specimens, true labels, notes and trials stay on the device. During a trial only the photos go
  to `/identify` (no observations, notes, specimen code or true label). Study data is never sent to `/feedback`;
  it leaves the device only when you export it yourself (CSV, summary, JSON backup).
- Store questionnaires — location: Google Play's data-safety form does not require declaring data that is
  processed only on the device and never sent off it; check the current wording when you fill it in. Apple's
  App Privacy answers likewise cover only data sent off the device. **Check:** "Show local geology" sends
  approximate location to Macrostrat on the user's tap — review whether the forms need "Approximate location",
  optional, not linked to identity, shared with a third party for app functionality.
- Store questionnaires: declare "Photos" collected for app functionality, not linked to identity, not used
  for tracking; and (if the toggle exists) "Other usage data", optional, not linked to identity.

## 3. Publishing (Yeseong's personal accounts)

Builds and submissions run in the cloud with **EAS** (Expo Application Services) — no Mac or Android Studio
needed. This repository contains no credentials; EAS creates and stores certificates and keys in Yeseong's
accounts.

### 3.1 Accounts

- **Expo account** (free): https://expo.dev/signup
- **Apple Developer Program**, individual enrollment (USD 99/year): https://developer.apple.com/programs/
  The App Store will list Yeseong's legal name as the seller.
- **Google Play Console**, personal account (USD 25 once): https://play.google.com/console
  Requires identity verification; new personal accounts must pass **closed testing** before production (3.6).

### 3.2 Values you must change (marked `TODO`)

`app.config.ts`:

- `APP_NAME = 'GeoLens'` — final name (also in `src/constants/app-info.ts`).
- `BUNDLE_ID = 'com.example.geolens'` → a unique id you own, e.g. `com.yeseong.geolens`.
  Used for both iOS `bundleIdentifier` and Android `package`. **It can never change after the first upload.**
- `EAS_PROJECT_ID` → the id created by `eas init` (or set the `EAS_PROJECT_ID` env var).
- `OWNER` → (optional) your Expo account name.
- Icons (`assets/images/icon.png`, `android-icon-*.png`) and splash (`splash-icon.png`) are template images.
- `VERSION` is the user-visible version (bump it, e.g. `1.0.1`); build numbers are auto-incremented by EAS.

`src/constants/app-info.ts`: `REPO_URL` (public GitHub repo) and `PRIVACY_URL` (hosted privacy policy —
both stores require one). Both are hidden in the app while empty.

### 3.3 One-time setup

```bash
npm install -g eas-cli          # or: npx eas-cli@latest <command>
eas login                       # Yeseong's Expo account
eas init                        # creates the project → put the projectId in app.config.ts
eas env:create --environment production --name EXPO_PUBLIC_API_URL --value https://<server> --visibility plaintext
eas env:create --environment production --name EXPO_PUBLIC_APP_KEY --value <APP_KEY> --visibility plaintext
# repeat for the preview / development environments
```

### 3.4 Build

```bash
eas build -p ios --profile production       # App Store (.ipa)
eas build -p android --profile production   # Google Play (.aab)
eas build -p android --profile preview      # installable .apk for friends / quick testing
```

On the first iOS build EAS asks for the Apple ID login and creates certificates and provisioning profiles.

### 3.5 Submit

```bash
eas submit -p ios --profile production       # App Store Connect → TestFlight
eas submit -p android --profile production   # Google Play (internal track, draft)
```

- **iOS:** create the app in App Store Connect first (same bundle id), test via TestFlight, then submit for
  review with a privacy policy URL and the App Privacy answers from section 2.
- **Android:** Google Play usually requires the **first AAB to be uploaded manually** in Play Console. After
  that, `eas submit` can upload automatically with a Google service-account key (created in Play Console,
  uploaded to EAS). Never commit that key file.

### 3.6 ⚠️ Google Play personal account: 12 testers × 14 consecutive days

Personal developer accounts created after November 2023 must, before they can apply for production access:

1. publish the app to a **Closed testing** track,
2. have **at least 12 testers opted in**,
3. keep them opted in for **14 consecutive days**.

(Organization accounts are exempt. Google changes these rules from time to time — check the Play Console
dashboard for the current numbers.)

**Step by step: recruiting and keeping 12+ testers**

1. **Plan for 15–20 people**, not 12 — someone always drops out, and falling below 12 can cost you days on
   the 14-day clock.
2. **Who to ask:** classmates, science/geology/robotics club members, family, teachers. Every tester needs a
   Google account (Gmail) and an **Android phone** (iPhones cannot join).
3. **Create a Google Group** (groups.google.com), e.g. `geolens-testers`, set to "anyone can ask to join" or
   add emails directly. A group is easier than pasting emails, and people can join themselves.
4. In Play Console → **Testing → Closed testing → Create track** (or use the default "Alpha"), add the Google
   Group as the tester list, upload the AAB (or promote the internal release), fill the store listing basics
   and send for review (closed-testing review is usually quick).
5. Copy the **opt-in link** from the track page. Send it with a short message:
   *"Please (1) open this link on your Android phone, (2) tap 'Become a tester', (3) install from the Play
   Store link, (4) keep it installed and stay opted in for at least 2 weeks. Try it on a few rocks and tell me
   what was confusing."*
6. **Track it:** keep a simple sheet (name, joined date, installed yes/no). Play Console shows the opted-in
   count on the track page. Do not remove testers or the group during the 14 days.
7. **Collect feedback** during the 14 days (a Google Form or a group chat) and ship at least one update to the
   closed track — the production application asks what you learned and changed.
8. After 14 days with 12+ testers: Play Console → **Dashboard → Apply for production**, answer the
   questionnaire (how you recruited testers, what feedback you got, what changed), then wait for review.

To use EAS for the closed track, set `submit.production.android.track` in `eas.json` to `"alpha"`, or promote
the internal release to closed testing in Play Console.

## 4. Study mode (validation study)

About → **Study mode** shows an **Open validation study** button (the study is not a tab).

1. **Specimens:** add each known specimen with a code (S01, S02…), its true mineral (picked from the encyclopedia,
   or "Other" + name), source and how you confirmed it.
2. **New trial:** pick the specimen by code (the true mineral is hidden), record angle (top / side / close-up /
   multiple angles), lighting (daylight / indoor warm / indoor cool / flash / low light), background (plain /
   cluttered) and take or choose 1–3 photos. Identification is blind: photos only. The photos-only top-3,
   probabilities, confidence and photo agreement are saved immediately. Then answer next best tests as usual and
   tap **Finish trial** (finishing with no tests is fine: after-tests = photos-only). Unfinished trials are kept
   but not analysed until finished.
3. **Analysis & export:** n trials / n specimens; top-1 and top-3 accuracy (photos only and after tests) with 95%
   Wilson score intervals; exact McNemar test on the paired top-1 results (b = photos right / after wrong,
   c = photos wrong / after right); calibration by confidence (accuracy vs mean top score); accuracy by
   lighting, angle and background; specimen-level accuracy (majority of a specimen's trials correct — trials of
   the same specimen are not independent); most-confused pairs and a confusion list. **Share CSV** (one row per
   trial), **Share/Copy summary**, and **JSON backup** export/import (backups have no photos; import merges by id).

   **Candidate scores are not probabilities.** The 0–100 number per candidate ranks candidates against each other;
   it is not a calibrated percent chance. The app shows it as "Score 58" / "58/100". CSV columns keep their
   historical names (`photo_p1..p3`, `final_p1..p3`), but they hold these scores; "mean top score" in the calibration table is the
   average of them, so compare it with accuracy only as a rough check.

Correctness: an encyclopedia specimen is correct when the candidate id equals its id; an "Other" specimen when the
candidate name matches exactly (case/spaces ignored). Data schema: `study:data` in the on-device KV store,
`schema: 1`, trials `v: 1` (see `src/lib/study-core.ts`).

## 5. Known limits / TODO

- Photos alone can't prove what a mineral is. Every result shows this disclaimer.
- The next-test loop runs on the live result screen only (it needs the full-size photos); field notebook
  entries keep only thumbnails, so you can mark the answer there but not run more tests.
- Accuracy feedback is sent once per specimen; changing the answer later is saved locally but not re-sent.
- Observation option strings (`src/lib/observations.ts`) must stay identical to the server prompt.
- TODO: `REPO_URL`, `PRIVACY_URL`. Bundle id, server URL, icon and splash are done (icon sources in `assets/icon-src/`).

## License

MIT © 2026 Yeseong. See the license text in the repository root.
