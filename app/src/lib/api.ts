import { errorCodeFrom, errorMessageFrom, normalizeIdentifyResult, ERROR_MESSAGES } from './normalize';
import type { ApiErrorCode, IdentifyResult, Observations } from './types';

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

export async function identify(
  imagesBase64: string[],
  observations: Observations,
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
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'x-app-key': APP_KEY,
      },
      body: JSON.stringify({ images: imagesBase64, observations }),
      signal: controller.signal,
    });
  } catch {
    if (signal?.aborted) throw new ApiError('unknown', '요청을 취소했어요.');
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
    return normalizeIdentifyResult(body);
  } catch {
    throw new ApiError('invalid_response');
  }
}
