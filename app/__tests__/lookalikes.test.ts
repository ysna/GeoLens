import { describe, expect, it } from '@jest/globals';

import { getSet, loadSets, LOOKALIKE_SETS, setForCandidates, setRows, setsFor } from '../src/lib/lookalikes';
import { getMineral } from '../src/lib/minerals';
import type { Candidate } from '../src/lib/types';

const cand = (id: string | null): Candidate => ({
  id, name: id ?? '?', formula: '', probability: 30, mohs: '', streak: '', luster: '', crystal_system: '',
  density: '', cleavage: '', formation_environment: '', why: '', look_alikes: [],
});

describe('look-alike sets', () => {
  it('loads the bundled sets, including the required pairs', () => {
    expect(LOOKALIKE_SETS.length).toBeGreaterThanOrEqual(11);
    const pairs = LOOKALIKE_SETS.map((s) => [...s.minerals].sort().join('+'));
    for (const p of ['calcite+quartz', 'gold+pyrite', 'hematite+magnetite', 'gypsum+talc', 'fluorite+quartz', 'orthoclase+quartz', 'aragonite+calcite'])
      expect(pairs).toContain(p);
    expect(getSet('calcite-aragonite')?.polymorph).toBe(true);
  });

  it('builds a full table with a decisive row and no blanks', () => {
    for (const s of LOOKALIKE_SETS) {
      const rows = setRows(s);
      expect(rows.some((r) => r.decisive)).toBe(true);
      for (const r of rows) {
        expect(r.values).toHaveLength(s.minerals.length);
        r.values.forEach((v) => expect(v).not.toBe('—'));
      }
    }
    const gp = setRows(getSet('gold-pyrite')!);
    expect(gp.find((r) => r.key === 'streak')).toMatchObject({ decisive: true, values: ['Golden yellow', 'Greenish-black'] });
    expect(gp.find((r) => r.key === 'tenacity')?.values[0]).toMatch(/bends/);
    expect(gp.find((r) => r.key === 'density')?.values[1]).toBe('4.95–5.1 g/cm³');
  });

  it('never picks a destructive best test for a set with a hazardous mineral', () => {
    for (const s of LOOKALIKE_SETS)
      if (s.minerals.some((id) => getMineral(id)?.hazard !== 'none')) expect(['magnet', 'heft', 'uv', 'visual']).toContain(s.best_test.test);
  });

  it('finds sets for a mineral and for the top two candidates', () => {
    expect(setsFor('pyrite').map((s) => s.id).sort()).toEqual(['gold-pyrite', 'pyrite-chalcopyrite']);
    expect(setsFor('olivine')).toEqual([]);
    expect(setForCandidates([cand('pyrite'), cand('gold'), cand('quartz')])?.id).toBe('gold-pyrite');
    expect(setForCandidates([cand('pyrite'), cand('quartz'), cand('gold')])).toBeUndefined();
    expect(setForCandidates([cand('pyrite'), cand(null)])).toBeUndefined();
    expect(setForCandidates([cand('pyrite')])).toBeUndefined();
  });

  it('drops malformed sets', () => {
    expect(loadSets(null)).toEqual([]);
    expect(
      loadSets({
        sets: [
          { id: 'a', title: 'A', minerals: ['quartz', 'nope'], properties: [{ key: 'hardness' }, { key: 'streak' }], best_test: { test: 'acid', text: '' } },
          { id: 'b', title: 'B', minerals: ['quartz', 'calcite'], properties: [{ key: 'hardness' }], best_test: { test: 'acid', text: '' } },
          { id: 'c', title: 'C', minerals: ['quartz', 'calcite'], properties: [{ key: 'hardness' }, { key: 'acid' }], best_test: { test: 'lick', text: '' } },
          { id: 'd', title: 'D', minerals: ['quartz', 'calcite'], properties: [{ key: 'hardness' }, { key: 'acid' }], best_test: { test: 'acid', text: 'x' } },
        ],
      }).map((s) => s.id),
    ).toEqual(['d']);
  });
});
