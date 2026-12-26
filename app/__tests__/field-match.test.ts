import { describe, expect, it } from '@jest/globals';

import { bestFieldTest, EMPTY_LOOK, fieldHazards, fieldMatches, type Look } from '../src/lib/field-match';
import { getMineral, MINERALS } from '../src/lib/minerals';
import { EMPTY_OBSERVATIONS } from '../src/lib/observations';
import { isDestructiveTest } from '../src/lib/safety';
import type { Observations } from '../src/lib/types';

const obs = (o: Partial<Observations>): Observations => ({ ...EMPTY_OBSERVATIONS, ...o });
const look = (l: Partial<Look>): Look => ({ ...EMPTY_LOOK, ...l });
const ids = (o: Partial<Observations>, l: Partial<Look> = {}) =>
  fieldMatches(obs(o), look(l)).matches.map((m) => m.mineral.id);

describe('field match', () => {
  it('keeps every mineral when nothing is answered', () => {
    const r = fieldMatches(EMPTY_OBSERVATIONS, EMPTY_LOOK);
    expect(r.answers).toBe(0);
    expect(r.matches).toHaveLength(MINERALS.length);
  });

  it('separates classic look-alikes with field tests', () => {
    const calcite = ids({ hardness: 'Scratched by copper coin (2.5–3.5)', acid: 'Fizzes strongly' }, { luster: 'Not metallic' });
    expect(calcite.slice(0, 3)).toContain('calcite');
    expect(calcite).not.toContain('quartz');

    const magnetite = ids({ streak: 'black', magnetic: 'Strongly attracted' });
    expect(magnetite[0]).toBe('magnetite');

    const quartz = ids({ hardness: 'Not scratched by steel file (≥6.5)', acid: 'No reaction' }, { color: 'white' });
    expect(quartz.slice(0, 3)).toContain('quartz');
    expect(quartz).not.toContain('calcite');
  });

  it('never rules a mineral out by color', () => {
    const all = fieldMatches(EMPTY_OBSERVATIONS, look({ color: 'blue' }));
    expect(all.matches).toHaveLength(MINERALS.length);
    expect(getMineral(all.matches[0].mineral.id)!.colors.join(' ')).toMatch(/blue/);
  });

  it('shows near misses only when nothing fits', () => {
    const r = fieldMatches(
      obs({ streak: 'blue', hardness: 'Not scratched by steel file (≥6.5)', magnetic: 'Strongly attracted', acid: 'Fizzes strongly' }),
      EMPTY_LOOK,
    );
    expect(r.matches).toHaveLength(0);
    expect(r.nearly.every((m) => m.against === 1)).toBe(true);
    expect(fieldMatches(obs({ streak: 'black' }), EMPTY_LOOK).nearly).toHaveLength(0);
  });

  it('suggests an unanswered test that narrows the list, and stops when one is left', () => {
    const first = bestFieldTest(EMPTY_OBSERVATIONS, EMPTY_LOOK);
    expect(first).not.toBeNull();
    const o = obs({ hardness: 'Scratched by copper coin (2.5–3.5)' });
    expect(bestFieldTest(o, EMPTY_LOOK)).not.toBe('hardness');
    expect(bestFieldTest(EMPTY_OBSERVATIONS, EMPTY_LOOK, [getMineral('quartz')!])).toBeNull();
  });

  it('never suggests a dust-making test while a dust hazard leads', () => {
    const minerals = [getMineral('uraninite')!, getMineral('magnetite')!, getMineral('galena')!];
    expect(fieldHazards(fieldMatches(EMPTY_OBSERVATIONS, EMPTY_LOOK, minerals)).map((m) => m.id)).toEqual(['uraninite']);
    expect(isDestructiveTest(bestFieldTest(EMPTY_OBSERVATIONS, EMPTY_LOOK, minerals))).toBe(false);
  });
});
