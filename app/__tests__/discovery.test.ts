import { describe, expect, it } from '@jest/globals';

import {
  agreementOf,
  clueFit,
  discoveryStats,
  evidenceTable,
  followTheEvidence,
  formatMysteryNumber,
  habitOf,
  hypothesisOptions,
  isHazard,
  loadDiscovery,
  mysteryEligible,
  mysteryFor,
  mysteryNumber,
  mysteryScore,
  narrowRange,
  observationFit,
  observationTable,
  predictionCorrect,
  saveMysteryPlay,
  saveOwnHypothesis,
  scratchOutcome,
  scratchText,
  stepEvidence,
  withTestAnswers,
  type MysteryPlay,
} from '../src/lib/discovery';
import { memoryKV } from '../src/lib/history-core';
import { EMPTY_OBSERVATIONS } from '../src/lib/observations';
import { getMineral, loadMinerals, MINERALS } from '../src/lib/minerals';
import type { IdentifyResult, Mineral } from '../src/lib/types';

const M = (id: string) => {
  const m = getMineral(id);
  if (!m) throw new Error(`missing ${id}`);
  return m;
};

/** A synthetic mineral for edge cases (ranges, directional hardness). */
const fake = (over: Partial<Mineral> & Record<string, unknown>): Mineral =>
  loadMinerals([{ ...JSON.parse(JSON.stringify(rawOf('quartz'))), ...over }])[0];
function rawOf(id: string) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require('../assets/minerals.json') as { id: string }[]).find((m) => m.id === id)!;
}

describe('mystery selection', () => {
  it('numbers days from 2026-01-01', () => {
    expect(mysteryNumber(new Date(2026, 0, 1, 10))).toBe(1);
    expect(mysteryNumber(new Date(2026, 0, 12, 23))).toBe(12);
    expect(mysteryNumber(new Date(2026, 11, 19))).toBe(353);
    expect(formatMysteryNumber(12)).toBe('#012');
    expect(formatMysteryNumber(353)).toBe('#353');
  });

  it('is deterministic per number', () => {
    expect(mysteryFor(12).id).toBe(mysteryFor(12).id);
    expect(mysteryFor(0).id).toBeDefined();
    expect(mysteryFor(-5).id).toBeDefined();
  });

  it('never picks a hazard mineral, and cycles through every eligible one', () => {
    const eligible = MINERALS.filter(mysteryEligible);
    expect(eligible.length).toBeGreaterThan(40);
    const seen = new Set<string>();
    for (let n = 1; n <= eligible.length; n++) {
      const m = mysteryFor(n);
      expect(isHazard(m)).toBe(false);
      expect(m.toxic || m.radioactive || m.safety_note).toBeFalsy();
      seen.add(m.id);
    }
    expect(seen.size).toBe(eligible.length);
  });

  it('treats the optional hazard field, flags and safety notes as hazards', () => {
    expect(isHazard(fake({ id: 'x1', hazard: 'asbestos' }))).toBe(true);
    const withField = { ...fake({ id: 'x2' }), hazard: 'asbestos' } as Mineral;
    expect(isHazard(withField)).toBe(true); 
    expect(isHazard({ ...fake({ id: 'x3' }), hazard: 'none' } as Mineral)).toBe(false);
    expect(isHazard(fake({ id: 'x4', toxic: true }))).toBe(true);
    expect(isHazard(fake({ id: 'x5', radioactive: true }))).toBe(true);
    expect(isHazard(fake({ id: 'x6', safety_note: 'Do not lick.' }))).toBe(true);
    expect(isHazard(M('quartz'))).toBe(false);
    const pool = [fake({ id: 'safe1' }), fake({ id: 'bad', toxic: true })];
    for (let n = 1; n < 10; n++) expect(mysteryFor(n, pool).id).toBe('safe1');
  });
});

