import type { ApiErrorCode, Candidate, IdentifyResult } from './types';

/** 서버 응답이 계약에서 조금 벗어나도 화면이 깨지지 않도록 정리한다. 순수 함수. */

const str = (v: unknown, fallback = ''): string =>
  typeof v === 'string' ? v.trim() : typeof v === 'number' && Number.isFinite(v) ? String(v) : fallback;

const strList = (v: unknown, max = 10): string[] =>
  Array.isArray(v)
    ? v
        .map((x) => str(x))
        .filter((x) => x.length > 0)
        .slice(0, max)
    : [];

function clampProbability(v: unknown): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN;
  if (!Number.isFinite(n)) return 0;
  // 0~1 로 오는 경우 퍼센트로 변환
  const pct = n > 0 && n <= 1 && !Number.isInteger(n) ? n * 100 : n;
  return Math.round(Math.min(100, Math.max(0, pct)));
}

export function normalizeCandidate(raw: unknown): Candidate | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const name_ko = str(r.name_ko);
  const name_en = str(r.name_en);
  if (!name_ko && !name_en) return null;
  const id = str(r.id);
  return {
    id: id ? id.toLowerCase() : null,
    name_ko: name_ko || name_en,
    name_en,
    formula: str(r.formula),
    probability: clampProbability(r.probability),
    mohs: str(r.mohs),
    streak: str(r.streak),
    luster: str(r.luster),
    crystal_system: str(r.crystal_system),
    density: str(r.density),
    why: str(r.why),
    confirm_tests: strList(r.confirm_tests),
    look_alikes: strList(r.look_alikes),
  };
}

export function normalizeIdentifyResult(raw: unknown): IdentifyResult {
  if (!raw || typeof raw !== 'object') {
    throw new Error('invalid_response');
  }
  const r = raw as Record<string, unknown>;
  const candidates = (Array.isArray(r.candidates) ? r.candidates : [])
    .map(normalizeCandidate)
    .filter((c): c is Candidate => c !== null)
    .sort((a, b) => b.probability - a.probability)
    .slice(0, 3);

  // 합이 100을 넘으면 비례 축소
  const total = candidates.reduce((s, c) => s + c.probability, 0);
  if (total > 100) {
    for (const c of candidates) c.probability = Math.floor((c.probability * 100) / total);
  }

  const is_mineral = r.is_mineral === false ? false : true;
  return {
    is_mineral,
    summary: str(r.summary),
    observed: strList(r.observed),
    candidates: is_mineral ? candidates : [],
    safety: str(r.safety),
    retake_tips: strList(r.retake_tips),
  };
}

export const ERROR_MESSAGES: Record<ApiErrorCode, string> = {
  bad_request: '사진을 처리할 수 없어요. 다른 사진으로 다시 시도해 주세요.',
  unauthorized: '앱 인증에 실패했어요. 앱을 최신 버전으로 업데이트해 주세요.',
  rate_limited: '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.',
  upstream: '분석 서버가 잠시 응답하지 않아요. 잠시 후 다시 시도해 주세요.',
  network: '인터넷 연결을 확인해 주세요.',
  timeout: '응답이 너무 오래 걸려요. 연결 상태를 확인하고 다시 시도해 주세요.',
  config: '서버 주소가 설정되지 않았어요. (EXPO_PUBLIC_API_URL)',
  invalid_response: '서버 응답을 이해하지 못했어요. 잠시 후 다시 시도해 주세요.',
  unknown: '알 수 없는 오류가 발생했어요. 다시 시도해 주세요.',
};

const KNOWN_CODES = new Set<string>(['bad_request', 'unauthorized', 'rate_limited', 'upstream']);

/** HTTP 상태 + 본문에서 오류 코드를 결정한다. */
export function errorCodeFrom(status: number, body: unknown): ApiErrorCode {
  const code =
    body && typeof body === 'object' && 'error' in body
      ? (body as { error?: { code?: unknown } }).error?.code
      : undefined;
  if (typeof code === 'string' && KNOWN_CODES.has(code)) return code as ApiErrorCode;
  if (status === 400 || status === 413) return 'bad_request';
  if (status === 401 || status === 403) return 'unauthorized';
  if (status === 429) return 'rate_limited';
  if (status >= 500) return 'upstream';
  return 'unknown';
}

/** 서버가 준 한국어 메시지가 있으면 우선 사용 */
export function errorMessageFrom(code: ApiErrorCode, body?: unknown): string {
  const msg =
    body && typeof body === 'object' && 'error' in body
      ? (body as { error?: { message?: unknown } }).error?.message
      : undefined;
  if (typeof msg === 'string' && msg.trim()) return msg.trim();
  return ERROR_MESSAGES[code];
}

export function fitLongEdge(width: number, height: number, maxEdge: number) {
  const long = Math.max(width, height);
  if (!width || !height || long <= maxEdge) return null;
  const scale = maxEdge / long;
  return width >= height
    ? { width: maxEdge, height: Math.round(height * scale) }
    : { width: Math.round(width * scale), height: maxEdge };
}
