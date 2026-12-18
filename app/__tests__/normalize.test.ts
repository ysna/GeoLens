import { describe, expect, it } from '@jest/globals';
import {
  errorCodeFrom,
  errorMessageFrom,
  fitLongEdge,
  normalizeIdentifyResult,
  ERROR_MESSAGES,
} from '../src/lib/normalize';

describe('normalizeIdentifyResult', () => {
  it('정상 응답을 그대로 통과시킨다', () => {
    const r = normalizeIdentifyResult({
      is_mineral: true,
      summary: '석영으로 보여요',
      observed: ['유리광택'],
      candidates: [
        {
          id: 'quartz',
          name_ko: '석영',
          name_en: 'Quartz',
          formula: 'SiO2',
          probability: 72,
          mohs: '7',
          streak: '흰색',
          luster: '유리광택',
          crystal_system: '삼방정계',
          density: '2.65',
          why: '육각 기둥',
          confirm_tests: ['유리 긁기'],
          look_alikes: ['방해석'],
        },
      ],
      safety: '',
      retake_tips: [],
    });
    expect(r.candidates).toHaveLength(1);
    expect(r.candidates[0].id).toBe('quartz');
    expect(r.candidates[0].probability).toBe(72);
    expect(r.safety).toBe('');
  });

  it('후보를 확률순 정렬, 최대 3개, 합이 100 초과면 축소', () => {
    const r = normalizeIdentifyResult({
      is_mineral: true,
      candidates: [
        { name_ko: 'A', probability: 10 },
        { name_ko: 'B', probability: 80 },
        { name_ko: 'C', probability: 50 },
        { name_ko: 'D', probability: 5 },
      ],
    });
    expect(r.candidates.map((c) => c.name_ko)).toEqual(['B', 'C', 'A']);
    const sum = r.candidates.reduce((s, c) => s + c.probability, 0);
    expect(sum).toBeLessThanOrEqual(100);
  });

  it('누락/이상한 필드를 안전하게 처리', () => {
    const r = normalizeIdentifyResult({
      candidates: [
        { name_en: 'Pyrite', probability: '0.6', id: 'Pyrite', confirm_tests: 'x', mohs: 6 },
        { probability: 30 }, // 이름 없음 → 제거
        null,
      ],
      observed: ['', 3, 'ok'],
    });
    expect(r.is_mineral).toBe(true);
    expect(r.candidates).toHaveLength(1);
    expect(r.candidates[0]).toMatchObject({
      id: 'pyrite',
      name_ko: 'Pyrite',
      probability: 60,
      mohs: '6',
      confirm_tests: [],
    });
    expect(r.observed).toEqual(['3', 'ok']);
    expect(r.summary).toBe('');
  });

  it('is_mineral=false 면 후보를 비운다', () => {
    const r = normalizeIdentifyResult({
      is_mineral: false,
      candidates: [{ name_ko: '석영', probability: 10 }],
      retake_tips: ['밝은 곳에서'],
    });
    expect(r.candidates).toEqual([]);
    expect(r.retake_tips).toEqual(['밝은 곳에서']);
  });

  it('객체가 아니면 예외', () => {
    expect(() => normalizeIdentifyResult(null)).toThrow();
    expect(() => normalizeIdentifyResult('x')).toThrow();
  });
});

describe('error mapping', () => {
  it('본문의 코드를 우선', () => {
    expect(errorCodeFrom(400, { error: { code: 'rate_limited', message: 'x' } })).toBe('rate_limited');
  });
  it('상태 코드로 추정', () => {
    expect(errorCodeFrom(401, null)).toBe('unauthorized');
    expect(errorCodeFrom(429, {})).toBe('rate_limited');
    expect(errorCodeFrom(502, 'oops')).toBe('upstream');
    expect(errorCodeFrom(413, null)).toBe('bad_request');
    expect(errorCodeFrom(418, null)).toBe('unknown');
  });
  it('서버 메시지 우선, 없으면 기본 문구', () => {
    expect(errorMessageFrom('upstream', { error: { code: 'upstream', message: '잠시 후' } })).toBe('잠시 후');
    expect(errorMessageFrom('network')).toBe(ERROR_MESSAGES.network);
  });
});

describe('fitLongEdge', () => {
  it('작으면 null', () => expect(fitLongEdge(1000, 800, 1568)).toBeNull());
  it('가로 사진', () => expect(fitLongEdge(4032, 3024, 1568)).toEqual({ width: 1568, height: 1176 }));
  it('세로 사진', () => expect(fitLongEdge(3024, 4032, 1568)).toEqual({ width: 1176, height: 1568 }));
});
