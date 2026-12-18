import { describe, expect, it } from '@jest/globals';
import {
  cleanId,
  deriveConfidence,
  errorCodeFrom,
  errorMessageFrom,
  fitLongEdge,
  normalizeIdentifyResult,
  normalizeNextTest,
  ERROR_MESSAGES,
} from '../src/lib/normalize';

const V2 = {
  is_mineral: true,
  summary: 'Looks like quartz.',
  confidence: 'medium',
  photo_agreement: 'mixed',
  agreement_note: 'Photo 3 looks glassier than photos 1–2.',
  observed: ['glassy luster'],
  candidates: [
    {
      id: 'quartz', name: 'Quartz', formula: 'SiO2', probability: 72, mohs: '7', streak: 'white',
      luster: 'vitreous', crystal_system: 'trigonal', density: '2.65', why: 'hexagonal prism',
      look_alikes: ['calcite — softer, fizzes in acid'],
    },
    { id: 'calcite', name: 'Calcite', probability: 20 },
  ],
  next_test: {
    test: 'hardness', question: 'Does it scratch glass?', how: 'Press a corner firmly against a glass bottle.',
    options: ['Yes, it scratches glass', 'No scratch'],
  },
  safety: '',
  retake_tips: [],
};

describe('normalizeIdentifyResult (v2)', () => {
  it('passes a valid v2 response through', () => {
    const r = normalizeIdentifyResult(V2);
    expect(r.confidence).toBe('medium');
    expect(r.photo_agreement).toBe('mixed');
    expect(r.agreement_note).toMatch(/Photo 3/);
    expect(r.candidates.map((c) => c.name)).toEqual(['Quartz', 'Calcite']);
    expect(r.candidates[0].look_alikes).toHaveLength(1);
    expect(r.next_test).toEqual({
      test: 'hardness',
      question: 'Does it scratch glass?',
      how: 'Press a corner firmly against a glass bottle.',
      options: ['Yes, it scratches glass', 'No scratch'],
    });
  });

  it('sorts candidates, keeps max 3, scales sums over 100', () => {
    const r = normalizeIdentifyResult({
      candidates: [
        { name: 'A', probability: 10 },
        { name: 'B', probability: 80 },
        { name: 'C', probability: 50 },
        { name: 'D', probability: 5 },
      ],
    });
    expect(r.candidates.map((c) => c.name)).toEqual(['B', 'C', 'A']);
    expect(r.candidates.reduce((s, c) => s + c.probability, 0)).toBeLessThanOrEqual(100);
  });

  it('handles missing / odd fields and v1 candidate names', () => {
    const r = normalizeIdentifyResult({
      candidates: [
        { name_en: 'Pyrite', name_ko: '황철석', probability: '0.6', id: 'Pyrite', mohs: 6 },
        { probability: 30 }, // no name → dropped
        null,
      ],
      observed: ['', 3, 'ok'],
    });
    expect(r.is_mineral).toBe(true);
    expect(r.candidates).toHaveLength(1);
    expect(r.candidates[0]).toMatchObject({ id: 'pyrite', name: 'Pyrite', probability: 60, mohs: '6' });
    expect(r.observed).toEqual(['3', 'ok']);
    expect(r.summary).toBe('');
    // confidence derived from the top probability; unknown agreement hidden; no next test
    expect(r.confidence).toBe('medium');
    expect(r.photo_agreement).toBeNull();
    expect(r.next_test).toBeNull();
  });

  it('rejects invalid enum values', () => {
    const r = normalizeIdentifyResult({ ...V2, confidence: 'very', photo_agreement: 'yes' });
    expect(r.confidence).toBe(deriveConfidence(72));
    expect(r.photo_agreement).toBeNull();
  });

  it('non-minerals have no candidates, no next test and low confidence', () => {
    const r = normalizeIdentifyResult({ ...V2, is_mineral: false, retake_tips: ['Use daylight'] });
    expect(r.candidates).toEqual([]);
    expect(r.next_test).toBeNull();
    expect(r.confidence).toBe('low');
    expect(r.retake_tips).toEqual(['Use daylight']);
  });

  it('candidate ids that are not slugs become null', () => {
    const r = normalizeIdentifyResult({ candidates: [{ id: 'not an id!', name: 'Slag', probability: 40 }] });
    expect(r.candidates[0].id).toBeNull();
  });

  it('throws on non-objects', () => {
    expect(() => normalizeIdentifyResult(null)).toThrow();
    expect(() => normalizeIdentifyResult('x')).toThrow();
  });
});

describe('normalizeNextTest', () => {
  it('needs a question and 2–5 distinct options', () => {
    expect(normalizeNextTest({ test: 'streak', question: 'Q?', options: ['a'] })).toBeNull();
    expect(normalizeNextTest({ test: 'streak', options: ['a', 'b'] })).toBeNull();
    expect(normalizeNextTest({ test: 'streak', question: 'Q?', options: ['a', 'a', 'b'] })?.options).toEqual(['a', 'b']);
    expect(
      normalizeNextTest({ test: 'x', question: 'Q?', options: ['1', '2', '3', '4', '5', '6'] })?.options
    ).toHaveLength(5);
    expect(normalizeNextTest(null)).toBeNull();
  });
  it('drops a test that was already done', () => {
    expect(normalizeNextTest({ test: 'Streak', question: 'Q?', options: ['a', 'b'] }, ['streak'])).toBeNull();
    const r = normalizeIdentifyResult(V2, { usedTests: ['hardness'] });
    expect(r.next_test).toBeNull();
  });
});

describe('cleanId', () => {
  it('accepts slugs only', () => {
    expect(cleanId('Quartz')).toBe('quartz');
    expect(cleanId('native_copper')).toBe('native_copper');
    expect(cleanId('my rock from grandma')).toBeNull();
    expect(cleanId('a'.repeat(80))).toBeNull();
    expect(cleanId(null)).toBeNull();
  });
});

describe('error mapping', () => {
  it('prefers the body code', () => {
    expect(errorCodeFrom(400, { error: { code: 'rate_limited', message: 'x' } })).toBe('rate_limited');
  });
  it('falls back to the status', () => {
    expect(errorCodeFrom(401, null)).toBe('unauthorized');
    expect(errorCodeFrom(429, {})).toBe('rate_limited');
    expect(errorCodeFrom(502, 'oops')).toBe('upstream');
    expect(errorCodeFrom(413, null)).toBe('bad_request');
    expect(errorCodeFrom(418, null)).toBe('unknown');
  });
  it('prefers the server message, else the default', () => {
    expect(errorMessageFrom('upstream', { error: { code: 'upstream', message: 'Later' } })).toBe('Later');
    expect(errorMessageFrom('network')).toBe(ERROR_MESSAGES.network);
  });
});

describe('fitLongEdge', () => {
  it('null when small', () => expect(fitLongEdge(1000, 800, 1568)).toBeNull());
  it('landscape', () => expect(fitLongEdge(4032, 3024, 1568)).toEqual({ width: 1568, height: 1176 }));
  it('portrait', () => expect(fitLongEdge(3024, 4032, 1568)).toEqual({ width: 1176, height: 1568 }));
});
