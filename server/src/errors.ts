export type ErrorCode = "bad_request" | "unauthorized" | "rate_limited" | "upstream";

const STATUS: Record<ErrorCode, number> = {
  bad_request: 400,
  unauthorized: 401,
  rate_limited: 429,
  upstream: 502,
};

export class ApiError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message: string,
    status?: number,
    readonly detail?: string, // for logs only (never sent to the client)
  ) {
    super(message);
    this.status = status ?? STATUS[code];
  }
}

export function errorBody(e: ApiError) {
  return { error: { code: e.code, message: e.message } };
}
