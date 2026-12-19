import { describe, expect, it } from '@jest/globals';
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

import { CLASSROOM_PACKAGE_PDF, CLASSROOM_TEACHER_GUIDE_PDF, classroomUrl, LESSONS } from '../src/lib/lessons';
import { creditLine, loadPhotos, photosFor } from '../src/lib/photos';

const ROOT = path.resolve(__dirname, '..', '..');
const VALIDATE = path.join(ROOT, 'data', 'validate-photos.mjs');
const MINERALS = path.join(ROOT, 'data', 'minerals.json');

describe('mineral photos loader', () => {
  const assets = { 'quartz-1.jpg': 11, 'quartz-2.jpg': 12 };
  it('keeps credited, openly licensed photos with a bundled image', () => {
    const out = loadPhotos(
      {
        version: 1,
        photos: {
          quartz: [
            { file: 'quartz-1.jpg', caption: 'Cluster', credit: 'Photo: Yeseong Na', license: 'CC BY 4.0' },
            { file: 'quartz-2.jpg', credit: 'Photo: A / Wikimedia Commons', license: 'CC BY-SA 4.0', source_url: 'https://commons.wikimedia.org/wiki/File:Q.jpg' },
          ],
        },
      },
      assets
    );
    expect(out.quartz.map((p) => p.source)).toEqual([11, 12]);
    expect(creditLine(out.quartz[0])).toBe('Photo: Yeseong Na · CC BY 4.0');
    expect(out.quartz[1].sourceUrl).toMatch(/^https:/);
  });

  it('drops photos with no image, no credit or a non-open license', () => {
    const out = loadPhotos(
      {
        photos: {
          quartz: [
            { file: 'missing.jpg', credit: 'x', license: 'CC0 1.0' },
            { file: 'quartz-1.jpg', credit: '', license: 'CC BY 4.0' },
            { file: 'quartz-2.jpg', credit: 'x', license: 'CC BY-NC 4.0' },
          ],
        },
      },
      assets
    );
    expect(out.quartz).toBeUndefined();
    expect(loadPhotos(null, assets)).toEqual({});
  });

  it('ships with an empty list (formula hero everywhere)', () => {
    expect(photosFor('quartz')).toEqual([]);
  });
});

describe('validate-photos.mjs', () => {
  const run = (data: unknown, files: string[] = []) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'photos-'));
    const img = path.join(dir, 'img');
    fs.mkdirSync(img);
    for (const f of files) fs.writeFileSync(path.join(img, f), 'jpeg');
    fs.writeFileSync(path.join(dir, 'photos.json'), JSON.stringify(data));
    try {
      execFileSync(process.execPath, [VALIDATE, path.join(dir, 'photos.json'), MINERALS, img], { stdio: 'pipe' });
      return true;
    } catch {
      return false;
    }
  };

  it('accepts the repo file', () => {
    expect(run(JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'photos.json'), 'utf8')))).toBe(true);
  });
  it('accepts a good entry and rejects bad ones', () => {
    const good = { file: 'quartz-1.jpg', credit: 'Photo: Yeseong Na', license: 'CC BY 4.0' };
    expect(run({ version: 1, photos: { quartz: [good] } }, ['quartz-1.jpg'])).toBe(true);
    expect(run({ version: 1, photos: { quartz: [good] } }, [])).toBe(false); // image missing
    expect(run({ version: 1, photos: { notamineral: [good] } }, ['quartz-1.jpg'])).toBe(false);
    expect(run({ version: 1, photos: { quartz: [{ ...good, license: 'CC BY-NC 4.0' }] } }, ['quartz-1.jpg'])).toBe(false);
    expect(run({ version: 1, photos: { quartz: [{ ...good, file: 'calcite-1.jpg' }] } }, ['calcite-1.jpg'])).toBe(false);
    expect(
      run({ version: 1, photos: { quartz: [{ ...good, source_url: 'https://commons.wikimedia.org/wiki/Quartz' }] } }, ['quartz-1.jpg'])
    ).toBe(false);
  });
});

describe('lessons', () => {
  it('has the five lessons in order with grades and minutes', () => {
    expect(LESSONS.map((l) => [l.n, l.title, l.grades, l.minutes])).toEqual([
      [1, 'Think Like a Mineralogist', '5–8', 30],
      [2, 'When AI Gets It Wrong', '7–12', 45],
      [3, 'The Geology Beneath Your Feet', '6–12', 45],
      [4, 'From Minerals to Modern Technology', '7–12', 45],
      [5, 'Responsible Rockhounding', '5–12', 30],
    ]);
  });
  it('links only to screens that exist', () => {
    for (const l of LESSONS) {
      expect(l.links.length).toBeGreaterThan(0);
      for (const link of l.links) {
        if (link.href === 'sample') continue;
        const route = String(link.href).replace(/^\//, '');
        const base = path.join(__dirname, '..', 'src', 'app', route);
        expect(fs.existsSync(`${base}.tsx`) || fs.existsSync(path.join(base, 'index.tsx'))).toBe(true);
      }
    }
  });
  it('every PDF it links is in docs/classroom (served by GitHub Pages)', () => {
    for (const f of [CLASSROOM_PACKAGE_PDF, CLASSROOM_TEACHER_GUIDE_PDF, ...LESSONS.map((l) => l.pdf)]) {
      expect(fs.existsSync(path.join(ROOT, 'docs', 'classroom', f))).toBe(true);
    }
    expect(classroomUrl(CLASSROOM_PACKAGE_PDF)).toBe('https://ysna.github.io/GeoLens/classroom/GeoLens-Classroom-Complete-Package.pdf');
  });
});
