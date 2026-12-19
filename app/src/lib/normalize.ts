import type {
  ApiErrorCode,
  Candidate,
  Confidence,
  IdentifyResult,
  NextTest,
  PhotoAgreement,
} from './types';

/** Tidy a server response that drifts from the contract so the UI never breaks. Pure functions. */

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
  // Accept 0–1 fractions as percentages.
  const pct = n > 0 && n <= 1 && !Number.isInteger(n) ? n * 100 : n;
  return Math.round(Math.min(100, Math.max(0, pct)));
}

/** Lower-case slug ids only ("quartz", "native_copper"); anything else becomes null. */
export function cleanId(v: unknown): string | null {
  const s = str(v).toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{0,63}$/.test(s) ? s : null;
}

export function normalizeCandidate(raw: unknown): Candidate | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  // v2 uses `name`; v1 records stored on the device used name_en / name_ko.
  const name = str(r.name) || str(r.name_en) || str(r.name_ko);
  if (!name) return null;
  return {
    id: cleanId(r.id),
    name,
    formula: str(r.formula),
    probability: clampProbability(r.probability),
    mohs: str(r.mohs),
    streak: str(r.streak),
    luster: str(r.luster),
    crystal_system: str(r.crystal_system),
    density: str(r.density),
    cleavage: str(r.cleavage),
    formation_environment: str(r.formation_environment),
    why: str(r.why),
    look_alikes: strList(r.look_alikes),
  };
}

const CONFIDENCES: Confidence[] = ['high', 'medium', 'low'];
const AGREEMENTS: PhotoAgreement[] = ['consistent', 'mixed', 'single'];

/** If the server omits confidence, derive a conservative one from the top probability. */
export function deriveConfidence(topProbability: number | undefined): Confidence {
  if (topProbability == null) return 'low';
  if (topProbability >= 80) return 'high';
  if (topProbability >= 50) return 'medium';
  return 'low';
}

/**
 * next_test must have a question and 2–5 distinct options. A test whose key is already in
 * `usedTests` is dropped (the contract says the server never repeats one; this is a guard).
 */
export function normalizeNextTest(raw: unknown, usedTests: string[] = []): NextTest | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const test = str(r.test).toLowerCase();
  const question = str(r.question);
  const options = Array.from(new Set(strList(r.options, 5)));
  if (!test || !question || options.length < 2) return null;
  if (usedTests.map((t) => t.toLowerCase()).includes(test)) return null;
  return { test, question, how: str(r.how), options };
}

export function normalizeIdentifyResult(
  raw: unknown,
  opts: { usedTests?: string[] } = {}
): IdentifyResult {
  if (!raw || typeof raw !== 'object') {
    throw new Error('invalid_response');
  }
  const r = raw as Record<string, unknown>;
  const candidates = (Array.isArray(r.candidates) ? r.candidates : [])
    .map(normalizeCandidate)
    .filter((c): c is Candidate => c !== null)
    .sort((a, b) => b.probability - a.probability)
    .slice(0, 3);

  // Scale down if the probabilities add up to more than 100.
  const total = candidates.reduce((s, c) => s + c.probability, 0);
  if (total > 100) {
    for (const c of candidates) c.probability = Math.floor((c.probability * 100) / total);
  }

  const is_mineral = r.is_mineral !== false;
  const confidence = CONFIDENCES.includes(r.confidence as Confidence)
    ? (r.confidence as Confidence)
    : deriveConfidence(candidates[0]?.probability);
  const photo_agreement = AGREEMENTS.includes(r.photo_agreement as PhotoAgreement)
    ? (r.photo_agreement as PhotoAgreement)
    : null;

  return {
    is_mineral,
    summary: str(r.summary),
    confidence: is_mineral ? confidence : 'low',
    photo_agreement,
    agreement_note: str(r.agreement_note),
    observed: strList(r.observed),
    candidates: is_mineral ? candidates : [],
    next_test: is_mineral && candidates.length > 0 ? normalizeNextTest(r.next_test, opts.usedTests) : null,
    safety: str(r.safety),
    retake_tips: strList(r.retake_tips),
  };
}

export const ERROR_MESSAGES: Record<ApiErrorCode, string> = {
  bad_request: "We couldn't process these photos. Please try different ones.",
  unauthorized: 'The app could not authenticate. Please update to the latest version.',
  rate_limited: 'Too many requests right now. Please wait a minute and try again.',
  upstream: 'The identification service is not responding. Please try again shortly.',
  network: 'No internet connection. Check your connection and try again.',
  timeout: 'This is taking too long. Check your connection and try again.',
  config: "This build isn't connected to the identification service.",
  invalid_response: "We couldn't understand the server's reply. Please try again shortly.",
  unknown: 'Something went wrong. Please try again.',
};

const KNOWN_CODES = new Set<string>(['bad_request', 'unauthorized', 'rate_limited', 'upstream']);

/** Pick an error code from HTTP status + body. */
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

/** Prefer the server's (English) message when present. */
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
