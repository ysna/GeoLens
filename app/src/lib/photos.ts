import raw from '../../assets/photos.json';

import { PHOTO_ASSETS } from './photo-assets';

/**
 * Real mineral photos (data/photos.json, synced into assets by `npm run sync-data`; how to add them:
 * data/PHOTOS.md). Pure loader (unit-tested): entries without a bundled image, a credit or an
 * allowed open license are dropped, so a bad entry never shows an uncredited photo.
 */

/**
 * Allowed licenses: CC0 1.0, public domain, and any version of CC BY or CC BY-SA (optionally with a
 * jurisdiction port such as "CC BY-SA 3.0 de"). Never NC or ND. Keep in sync with LICENSE_RE in
 * data/validate-photos.mjs.
 */
export const PHOTO_LICENSE_RE = /^(CC0 1\.0|Public domain|CC BY(-SA)? (1\.0|2\.0|2\.5|3\.0|4\.0)( [a-z]{2})?)$/;

export const isPhotoLicense = (l: string) => PHOTO_LICENSE_RE.test(l);

export type MineralPhoto = {
  file: string;
  /** require() id of the bundled image. */
  source: number;
  caption: string;
  credit: string;
  license: string;
  sourceUrl: string;
};

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export function loadPhotos(data: unknown, assets: Record<string, number>): Record<string, MineralPhoto[]> {
  const out: Record<string, MineralPhoto[]> = {};
  const photos = data && typeof data === 'object' ? (data as { photos?: unknown }).photos : null;
  if (!photos || typeof photos !== 'object' || Array.isArray(photos)) return out;
  for (const [id, list] of Object.entries(photos as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue;
    const ok: MineralPhoto[] = [];
    for (const x of list) {
      if (!x || typeof x !== 'object') continue;
      const p = x as Record<string, unknown>;
      const file = str(p.file);
      const credit = str(p.credit);
      const license = str(p.license);
      const url = str(p.source_url);
      if (!file || assets[file] == null || !credit) continue;
      if (!isPhotoLicense(license)) continue;
      ok.push({
        file,
        source: assets[file],
        caption: str(p.caption),
        credit,
        license,
        sourceUrl: /^https:\/\/\S+$/.test(url) ? url : '',
      });
    }
    if (ok.length) out[id] = ok;
  }
  return out;
}

const PHOTOS = loadPhotos(raw, PHOTO_ASSETS);

/** Photos of one mineral ([] when none yet; the page then shows the illustrated formula hero). */
export function photosFor(id: string | null | undefined): MineralPhoto[] {
  return (id && PHOTOS[id]) || [];
}

/** "Photo: Yeseong Na · CC BY 4.0" */
export function creditLine(p: Pick<MineralPhoto, 'credit' | 'license'>): string {
  return `${p.credit} · ${p.license}`;
}

export const MANY_APPEARANCES = 'One mineral, many appearances.';
