import { errorCodeFrom, errorMessageFrom, normalizeIdentifyResult, ERROR_MESSAGES } from './normalize';
import { safeNextTest } from './safety';
import { buildIdentifyBody } from './specimen';
import type { ApiErrorCode, FeedbackPayload, IdentifyResult, Observations, TestAnswer } from './types';

export class ApiError extends Error {
  code: ApiErrorCode;
  constructor(code: ApiErrorCode, message?: string) {
    super(message ?? ERROR_MESSAGES[code]);
    this.code = code;
  }
}

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
const APP_KEY = process.env.EXPO_PUBLIC_APP_KEY ?? '';
const TIMEOUT_MS = 90_000;
const FEEDBACK_TIMEOUT_MS = 10_000;

const headers = () => ({
  'content-type': 'application/json',
  accept: 'application/json',
  'x-app-key': APP_KEY,
});

export async function identify(
  imagesBase64: string[],
  observations: Observations,
  tests: TestAnswer[],
  signal?: AbortSignal
): Promise<IdentifyResult> {
  if (!API_URL) throw new ApiError('config');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const onOuterAbort = () => controller.abort();
  signal?.addEventListener('abort', onOuterAbort);

  let res: Response;
  try {
    res = await fetch(`${API_URL}/identify`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(buildIdentifyBody(imagesBase64, observations, tests)),
      signal: controller.signal,
    });
  } catch {
    if (signal?.aborted) throw new ApiError('unknown', 'Request cancelled.');
    throw new ApiError(controller.signal.aborted ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onOuterAbort);
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  if (!res.ok) {
    const code = errorCodeFrom(res.status, body);
    throw new ApiError(code, errorMessageFrom(code, body));
  }
  try {
    const result = normalizeIdentifyResult(body, { usedTests: tests.map((t) => t.test) });
    // Same rule as the server: no scratch / streak / acid test while asbestos or radioactive is a candidate.
    return { ...result, next_test: safeNextTest(result.next_test, result.candidates) };
  } catch {
    throw new ApiError('invalid_response');
  }
}

/** Is the GeoLens server reachable? A small request, so weak signal is noticed before photos are uploaded. */
export async function serverReachable(timeoutMs = 8_000): Promise<boolean> {
  if (!API_URL) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_URL}/health`, { signal: controller.signal });
    // Hotel and campground Wi-Fi sign-in pages also answer 200, but not with this JSON.
    return res.ok && ((await res.json()) as { ok?: unknown } | null)?.ok === true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** Opt-in accuracy feedback. Fire-and-forget: never throws, never retries. */
export function sendFeedback(payload: FeedbackPayload): void {
  if (!API_URL) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FEEDBACK_TIMEOUT_MS);
  fetch(`${API_URL}/feedback`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(payload),
    signal: controller.signal,
  })
    .catch(() => undefined)
    .finally(() => clearTimeout(timer));
}
