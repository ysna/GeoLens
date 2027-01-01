/// <reference types="node" />
import { describe, expect, it } from '@jest/globals';
import fs from 'fs';
import path from 'path';

const APP = path.join(__dirname, '../src/app');
const read = (p: string) => fs.readFileSync(path.join(APP, p), 'utf8');

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e: fs.Dirent) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

describe('navigation', () => {
  const layout = read('(tabs)/_layout.tsx');

  it('declares exactly five tabs: Identify | Near you | Learn | Notebook | About', () => {
    const names = [...layout.matchAll(/<Tabs\.Screen\s+name="([^"]+)"/g)].map((m) => m[1]);
    expect(names).toEqual(['index', 'near', 'learn', 'history', 'settings']);
    const titles = [...layout.matchAll(/^\s+title: '([^']+)'/gm)].map((m) => m[1]);
    expect(titles).toEqual(['Identify', 'Near you', 'Learn', 'Notebook', 'About']);
    expect(layout).not.toMatch(/headerRight/);
  });

  it('has no other screen files inside the tab group', () => {
    const files = fs.readdirSync(path.join(APP, '(tabs)')).sort();
    expect(files).toEqual(['_layout.tsx', 'history.tsx', 'index.tsx', 'learn.tsx', 'near.tsx', 'settings.tsx']);
  });

  it('every literal router path points at a screen', () => {
    const routes = new Set(
      walk(APP)
        .filter((f) => f.endsWith('.tsx') && !path.basename(f).startsWith('_'))
        .map((f) =>
          '/' +
          path
            .relative(APP, f)
            .replace(/\\/g, '/')
            .replace(/\.tsx$/, '')
            .replace(/\([^)]+\)\//g, '')
            .replace(/(^|\/)index$/, '')
        )
        .map((r) => (r === '/' ? r : r.replace(/\/$/, '')))
    );
    const src = walk(path.join(__dirname, '../src')).filter((f) => /\.tsx?$/.test(f));
    const used = new Set<string>();
    for (const f of src) {
      const text = fs.readFileSync(f, 'utf8');
      for (const m of text.matchAll(/(?:router\.(?:push|navigate|replace)\(|pathname: |href[=:] ?\{?|href: )'(\/[^']*)'/g)) used.add(m[1]);
    }
    expect(used.size).toBeGreaterThan(5);
    for (const u of used) expect([u, routes.has(u)]).toEqual([u, true]);
  });
});
