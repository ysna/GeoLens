#!/usr/bin/env python3
"""
Add a real mineral photo: resize to an 800 px long edge, save as JPEG (quality 80, no EXIF/GPS),
write app/assets/minerals/<id>-<n>.jpg and append an entry to data/photos.json.
See data/PHOTOS.md. Needs Pillow (pip install pillow).

  # Your own photo (credit "Photo: Yeseong Na", CC BY 4.0):
  python3 app/scripts/add_photo.py quartz ~/Pictures/quartz.jpg --own --caption "Clear crystal cluster"

  # Wikimedia Commons (CC0 / CC BY / CC BY-SA only; link the File: page):
  python3 app/scripts/add_photo.py calcite calcite.jpg --credit "Photo: Jane Doe / Wikimedia Commons" \
      --license "CC BY-SA 4.0" --source-url "https://commons.wikimedia.org/wiki/File:Calcite.jpg"

Then run: cd app && npm run sync-data
"""
import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "photos.json"
MINERALS = ROOT / "data" / "minerals.json"
ASSETS = ROOT / "app" / "assets" / "minerals"
# Same rule as LICENSE_RE in data/validate-photos.mjs: CC0, public domain, any CC BY / CC BY-SA version.
LICENSE_RE = re.compile(r"^(CC0 1\.0|Public domain|CC BY(-SA)? (1\.0|2\.0|2\.5|3\.0|4\.0)( [a-z]{2})?)$")
OWN_CREDIT = "Photo: Yeseong Na"
OWN_LICENSE = "CC BY 4.0"
LONG_EDGE = 800
QUALITY = 80


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("mineral_id")
    ap.add_argument("image")
    ap.add_argument("--caption", default="")
    ap.add_argument("--own", action="store_true", help=f'credit "{OWN_CREDIT}", license {OWN_LICENSE}')
    ap.add_argument("--credit")
    ap.add_argument("--license", help='e.g. "CC BY-SA 3.0", "CC BY 2.0", "CC0 1.0", "Public domain"')
    ap.add_argument("--source-url", default="")
    a = ap.parse_args()

    try:
        from PIL import Image, ImageOps
    except ImportError:
        print("Needs Pillow: pip install pillow", file=sys.stderr)
        return 1

    ids = {m["id"] for m in json.loads(MINERALS.read_text())}
    if a.mineral_id not in ids:
        print(f"Unknown mineral id: {a.mineral_id}", file=sys.stderr)
        return 1
    credit = OWN_CREDIT if a.own else a.credit
    license_ = OWN_LICENSE if a.own else a.license
    if not credit or not license_:
        print("Give --own, or both --credit and --license.", file=sys.stderr)
        return 1
    if not a.own and not a.source_url.startswith("https://"):
        print("Photos that are not your own need --source-url (the https file page).", file=sys.stderr)
        return 1
    if not LICENSE_RE.match(license_):
        print("License must be CC0 1.0, Public domain, or CC BY / CC BY-SA with a version (no NC/ND).", file=sys.stderr)
        return 1
    if len(a.caption) > 80:
        print("Caption: 80 characters at most.", file=sys.stderr)
        return 1

    data = json.loads(DATA.read_text())
    lst = data["photos"].setdefault(a.mineral_id, [])
    used = {p["file"] for p in lst}
    n = 1
    while f"{a.mineral_id}-{n}.jpg" in used or (ASSETS / f"{a.mineral_id}-{n}.jpg").exists():
        n += 1
    name = f"{a.mineral_id}-{n}.jpg"

    img = ImageOps.exif_transpose(Image.open(a.image)).convert("RGB")  # applies rotation, drops EXIF/GPS
    img.thumbnail((LONG_EDGE, LONG_EDGE), Image.LANCZOS)
    ASSETS.mkdir(parents=True, exist_ok=True)
    img.save(ASSETS / name, "JPEG", quality=QUALITY, optimize=True, progressive=True)

    entry = {"file": name, "caption": a.caption, "credit": credit, "license": license_}
    if a.source_url:
        entry["source_url"] = a.source_url
    lst.append(entry)
    DATA.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    size = (ASSETS / name).stat().st_size // 1000
    print(f"Added app/assets/minerals/{name} ({img.width}x{img.height}, {size} KB). Now run: cd app && npm run sync-data")
    return 0


if __name__ == "__main__":
    sys.exit(main())
