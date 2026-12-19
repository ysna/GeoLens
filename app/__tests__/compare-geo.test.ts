import { describe, expect, it } from '@jest/globals';

import { buildComparison, rowForTest } from '../src/lib/compare';
import { formatCoords, geologicMapUrl, migrateCoords } from '../src/lib/geo';
import { migrateRecord } from '../src/lib/history-core';
import { loadMinerals, toMineral } from '../src/lib/minerals';
import { normalizeCandidate, normalizeIdentifyResult } from '../src/lib/normalize';
import type { Candidate } from '../src/lib/types';

const cand = (patch: Partial<Candidate>): Candidate => ({
  id: null, name: 'X', formula: '', probability: 0, mohs: '', streak: '', luster: '', crystal_system: '', density: '',
  cleavage: '', formation_environment: '', why: '', look_alikes: [], ...patch,
});

describe('compare', () => {
  const minerals = loadMinerals([
    { id: 'calcite', name: 'Calcite', formula: 'CaCO3', mohs_min: 3, mohs_max: 3, streak: 'white', luster: 'vitreous',
      cleavage: 'perfect rhombohedral', magnetic: 'none', acid_reaction: 'fizzes strongly', density_min: 2.71, density_max: 2.71 },
    { id: 'quartz', name: 'Quartz', formula: 'SiO2', mohs_min: 7, mohs_max: 7, streak: 'white', luster: 'Vitreous',
      cleavage: 'none', magnetic: 'none', acid_reaction: 'none', density_min: 2.65, density_max: 2.65 },
  ]);
  const lookup = (id: string | null) => minerals.find((m) => m.id === id);

  it('flags differing rows and the row the next test checks', () => {
    const c = buildComparison(
      [cand({ id: 'calcite', name: 'Calcite' }), cand({ id: 'quartz', name: 'Quartz' }), cand({ name: 'Glass', mohs: '5.5' })],
      'acid',
      lookup
    );
    expect(c.columns.map((x) => x.fromEncyclopedia)).toEqual([true, true, false]);
    const row = (k: string) => c.rows.find((r) => r.key === k)!;
    expect(row('streak').differs).toBe(false); // white vs white, glass blank
    expect(row('luster').differs).toBe(false); // case-insensitive
    expect(row('mohs')).toMatchObject({ values: ['3', '7', '5.5'], differs: true });
    expect(row('acid')).toMatchObject({ differs: true, tested: true });
    expect(c.rows.some((r) => r.key === 'fluorescence')).toBe(false); // all blank -> omitted
  });
  it('maps test keys to properties', () => {
    expect(rowForTest('streak')).toBe('streak');
    expect(rowForTest('hardness')).toBe('mohs');
    expect(rowForTest('magnet')).toBe('magnetism');
    expect(rowForTest('vinegar')).toBe('acid');
    expect(rowForTest('weight')).toBe('density');
    expect(rowForTest('uv')).toBe('fluorescence');
    expect(rowForTest('smell')).toBeNull();
    expect(rowForTest(null)).toBeNull();
  });
});

describe('v3 fields are optional', () => {
  it('candidate cleavage / formation_environment', () => {
    expect(normalizeCandidate({ name: 'Calcite' })).toMatchObject({ cleavage: '', formation_environment: '' });
    expect(
      normalizeCandidate({ name: 'Calcite', cleavage: ' perfect rhombohedral ', formation_environment: 'Sedimentary.' })
    ).toMatchObject({ cleavage: 'perfect rhombohedral', formation_environment: 'Sedimentary.' });
  });
  it('mineral environments / formation / composition', () => {
    const old = toMineral({ id: 'quartz', name: 'Quartz' })!;
    expect(old).toMatchObject({ environments: [], formation: '', composition: [], composition_note: '' });
    const m = toMineral({
      id: 'quartz', name: 'Quartz', environments: ['Igneous', 3, 'hydrothermal'], formation: 'f',
      composition: [{ element: 'Si', wt_pct: 46.74 }, { element: 'O', wt_pct: 53.26 }, { element: 'X', wt_pct: 'bad' }, null],
      composition_note: '',
    })!;
    expect(m.environments).toEqual(['igneous', 'hydrothermal']);
    expect(m.composition).toEqual([{ element: 'O', wt_pct: 53.26 }, { element: 'Si', wt_pct: 46.74 }]);
  });
});

describe('field notebook location', () => {
  it('builds the macrostrat link and formats coordinates', () => {
    expect(geologicMapUrl({ lat: 37.5665, lon: 126.978 })).toBe('https://macrostrat.org/map/#x=126.978&y=37.5665&z=10');
    expect(formatCoords({ lat: -33.86, lon: -151.2 })).toBe('33.86000° S, 151.20000° W');
  });
  it('validates stored coordinates', () => {
    expect(migrateCoords({ lat: 91, lon: 0 })).toBeNull();
    expect(migrateCoords({ lat: '1', lon: 0 })).toBeNull();
    expect(migrateCoords({ lat: 1, lon: 2, at: 3 })).toEqual({ lat: 1, lon: 2, accuracyM: null, at: 3 });
  });
  it('v2 records keep locality and coords; old v2 records get none', () => {
    const base = {
      v: 2, id: 'a', createdAt: 1, thumbnails: [], observations: {}, tests: [],
      result: normalizeIdentifyResult({ candidates: [{ id: 'quartz', name: 'Quartz', probability: 70 }] }),
    };
    expect(migrateRecord(base)).toMatchObject({ locality: null, coords: null });
    expect(migrateRecord({ ...base, locality: 'Creek', coords: { lat: 1, lon: 2, accuracyM: 5, at: 9 } })).toMatchObject({
      locality: 'Creek',
      coords: { lat: 1, lon: 2, accuracyM: 5, at: 9 },
    });
  });
});
