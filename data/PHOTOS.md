# Real mineral photos

`data/photos.json` maps a mineral id to a list of photos. When a mineral has photos, its
encyclopedia page shows a swipeable photo strip (with "One mineral, many appearances." when there
are two or more) instead of the illustrated formula hero. Every photo shows its credit and license.

```json
{
  "version": 1,
  "photos": {
    "quartz": [
      { "file": "quartz-1.jpg", "caption": "Clear crystal cluster", "credit": "Photo: Yeseong Na", "license": "CC BY 4.0" },
      { "file": "quartz-2.jpg", "caption": "Rose quartz", "credit": "Photo: Jane Doe / Wikimedia Commons",
        "license": "CC BY-SA 4.0", "source_url": "https://commons.wikimedia.org/wiki/File:Example.jpg" }
    ]
  }
}
```

- Images: `app/assets/minerals/<id>-<n>.jpg`, at most 800 px on the long edge, JPEG quality ≈ 80
  (≤ 400 KB each). Up to 6 per mineral. Caption ≤ 80 characters (optional).
- Licenses allowed: `CC0 1.0`, `Public domain`, and any version of `CC BY` or `CC BY-SA`
  (`1.0`, `2.0`, `2.5`, `3.0`, `4.0`, optionally a port such as `CC BY-SA 3.0 de`), written exactly so.
  Nothing else (no "NC", no "ND", no "all rights reserved", no images found by web search).
- `docs/PHOTO_CREDITS.md` lists every bundled photo (file, mineral, author, license, source link);
  `npm run sync-data` regenerates it, including the two "Try a sample" photos
  (`app/assets/sample/credits.json`).
- `data/validate-photos.mjs` checks all of this; `npm run sync-data` runs it, copies the file to
  `app/assets/photos.json` and regenerates `app/src/lib/photo-assets.ts` (the bundled images).

The easiest way: `app/scripts/add_photo.py` resizes, strips EXIF (including GPS location), names
the file and appends the entry. Needs Pillow (`pip install pillow`).

## Yeseong's own specimens

1. Photograph the specimen in daylight on a plain background; fill the frame.
2. Add it:
   ```sh
   python3 app/scripts/add_photo.py quartz ~/Pictures/quartz.jpg --own --caption "Clear crystal cluster"
   ```
   `--own` sets the credit `Photo: Yeseong Na` and the license `CC BY 4.0`
   (shown as "Photo: Yeseong Na · CC BY 4.0"). No `source_url` is needed.
3. `cd app && npm run sync-data`, then check the mineral page.

## Wikimedia Commons photos

1. Open the photo's **file page** on commons.wikimedia.org (`…/wiki/File:…`).
2. Check the license box on that page. Use it only if it is CC0, CC BY or CC BY-SA (any of the
   versions above) or public domain. Skip anything else.
3. Record the **author** exactly as the page asks to be credited, the **license and version**, and
   the **file page URL**.
4. Download the original, then:
   ```sh
   python3 app/scripts/add_photo.py calcite ~/Downloads/Calcite.jpg \
     --credit "Photo: <author> / Wikimedia Commons" --license "CC BY-SA 4.0" \
     --source-url "https://commons.wikimedia.org/wiki/File:<name>.jpg"
   ```
5. `cd app && npm run sync-data`.

CC BY-SA photos are only resized (not otherwise changed); if you crop or edit one, the edited
version stays under CC BY-SA and the credit should say "(cropped)".
