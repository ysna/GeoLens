import { describe, expect, it } from '@jest/globals';
import { normalizeIdentifyResult } from '../src/lib/normalize';
import { EMPTY_OBSERVATIONS } from '../src/lib/observations';
import {
  answerTest,
  applyResult,
  buildIdentifyBody,
  EMPTY_SPECIMEN,
  topCandidate,
  topChanged,
} from '../src/lib/specimen';

const res = (top: string, nextTest: unknown = null, confidence = 'low') =>
  normalizeIdentifyResult({
    confidence,
    candidates: [
      { id: top, name: top[0].toUpperCase() + top.slice(1), probability: 55 },
      { id: 'other', name: 'Other', probability: 30 },
    ],
    next_test: nextTest,
  });

const ACID = { test: 'acid', question: 'Does vinegar make it fizz?', how: 'One drop.', options: ['Fizzes strongly', 'No reaction'] };
const HARD = { test: 'hardness', question: 'Does it scratch glass?', how: '', options: ['Yes', 'No'] };

describe('next-best-test loop', () => {
  it('keeps the first result as photos-only baseline and appends answers', () => {
    let s = applyResult(EMPTY_SPECIMEN, res('quartz', ACID));
    expect(s.photosOnly).toBe(s.current);
    expect(s.tests).toEqual([]);

    const next = s.current!.next_test!;
    s = answerTest(s, next, 'Fizzes strongly');
    expect(s.tests).toEqual([{ test: 'acid', question: 'Does vinegar make it fizz?', answer: 'Fizzes strongly' }]);

    // Re-run returns a new result; baseline stays.
    s = applyResult(s, res('calcite', HARD, 'medium'));
    expect(topCandidate(s.photosOnly)?.id).toBe('quartz');
    expect(topCandidate(s.current)?.id).toBe('calcite');
    expect(topChanged(s)).toBe(true);

    s = answerTest(s, s.current!.next_test!, 'No');
    expect(s.tests.map((t) => t.test)).toEqual(['acid', 'hardness']);
  });

  it('ignores double taps, unknown options and repeated tests', () => {
    const s0 = applyResult(EMPTY_SPECIMEN, res('quartz', ACID));
    const s1 = answerTest(s0, ACID, 'Fizzes strongly');
    expect(answerTest(s1, ACID, 'No reaction')).toBe(s1);
    expect(answerTest(s0, ACID, 'maybe?')).toBe(s0);
  });

  it('builds the exact /identify body with tests', () => {
    let s = applyResult(EMPTY_SPECIMEN, res('quartz', ACID));
    s = answerTest(s, ACID, 'No reaction');
    const obs = { ...EMPTY_OBSERVATIONS, streak: 'white/colorless' };
    const body = buildIdentifyBody(['b64'], obs, s.tests);
    expect(Object.keys(body)).toEqual(['images', 'observations', 'tests']);
    expect(body.tests).toEqual([{ test: 'acid', question: 'Does vinegar make it fizz?', answer: 'No reaction' }]);
    expect(body.observations.streak).toBe('white/colorless');
  });

  it('a server that repeats a done test gets its next_test dropped', () => {
    const r = normalizeIdentifyResult({ candidates: [{ name: 'Quartz', probability: 50 }], next_test: ACID }, { usedTests: ['acid'] });
    expect(r.next_test).toBeNull();
  });

  it('topChanged is false when the top stays the same', () => {
    let s = applyResult(EMPTY_SPECIMEN, res('quartz', ACID));
    s = applyResult(answerTest(s, ACID, 'No reaction'), res('quartz', null, 'high'));
    expect(topChanged(s)).toBe(false);
  });
});
