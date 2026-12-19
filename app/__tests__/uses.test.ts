import Ionicons from '@expo/vector-icons/Ionicons';
import { describe, expect, it } from '@jest/globals';

import raw from '../assets/uses.json';
import { getMineral } from '../src/lib/minerals';
import { CRITICAL, getTheme, loadCritical, loadThemes, USE_THEMES, usedIn } from '../src/lib/uses';

const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7AF\uD7B0-\uD7FF]/;

describe('everyday uses', () => {
  it('loads all seven themes, none empty, every source id known', () => {
    expect(USE_THEMES.map((t) => t.id)).toEqual(['smartphone', 'ev', 'wind-solar', 'buildings', 'home', 'medicine', 'jewelry']);
    for (const t of USE_THEMES) {
      expect(t.items.length).toBeGreaterThanOrEqual(3);
      expect(t.questions.length).toBeGreaterThanOrEqual(3);
      expect(t.questions.length).toBeLessThanOrEqual(5);
      for (const it of t.items) {
        expect(it.minerals.length).toBeGreaterThan(0);
        expect(it.does.split(/\s+/).length).toBeLessThanOrEqual(12);
      }
    }
    // The raw file references only real encyclopedia ids (the loader would silently drop others).
    const ids = [
      ...raw.themes.flatMap((t) => t.items.flatMap((i) => i.minerals)),
      ...raw.critical.cards.flatMap((c) => ('minerals' in c ? (c.minerals as string[]) : [])),
    ];
    for (const id of ids) expect(getMineral(id)?.id).toBe(id);
  });

  it('uses only drawable icons', () => {
    const glyphs = Ionicons.glyphMap as Record<string, number>;
    for (const t of USE_THEMES) expect(glyphs[t.icon]).toBeDefined();
    for (const c of CRITICAL.cards) expect(glyphs[c.icon]).toBeDefined();
  });

  it('has the critical-minerals topic with questions', () => {
    expect(CRITICAL.cards.map((c) => c.id)).toEqual(['what-is-critical', 'rare-earths', 'separation', 'impacts']);
    expect(CRITICAL.questions.length).toBeGreaterThanOrEqual(3);
    const ree = CRITICAL.cards.find((c) => c.id === 'rare-earths')!;
    expect(ree.minerals).toEqual(['bastnasite', 'monazite', 'xenotime']);
    expect(ree.body.join(' ')).toMatch(/15 lanthanides.*scandium and yttrium/);
  });

  it('is English-only, with no "AI"/"model" wording', () => {
    const text = JSON.stringify(raw);
    expect(HANGUL.test(text)).toBe(false);
    expect(/\bAI\b|\bmodels?\b/i.test(text)).toBe(false);
  });

  it('finds where a mineral is used', () => {
    const q = usedIn('quartz');
    expect(q.map((u) => u.theme.id)).toEqual(['smartphone', 'wind-solar', 'buildings', 'home', 'jewelry']);
    expect(q[0].materials).toEqual(['Silicon']);
    expect(usedIn('bastnasite').map((u) => u.theme.id)).toEqual(['smartphone', 'ev', 'wind-solar']);
    expect(usedIn('olivine')).toEqual([]);
    expect(getTheme('smartphone')?.items.find((i) => i.material === 'Tantalum')?.minerals).toEqual(['columbite-tantalite']);
  });

  it('drops unknown minerals and empty themes in the tolerant loader', () => {
    const data = {
      themes: [
        { id: 'a', title: 'A', items: [{ material: 'X', does: 'y', minerals: ['quartz', 'unobtainium'] }] },
        { id: 'b', title: 'B', items: [] },
        null,
      ],
      critical: { cards: [{ title: 'C', body: ['p'], minerals: ['nope'] }], questions: ['Why?'] },
    };
    const themes = loadThemes(data);
    expect(themes).toHaveLength(1);
    expect(themes[0].items[0].minerals).toEqual(['quartz']);
    expect(themes[0].icon).toBe('earth-outline');
    expect(loadCritical(data).cards[0].minerals).toEqual([]);
    expect(loadThemes(null)).toEqual([]);
  });
});
