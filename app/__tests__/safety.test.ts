import { describe, expect, it } from '@jest/globals';

import { getMineral, MINERALS, toMineral } from '../src/lib/minerals';
import { generateRound, identifyQuestion, isHazardous, makeRng, SAFE_CLUES, tellApartQuestion } from '../src/lib/quiz';
import { dustHazards, isDestructiveTest, safeNextTest, SAFETY_GUIDE } from '../src/lib/safety';
import type { Candidate, NextTest } from '../src/lib/types';

const cand = (id: string | null, probability = 30): Candidate => ({
  id,
  name: id ?? 'Slag',
  formula: '',
  probability,
  mohs: '',
  streak: '',
  luster: '',
  crystal_system: '',
  density: '',
  cleavage: '',
  formation_environment: '',
  why: '',
  look_alikes: [],
});
const nt = (test: string): NextTest => ({ test, question: 'Q?', how: '', options: ['A', 'B'] });

describe('hazard data', () => {
  it('classifies the asbestos, radioactive and toxic minerals', () => {
    for (const id of ['chrysotile', 'riebeckite', 'grunerite', 'tremolite', 'actinolite']) expect(getMineral(id)?.hazard).toBe('asbestos');
    for (const id of ['uraninite', 'autunite', 'torbernite', 'monazite', 'allanite']) expect(getMineral(id)?.hazard).toBe('radioactive');
    for (const id of ['galena', 'cinnabar', 'realgar', 'orpiment', 'arsenopyrite', 'chalcanthite']) expect(getMineral(id)?.hazard).toBe('toxic');
    expect(getMineral('quartz')?.hazard).toBe('none');
    for (const m of MINERALS) if (m.toxic || m.radioactive) expect(m.hazard).not.toBe('none');
  });
  it('derives a hazard for an older asset without the field', () => {
    expect(toMineral({ id: 'x', name: 'X', radioactive: true, toxic: true })?.hazard).toBe('radioactive');
    expect(toMineral({ id: 'y', name: 'Y', toxic: true })?.hazard).toBe('toxic');
    expect(toMineral({ id: 'z', name: 'Z', hazard: 'bogus' })?.hazard).toBe('none');
  });
});

describe('no destructive tests near asbestos / radioactive candidates', () => {
  it('knows which tests are destructive', () => {
    for (const t of ['streak', 'hardness', 'scratch', 'acid', 'vinegar']) expect(isDestructiveTest(t)).toBe(true);
    for (const t of ['magnetic', 'magnet', 'weight', 'uv', 'cleavage', '']) expect(isDestructiveTest(t)).toBe(false);
  });
  it('suppresses streak / hardness / acid when chrysotile or uraninite is in the top 3', () => {
    const cs = [cand('serpentine', 50), cand('chrysotile', 30)];
    expect(dustHazards(cs).map((m) => m.id)).toEqual(['chrysotile']);
    for (const t of ['streak', 'hardness', 'acid']) expect(safeNextTest(nt(t), cs)).toBeNull();
    for (const t of ['magnetic', 'weight', 'uv']) expect(safeNextTest(nt(t), cs)?.test).toBe(t);
    expect(safeNextTest(nt('streak'), [cand('quartz'), cand('galena'), cand('uraninite')])).toBeNull();
  });
  it('leaves toxic-only and ordinary candidates alone', () => {
    expect(safeNextTest(nt('streak'), [cand('galena'), cand('quartz')])?.test).toBe('streak');
    expect(safeNextTest(nt('acid'), [cand(null), cand('calcite')])?.test).toBe('acid');
    expect(safeNextTest(null, [cand('chrysotile')])).toBeNull();
  });
  it('guide bullets are short and never suggest tasting', () => {
    expect(SAFETY_GUIDE.map((s) => s.id)).toEqual(['taste', 'asbestos', 'radioactive', 'toxic', 'testing', 'dust']);
    for (const s of SAFETY_GUIDE) for (const b of s.bullets) expect(b.length).toBeLessThanOrEqual(95);
  });
});

describe('quiz safety', () => {
  const hazards = MINERALS.filter(isHazardous);

  it('never builds a tell-apart question with a hazardous mineral', () => {
    const rng = makeRng(3);
    for (const m of hazards) expect(tellApartQuestion(rng, m)).toBeNull();
    for (let seed = 1; seed <= 300; seed++)
      for (const q of generateRound({ seed }))
        if (q.type === 'tell-apart') {
          expect(isHazardous(getMineral(q.aId)!)).toBe(false);
          expect(isHazardous(getMineral(q.bId)!)).toBe(false);
        }
  });

  it('identify questions about hazardous minerals use only non-destructive clues', () => {
    let built = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const rng = makeRng(seed);
      for (const m of hazards) {
        const q = identifyQuestion(rng, m);
        if (!q) continue;
        built++;
        for (const c of q.clues) expect(SAFE_CLUES).toContain(c.kind);
        expect(q.explain.join(' ')).not.toMatch(/streak|Mohs|scratch|fizz|acid/i);
        expect(q.options[q.answerIndex].id).toBe(m.id);
      }
    }
    expect(built).toBeGreaterThan(0);
  });

  it('a round that includes chrysotile stays safe', () => {
    const q = generateRound({ seed: 9, include: 'chrysotile' })[0];
    if (q.type === 'identify' && q.targetId === 'chrysotile') for (const c of q.clues) expect(SAFE_CLUES).toContain(c.kind);
    else expect(q.type).toBe('identify'); // tell-apart is never allowed for it
  });
});
