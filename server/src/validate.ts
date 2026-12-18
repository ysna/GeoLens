import { ApiError } from "./errors";
import type { IdentifyRequest, MediaType, Observations, TestAnswer, ValidImage } from "./types";

export const MAX_IMAGES = 3;
/** Max decoded size of one image (contract: <= 1.8 MB). */
export const MAX_IMAGE_BYTES = 1_800_000;
/** Max request body size (3 base64 images + slack). */
export const MAX_BODY_BYTES = 8_000_000;
export const MAX_OBS_LEN = 200;
export const MAX_MEMO_LEN = 500;
export const MAX_TESTS = 10;
export const MAX_TEST_NAME_LEN = 32;
export const MAX_QUESTION_LEN = 200;
export const MAX_ANSWER_LEN = 100;

const OBS_KEYS = ["streak", "hardness", "magnetic", "weight", "acid", "memo"] as const;
const B64_RE = /^[A-Za-z0-9+/]+={0,2}$/;
const TEST_NAME_RE = /^[a-z0-9][a-z0-9_-]*$/;

function bad(msg: string, detail?: string): never {
  throw new ApiError("bad_request", msg, undefined, detail);
}

/** Detect the image format from the magic bytes of the first few base64 chars. */
export function sniffMediaType(b64: string): MediaType | null {
  let head: string;
  try {
    head = atob(b64.slice(0, 24));
  } catch {
    return null;
  }
  const b = (i: number) => head.charCodeAt(i);
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return "image/jpeg";
  if (head.startsWith("\x89PNG")) return "image/png";
  if (head.startsWith("RIFF") && head.slice(8, 12) === "WEBP") return "image/webp";
  if (head.startsWith("GIF8")) return "image/gif";
  return null;
}

export function decodedSize(b64: string): number {
  const pad = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - pad;
}

export function validateImage(raw: unknown, idx: number): ValidImage {
  const n = idx + 1;
  if (typeof raw !== "string" || raw.length === 0) bad(`Photo ${n} is empty.`);
  let s = raw as string;
  // Be lenient: strip a data: prefix and whitespace/newlines.
  const m = /^data:[^;,]+;base64,/.exec(s);
  if (m) s = s.slice(m[0].length);
  s = s.replace(/\s+/g, "");
  if (s.length % 4 !== 0 || !B64_RE.test(s)) bad(`Photo ${n} is not valid base64.`);
  const bytes = decodedSize(s);
  if (bytes > MAX_IMAGE_BYTES) bad(`Photo ${n} is too large (max about 1.8 MB). Please send a smaller image.`);
  if (bytes < 100) bad(`Photo ${n} is too small or corrupted.`);
  const mediaType = sniffMediaType(s);
  if (!mediaType) bad(`Photo ${n} is in an unknown format. Please send a JPEG.`);
  return { data: s, mediaType, bytes };
}

/** Strip control characters, collapse whitespace; null for empty. */
export function cleanText(v: unknown, max: number, label: string): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v !== "string") bad(`The value for ${label} is invalid.`);
  const t = (v as string).replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s{2,}/g, " ").trim();
  if (!t) return null;
  if (t.length > max) bad(`The value for ${label} is too long (max ${max} characters).`);
  return t;
}

export function validateObservations(raw: unknown): Observations {
  const out: Observations = { streak: null, hardness: null, magnetic: null, weight: null, acid: null, memo: null };
  if (raw === null || raw === undefined) return out;
  if (typeof raw !== "object" || Array.isArray(raw)) bad("observations must be an object.");
  const o = raw as Record<string, unknown>;
  for (const k of OBS_KEYS) out[k] = cleanText(o[k], k === "memo" ? MAX_MEMO_LEN : MAX_OBS_LEN, k);
  return out;
}

export function validateTests(raw: unknown): TestAnswer[] {
  if (raw === null || raw === undefined) return [];
  if (!Array.isArray(raw)) bad("tests must be an array.");
  const arr = raw as unknown[];
  if (arr.length > MAX_TESTS) bad(`Too many tests (max ${MAX_TESTS}).`);
  return arr.map((t, i) => {
    const n = i + 1;
    if (!t || typeof t !== "object" || Array.isArray(t)) bad(`Test ${n} must be an object.`);
    const o = t as Record<string, unknown>;
    const name = cleanText(o.test, MAX_TEST_NAME_LEN, `tests[${i}].test`)?.toLowerCase();
    if (!name || !TEST_NAME_RE.test(name)) bad(`Test ${n} has an invalid test name.`);
    const answer = cleanText(o.answer, MAX_ANSWER_LEN, `tests[${i}].answer`);
    if (!answer) bad(`Test ${n} has no answer.`);
    const question = cleanText(o.question, MAX_QUESTION_LEN, `tests[${i}].question`) ?? "";
    return { test: name, question, answer };
  });
}

export function validateBody(body: unknown): IdentifyRequest {
  if (!body || typeof body !== "object" || Array.isArray(body)) bad("The request body must be a JSON object.");
  const b = body as Record<string, unknown>;
  if (!Array.isArray(b.images)) bad("No photos (images) were sent. Please send 1-3 photos.");
  const imgs = b.images as unknown[];
  if (imgs.length < 1 || imgs.length > MAX_IMAGES) bad("Please send 1-3 photos.");
  return {
    images: imgs.map(validateImage),
    observations: validateObservations(b.observations),
    tests: validateTests(b.tests),
  };
}

/** Read and parse a JSON body with a size cap checked both before and after reading. */
export async function readJson(req: Request, maxBytes: number): Promise<unknown> {
  const ct = req.headers.get("content-type") ?? "";
  if (!ct.toLowerCase().includes("application/json")) bad("Content-Type must be application/json.");
  const len = Number(req.headers.get("content-length") ?? "0");
  if (len > maxBytes) bad("The request is too large.");
  const text = await req.text();
  if (text.length > maxBytes) bad("The request is too large.");
  try {
    return JSON.parse(text);
  } catch {
    bad("The request body is not valid JSON.");
  }
}

/** Request -> validated IdentifyRequest. */
export async function parseRequest(req: Request): Promise<IdentifyRequest> {
  return validateBody(await readJson(req, MAX_BODY_BYTES));
}
