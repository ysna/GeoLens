import type { Observations } from './types';

/** CONTRACT.md 와 동일한 선택지 문자열. 서버 프롬프트에 그대로 전달된다. */
export const STREAK_OPTIONS = [
  '흰색',
  '회색',
  '검은색',
  '적갈색',
  '황갈색',
  '노란색',
  '초록색',
  '파란색',
] as const;

export const HARDNESS_OPTIONS = [
  '손톱에 긁힘 (≤2.5)',
  '동전에 긁힘 (2.5~3.5)',
  '칼·못에 긁힘 (3.5~5.5)',
  '유리를 긁음 (5.5~6.5)',
  '줄로도 안 긁힘 (≥6.5)',
] as const;

export const MAGNETIC_OPTIONS = ['강하게 붙음', '약하게 반응', '반응 없음'] as const;
export const WEIGHT_OPTIONS = ['크기에 비해 가벼움', '보통', '크기에 비해 무거움'] as const;
export const ACID_OPTIONS = ['거품이 활발히 남', '가루로 만들면 약하게 거품', '반응 없음'] as const;

export const EMPTY_OBSERVATIONS: Observations = {
  streak: null,
  hardness: null,
  magnetic: null,
  weight: null,
  acid: null,
  memo: null,
};

export function hasAnyObservation(o: Observations): boolean {
  return Object.values(o).some((v) => typeof v === 'string' && v.trim().length > 0);
}

/** 빈 메모는 null 로 정리 */
export function cleanObservations(o: Observations): Observations {
  const memo = o.memo?.trim();
  return { ...o, memo: memo ? memo.slice(0, 500) : null };
}
