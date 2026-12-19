import { describe, expect, it } from '@jest/globals';

import { capitalize, colorHex, firstSentence, formatFormula, formatMohs, formatMohsText } from '../src/lib/formula';
import { memoryKV } from '../src/lib/history-core';
import { getMineral, MINERALS } from '../src/lib/minerals';
import {
  contradicts,
  deciderTest,
  generateRound,
  getBestScore,
  identifyQuestion,
  makeRng,
  saveBestScore,
  TESTS,
  type ClueKind,
} from '../src/lib/quiz';

describe('formula formatting', () => {
  it.each([
    ['SiO2', 'SiO₂'],
    ['CaCO3', 'CaCO₃'],
    ['Fe3O4', 'Fe₃O₄'],
    ['CaMg(CO3)2', 'CaMg(CO₃)₂'],
    ['SiO2·nH2O', 'SiO₂·nH₂O'],
    ['CaSO4·2H2O', 'CaSO₄·2H₂O'],
    ['NaCaB5O6(OH)6·5H2O', 'NaCaB₅O₆(OH)₆·5H₂O'],
    ['Ca(UO2)2(PO4)2·10-12H2O', 'Ca(UO₂)₂(PO₄)₂·10–12H₂O'],
    ['(Ca,Na)2-3Al3(Al,Si)2Si13O36·12H2O', '(Ca,Na)₂₋₃Al₃(Al,Si)₂Si₁₃O₃₆·12H₂O'],
    ['(Na,Ca)0.33(Al,Mg)2Si4O10(OH)2·nH2O', '(Na,Ca)₀.₃₃(Al,Mg)₂Si₄O₁₀(OH)₂·nH₂O'],
    ['(Ca,Na2,K2)2Al4Si8O24·12H2O', '(Ca,Na₂,K₂)₂Al₄Si₈O₂₄·12H₂O'],
    ['Fe(1-x)S', 'Fe₁₋ₓS'],
    ['Au', 'Au'],
    ['', ''],
  ])('%s → %s', (raw, want) => {
    expect(formatFormula(raw)).toBe(want);
  });

  it('formats every bundled formula without leftover ASCII counts', () => {
    for (const m of MINERALS) {
      const f = formatFormula(m.formula).split('·');
      // Outside a hydrate coefficient no full-size digit may follow a letter or bracket.
      f.forEach((part, i) => expect(part.replace(i > 0 ? /^[0-9.–n]+/ : /^$/, '')).not.toMatch(/[A-Za-z)\]][0-9]/));
    }
  });

  it('formats hardness and text helpers', () => {
    expect(formatMohs(7, 7)).toBe('7 / 10');
    expect(formatMohs(2.5, 3)).toBe('2.5–3 / 10');
    expect(formatMohs(NaN, NaN)).toBe('');
    expect(formatMohsText('6-6.5')).toBe('6–6.5 / 10');
    expect(formatMohsText('')).toBe('');
    expect(firstSentence('Sodium chloride, or rock salt. It forms cubes.')).toBe('Sodium chloride, or rock salt.');
    expect(firstSentence('Density 2.65 g/cm3 is typical. More.')).toBe('Density 2.65 g/cm3 is typical.');
    expect(capitalize('silicate')).toBe('Silicate');
    expect(colorHex('yellow-brown')).toBe(colorHex('brown'));
    expect(colorHex('copper red')).toBe(colorHex('red'));
  });
});

describe('quiz', () => {
  const byId = (id: string) => {
    const m = getMineral(id);
    if (!m) throw new Error(id);
    return m;
  };

  it('is deterministic for a seed', () => {
    expect(generateRound({ seed: 42 })).toEqual(generateRound({ seed: 42 }));
    expect(generateRound({ seed: 42 })).not.toEqual(generateRound({ seed: 43 }));
  });

  it('tells calcite from quartz', () => {
    const c = byId('calcite');
    const q = byId('quartz');
    expect(contradicts(c, q, 'acid')).toBe(true);
    expect(contradicts(c, q, 'hardness')).toBe(true);
    expect(contradicts(c, q, 'streak')).toBe(false);
    expect(contradicts(byId('hematite'), byId('magnetite'), 'streak')).toBe(true);
  });

  it('never generates an ambiguous question over 500 seeded rounds', () => {
    let identify = 0;
    let tell = 0;
    for (let seed = 1; seed <= 500; seed++) {
      const round = generateRound({ seed, include: seed % 5 === 0 ? 'calcite' : null });
      expect(round).toHaveLength(10);
      for (const q of round) {
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options.map((o) => o.id)).size).toBe(4);
        expect(q.explain).toHaveLength(4);
        if (q.type === 'identify') {
          identify++;
          const target = byId(q.targetId);
          expect(q.options[q.answerIndex].id).toBe(target.id);
          expect(q.clues.length).toBeGreaterThanOrEqual(3);
          expect(q.clues.length).toBeLessThanOrEqual(4);
          const kinds = q.clues.map((c) => c.kind as ClueKind);
          q.options.forEach((o, i) => {
            if (i === q.answerIndex) return;
            // Every distractor contradicts at least one shown clue → it can't match all of them.
            expect(kinds.some((k) => contradicts(target, byId(o.id), k))).toBe(true);
          });
        } else {
          tell++;
          const a = byId(q.aId);
          const b = byId(q.bId);
          const differing = TESTS.filter((t) => contradicts(a, b, t));
          expect(differing).toEqual([q.options[q.answerIndex].id]);
          expect(deciderTest(a, b)).toBe(q.options[q.answerIndex].id);
        }
      }
    }
    expect(identify).toBeGreaterThan(2500);
    expect(tell).toBeGreaterThan(500);
  });

  it('starts with the requested mineral', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const q = generateRound({ seed, include: 'quartz' })[0];
      expect(q.type === 'identify' ? q.targetId : [q.aId, q.bId]).toEqual(q.type === 'identify' ? 'quartz' : expect.arrayContaining(['quartz']));
    }
  });

  it('identify question for a mineral with few clues returns null or a valid question', () => {
    const rng = makeRng(7);
    for (const m of MINERALS) {
      const q = identifyQuestion(rng, m);
      if (q) expect(q.options[q.answerIndex].id).toBe(m.id);
    }
  });

  it('keeps the best score', async () => {
    const kv = memoryKV();
    expect(await getBestScore(kv)).toBe(0);
    expect(await saveBestScore(kv, 6)).toBe(6);
    expect(await saveBestScore(kv, 4)).toBe(6);
    expect(await getBestScore(kv)).toBe(6);
  });
});
