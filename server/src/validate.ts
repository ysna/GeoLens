import { ApiError } from "./errors";
import type { IdentifyRequest, MediaType, Observations, ValidImage } from "./types";

export const MAX_IMAGES = 3;
/** 이미지 1장 디코딩 후 최대 크기 (계약: ~1.5MB, 약간 여유) */
export const MAX_IMAGE_BYTES = 1_800_000;
/** 요청 본문 최대 크기 (3장 base64 + 여유) */
export const MAX_BODY_BYTES = 8_000_000;
export const MAX_OBS_LEN = 200;
export const MAX_MEMO_LEN = 500;

const OBS_KEYS = ["streak", "hardness", "magnetic", "weight", "acid", "memo"] as const;
const B64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

function bad(msg: string, detail?: string): never {
  throw new ApiError("bad_request", msg, undefined, detail);
}

/** base64 앞부분만 디코딩해 매직 바이트로 형식 판별 */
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
  if (typeof raw !== "string" || raw.length === 0) bad(`${n}번째 사진 데이터가 비어 있습니다.`);
  let s = raw as string;
  // 관대하게: data: 접두사와 공백/줄바꿈은 제거
  const m = /^data:[^;,]+;base64,/.exec(s);
  if (m) s = s.slice(m[0].length);
  s = s.replace(/\s+/g, "");
  if (s.length % 4 !== 0 || !B64_RE.test(s)) bad(`${n}번째 사진이 올바른 base64 형식이 아닙니다.`);
  const bytes = decodedSize(s);
  if (bytes > MAX_IMAGE_BYTES) {
    bad(`${n}번째 사진이 너무 큽니다(최대 약 1.5MB). 해상도를 낮춰 다시 보내 주세요.`);
  }
  if (bytes < 100) bad(`${n}번째 사진이 너무 작거나 손상되었습니다.`);
  const mediaType = sniffMediaType(s);
  if (!mediaType) bad(`${n}번째 사진 형식을 알 수 없습니다. JPEG 사진을 보내 주세요.`);
  return { data: s, mediaType, bytes };
}

function cleanText(v: unknown, max: number, key: string): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v !== "string") bad(`관찰 항목(${key}) 값이 올바르지 않습니다.`);
  // 제어문자 제거, 공백 정리
  const t = (v as string).replace(/[\u0000-\u001f\u007f]+/g, " ").trim();
  if (!t) return null;
  if (t.length > max) bad(`관찰 항목(${key})이 너무 깁니다(최대 ${max}자).`);
  return t;
}

export function validateObservations(raw: unknown): Observations {
  const out: Observations = { streak: null, hardness: null, magnetic: null, weight: null, acid: null, memo: null };
  if (raw === null || raw === undefined) return out;
  if (typeof raw !== "object" || Array.isArray(raw)) bad("observations 형식이 올바르지 않습니다.");
  const o = raw as Record<string, unknown>;
  for (const k of OBS_KEYS) out[k] = cleanText(o[k], k === "memo" ? MAX_MEMO_LEN : MAX_OBS_LEN, k);
  return out;
}

export function validateBody(body: unknown): IdentifyRequest {
  if (!body || typeof body !== "object" || Array.isArray(body)) bad("요청 본문이 JSON 객체가 아닙니다.");
  const b = body as Record<string, unknown>;
  if (!Array.isArray(b.images)) bad("사진(images)이 없습니다. 1~3장을 보내 주세요.");
  const imgs = b.images as unknown[];
  if (imgs.length < 1 || imgs.length > MAX_IMAGES) bad("사진은 1~3장까지 보낼 수 있습니다.");
  return { images: imgs.map(validateImage), observations: validateObservations(b.observations) };
}

/** Request → 검증된 IdentifyRequest. 크기 제한을 스트림 읽기 전에/후에 모두 확인 */
export async function parseRequest(req: Request): Promise<IdentifyRequest> {
  const ct = req.headers.get("content-type") ?? "";
  if (!ct.toLowerCase().includes("application/json")) bad("Content-Type 은 application/json 이어야 합니다.");
  const len = Number(req.headers.get("content-length") ?? "0");
  if (len > MAX_BODY_BYTES) bad("요청이 너무 큽니다. 사진 크기를 줄여 주세요.");
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) bad("요청이 너무 큽니다. 사진 크기를 줄여 주세요.");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    bad("요청 본문을 JSON 으로 읽을 수 없습니다.");
  }
  return validateBody(body);
}