describe('evidence from data', () => {
  it('derives look, luster, streak and extras without naming the mineral', () => {
    const q = M('quartz');
    expect(habitOf(q)).toMatch(/six-sided/i);
    expect(stepEvidence(q, 'look')[0]).toMatch(/^Colors: colorless/);
    expect(stepEvidence(q, 'luster')[0]).toBe('Vitreous (glassy)');
    expect(stepEvidence(q, 'streak')[0]).toBe('White streak');
    expect(stepEvidence(M('calcite'), 'acid')[0]).toBe('Fizzes in dilute acid');
    expect(stepEvidence(M('magnetite'), 'magnet')[0]).toBe('Strongly attracted');
    expect(stepEvidence(M('galena'), 'heft')[0]).toBe('Heavy for its size');
    for (const m of MINERALS.filter(mysteryEligible)) {
      const all = (['look', 'luster', 'streak', 'acid', 'magnet', 'heft', 'uv'] as const).flatMap((s) => stepEvidence(m, s));
      for (const line of all) {
        // Whole words only: "golden yellow" is a fair color for gold.
        const word = (w: string) => new RegExp(`\\b${w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
        // Native metals are named after their color (gold, silver, copper): that's allowed.
        if (!['gold', 'silver', 'copper'].includes(m.id)) expect(line.toLowerCase()).not.toMatch(word(m.name));
        for (const a of m.aliases) if (a.length > 3) expect(line.toLowerCase()).not.toMatch(word(a));
      }
    }
  });

  it('scores predictions', () => {
    expect(predictionCorrect(M('galena'), 'luster', 'Metallic')).toBe(true);
    expect(predictionCorrect(M('quartz'), 'luster', 'Metallic')).toBe(false);
    expect(predictionCorrect(M('hematite'), 'streak', 'Colored')).toBe(true);
    expect(predictionCorrect(M('quartz'), 'hardness', 'Hard (over 5.5)')).toBe(true);
    expect(predictionCorrect(M('calcite'), 'acid', 'Fizzes')).toBe(true);
  });
});

describe('scratch tests', () => {
  it('compares tools with single values', () => {
    expect(scratchOutcome(M('quartz'), 'file')).toBe('resists');
    expect(scratchOutcome(M('quartz'), 'glass')).toBe('resists');
    expect(scratchText('glass', 'resists')).toBe('It scratches glass');
    expect(scratchOutcome(M('calcite'), 'knife')).toBe('scratched');
    expect(scratchOutcome(M('calcite'), 'fingernail')).toBe('resists');
  });

  it('handles ranges like 2.5–3 and exact ties', () => {
    const m = fake({ id: 'r', mohs_min: 2.5, mohs_max: 3 });
    expect(scratchOutcome(m, 'fingernail')).toBe('equal');
    expect(scratchOutcome(m, 'coin')).toBe('scratched');
    expect(scratchOutcome(fake({ id: 's', mohs_min: 3.5, mohs_max: 3.5 }), 'coin')).toBe('equal');
  });

  it('flags directional hardness (wide range straddling the tool)', () => {
    const kyanite = fake({ id: 'k', mohs_min: 4.5, mohs_max: 7 });
    expect(scratchOutcome(kyanite, 'knife')).toBe('directional');
    expect(scratchOutcome(kyanite, 'coin')).toBe('resists');
    expect(scratchOutcome(kyanite, 'file')).toBe('directional');
    expect(scratchText('coin', 'directional')).toMatch(/one way/);
  });

  it('returns null without hardness data', () => {
    expect(scratchOutcome(fake({ id: 'n', mohs_min: NaN, mohs_max: NaN }), 'coin')).toBeNull();
  });

  it('narrows the student range', () => {
    expect(narrowRange([])).toEqual({ lo: 1, hi: 10 });
    expect(narrowRange([{ tool: 'coin', outcome: 'resists' }, { tool: 'knife', outcome: 'scratched' }])).toEqual({ lo: 3.5, hi: 5.5 });
    expect(narrowRange([{ tool: 'fingernail', outcome: 'equal' }])).toEqual({ lo: 2, hi: 3 });
    expect(narrowRange([{ tool: 'knife', outcome: 'directional' }])).toEqual({ lo: 1, hi: 10 });
  });
});

describe('consistency of a hypothesis', () => {
  it('marks each clue against the true mineral', () => {
    const q = M('quartz');
    const c = M('calcite');
    expect(clueFit('hardness', q, c, { lo: 6.5, hi: 10 })).toBe('no');
    expect(clueFit('streak', q, c)).toBe('yes');
    expect(clueFit('acid', q, c)).toBe('no');
    expect(clueFit('luster', q, M('pyrite'))).toBe('no');
    expect(clueFit('magnet', M('magnetite'), q)).toBe('no');
  });

  it('builds the evidence table and summary', () => {
    const q = M('quartz');
    const c = M('calcite');
    const rows = evidenceTable(q, c, ['streak', 'hardness'], [{ tool: 'glass', outcome: 'resists' }]);
    expect(rows.map((r) => [r.clue, r.pickFit, r.truthFit])).toEqual([
      ['streak', 'yes', 'yes'],
      ['hardness', 'no', 'yes'],
    ]);
    expect(rows[1].observed).toBe('Mohs 5.5–10');
    const lines = followTheEvidence(q, c, rows);
    expect(lines[0]).toMatch(/Calcite doesn't fit the hardness clue/);
    const skipped = followTheEvidence(q, c, evidenceTable(q, c, ['streak']));
    expect(skipped.join(' ')).toMatch(/would have settled it/);
    expect(followTheEvidence(q, q, evidenceTable(q, q, ['streak']))[0]).toMatch(/fits every clue/);
  });

  it('offers 4–6 plausible, non-hazard hypotheses including the answer', () => {
    const t = mysteryFor(12);
    for (const count of [4, 5, 6]) {
      const opts = hypothesisOptions(t, 12, count);
      expect(opts).toHaveLength(count);
      expect(opts.map((m) => m.id)).toContain(t.id);
      expect(new Set(opts.map((m) => m.id)).size).toBe(count);
      expect(opts.some(isHazard)).toBe(false);
    }
    expect(hypothesisOptions(t, 12).map((m) => m.id)).toEqual(hypothesisOptions(t, 12).map((m) => m.id));
  });
});

describe('own specimen', () => {
  it('checks recorded observations against a mineral', () => {
    const c = M('calcite');
    expect(observationFit('acid', 'Fizzes strongly', c)).toBe('yes');
    expect(observationFit('acid', 'No reaction', c)).toBe('no');
    expect(observationFit('hardness', 'Scratched by copper coin (2.5–3.5)', c)).toBe('yes');
    expect(observationFit('hardness', 'Not scratched by steel file (≥6.5)', c)).toBe('no');
    expect(observationFit('streak', 'reddish-brown', M('hematite'))).toBe('yes');
    expect(observationFit('streak', 'black', c)).toBe('no');
    expect(observationFit('magnetic', 'Strongly attracted', M('magnetite'))).toBe('yes');
    expect(observationFit('weight', 'Heavy for its size', M('galena'))).toBe('yes');
    expect(observationFit('weight', 'Heavy for its size', M('quartz'))).toBe('no');
  });

  it('builds a table only for recorded observations', () => {
    const obs = { ...EMPTY_OBSERVATIONS, acid: 'Fizzes strongly', streak: 'white/colorless' };
    const rows = observationTable(obs, M('calcite'), M('quartz'));
    expect(rows.map((r) => [r.key, r.mine, r.geolens])).toEqual([
      ['streak', 'yes', 'yes'],
      ['acid', 'yes', 'no'],
    ]);
    expect(observationTable(obs, null, undefined)[0].mine).toBeNull();
  });

  it('folds next-test answers into the evidence', () => {
    const obs = { ...EMPTY_OBSERVATIONS, streak: 'white/colorless' };
    const merged = withTestAnswers(obs, [
      { test: 'acid', question: 'Does it fizz?', answer: 'Fizzes strongly' },
      { test: 'streak', question: '?', answer: 'black' },
      { test: 'magnetic', question: '?', answer: 'No, nothing' },
      { test: 'uv', question: '?', answer: 'Glows' },
    ]);
    expect(merged.acid).toBe('Fizzes strongly');
    expect(merged.streak).toBe('white/colorless');
    expect(merged.magnetic).toBe('No reaction');
  });

  it('reports agreement with GeoLens', () => {
    const cand = (id: string | null, name: string, probability: number) => ({ id, name, probability }) as never;
    const r = { is_mineral: true, candidates: [cand('calcite', 'Calcite', 60), cand(null, 'Quartz', 30)] } as unknown as IdentifyResult;
    expect(agreementOf('calcite', r)).toEqual({ kind: 'agree' });
    expect(agreementOf('quartz', r)).toEqual({ kind: 'listed', rank: 2, probability: 30 });
    expect(agreementOf('pyrite', r)).toEqual({ kind: 'differ' });
    expect(agreementOf('pyrite', { ...r, is_mineral: false })).toEqual({ kind: 'none' });
  });
});

describe('score and history', () => {
  it('rewards correct answers with fewer steps', () => {
    expect(mysteryScore(false, 1)).toBe(0);
    expect(mysteryScore(true, 1)).toBeGreaterThan(mysteryScore(true, 4));
    expect(mysteryScore(true, 4)).toBe(68);
    expect(mysteryScore(true, 20)).toBe(40);
  });

  it('saves plays, streak and own hypotheses', async () => {
    const kv = memoryKV();
    expect(discoveryStats(await loadDiscovery(kv))).toEqual({ played: 0, solved: 0, streak: 0, best: 0 });
    const play = (n: number, correct: boolean, score: number): MysteryPlay => ({
      n, mineralId: 'quartz', pickId: 'quartz', reason: null, correct, steps: 3, predictions: { right: 0, total: 0 }, score, at: n,
    });
    await saveMysteryPlay(kv, play(1, true, 76));
    await saveMysteryPlay(kv, play(2, false, 0));
    await saveMysteryPlay(kv, play(3, true, 84));
    let d = await saveMysteryPlay(kv, play(4, true, 60));
    expect(discoveryStats(d)).toEqual({ played: 4, solved: 3, streak: 2, best: 84 });
    await saveOwnHypothesis(kv, { recordId: 'r1', hypothesisId: 'calcite', reason: null, geolensTopId: 'quartz', agree: false, at: 1 });
    d = await saveOwnHypothesis(kv, { recordId: 'r1', hypothesisId: 'calcite', reason: null, geolensTopId: 'calcite', agree: true, at: 2 });
    expect(d.own).toHaveLength(1);
    expect(d.own[0].agree).toBe(true);
    await kv.setItem('discovery:v1', 'not json');
    expect((await loadDiscovery(kv)).mysteries).toEqual([]);
  });
});
