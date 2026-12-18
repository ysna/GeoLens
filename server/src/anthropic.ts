import { ApiError } from "./errors";
import { buildSystemPrompt, buildUserText } from "./prompt";
import { IDENTIFY_TOOL, TOOL_NAME } from "./schema";
import type { Env, IdentifyRequest, MineralIndexEntry } from "./types";

export const API_URL = "https://api.anthropic.com/v1/messages";
export const DEFAULT_MODEL = "claude-sonnet-5-5";
const MAX_TOKENS = 8000;
// 서버측 refusal fallback 을 받는 모델 (그 외 모델에는 fallbacks 를 보내지 않음)
const FALLBACK_MODELS = /^claude-(sonnet-5-5|opus-5|opus-5-5|fable-5(-\d+)?|mythos-5(-\d+)?)$/;

type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export interface CallOptions {
  fetchImpl?: FetchLike;
  index?: MineralIndexEntry[];
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

interface ContentBlock {
  type: string;
  name?: string;
  input?: unknown;
  text?: string;
}
interface MessagesResponse {
  content?: ContentBlock[];
  stop_reason?: string;
  usage?: Record<string, unknown>;
}

export function buildRequestBody(env: Env, req: IdentifyRequest, index: MineralIndexEntry[]) {
  const model = env.MODEL?.trim() || DEFAULT_MODEL;
  const effort = env.EFFORT?.trim();
  const body: Record<string, unknown> = {
    model,
    max_tokens: MAX_TOKENS,
    // 시스템 프롬프트(+도감 목록)는 요청마다 동일 → 프롬프트 캐시
    system: [{ type: "text", text: buildSystemPrompt(index), cache_control: { type: "ephemeral" } }],
    tools: [IDENTIFY_TOOL],
    // Sonnet 5.5 / Opus 5.5 등은 강제 tool_choice(type "tool"/"any")를 400 으로 거부한다.
    // 그래서 auto + strict 도구 + 프롬프트 지시로 호출을 유도하고, 미호출 시 1회 재시도한다.
    tool_choice: { type: "auto", disable_parallel_tool_use: true },
    messages: [
      {
        role: "user",
        content: [
          ...req.images.map((img) => ({
            type: "image",
            source: { type: "base64", media_type: img.mediaType, data: img.data },
          })),
          { type: "text", text: buildUserText(req.observations, req.images.length) },
        ],
      },
    ],
  };
  if (effort && ["low", "medium", "high", "xhigh", "max"].includes(effort)) {
    body.output_config = { effort };
  }
  const useFallbacks = (env.FALLBACKS ?? "on").toLowerCase() !== "off" && FALLBACK_MODELS.test(model);
  if (useFallbacks) body.fallbacks = "default";
  return { body, useFallbacks };
}

/** 응답에서 도구 입력을 꺼낸다. 도구 호출이 없으면 텍스트 속 JSON 을 시도. 실패 시 null */
export function extractToolInput(msg: MessagesResponse): unknown | null {
  const blocks = msg.content ?? [];
  const tool = blocks.find((b) => b.type === "tool_use" && b.name === TOOL_NAME);
  if (tool && tool.input && typeof tool.input === "object") return tool.input;
  const text = blocks.filter((b) => b.type === "text").map((b) => b.text ?? "").join("\n");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      const obj = JSON.parse(text.slice(start, end + 1));
      if (obj && typeof obj === "object" && "candidates" in obj) return obj;
    } catch {
      /* ignore */
    }
  }
  return null;
}

const UPSTREAM_MSG = "감별 서버(AI)와 통신 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.";

/**
 * Anthropic Messages API 호출 → 도구 입력(정규화 전).
 * 전체 제한 시간(TIMEOUT_MS) 안에서 일시 오류(429/5xx/529, 도구 미호출)는 1회 재시도.
 */
export async function identifyWithClaude(env: Env, req: IdentifyRequest, opts: CallOptions = {}): Promise<unknown> {
  const apiKey = env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new ApiError("upstream", "서버 설정 오류입니다(API 키 없음). 관리자에게 알려 주세요.", 502, "missing ANTHROPIC_API_KEY");

  const doFetch: FetchLike = opts.fetchImpl ?? ((u, i) => fetch(u, i));
  const now = opts.now ?? Date.now;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const timeoutMs = Math.max(5_000, Number(env.TIMEOUT_MS) || 55_000);
  const deadline = now() + timeoutMs;

  const { body, useFallbacks } = buildRequestBody(env, req, opts.index ?? []);
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-api-key": apiKey,
    "anthropic-version": "2023-06-01",
  };
  if (useFallbacks) headers["anthropic-beta"] = "server-side-fallback-2026-07-01";
  const payload = JSON.stringify(body);

  let lastErr: ApiError | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const remaining = deadline - now();
    if (remaining < 3_000) break;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), remaining);
    let res: Response;
    try {
      res = await doFetch(API_URL, { method: "POST", headers, body: payload, signal: ctrl.signal });
    } catch (e) {
      clearTimeout(timer);
      const aborted = ctrl.signal.aborted || (e instanceof Error && e.name === "AbortError");
      throw new ApiError(
        "upstream",
        aborted ? "분석 시간이 너무 오래 걸렸습니다. 사진 수를 줄이거나 잠시 후 다시 시도해 주세요." : UPSTREAM_MSG,
        502,
        aborted ? "timeout" : `fetch failed: ${String(e)}`,
      );
    }
    clearTimeout(timer);

    if (!res.ok) {
      const detail = `anthropic ${res.status}: ${(await res.text().catch(() => "")).slice(0, 500)}`;
      if (res.status === 429) {
        lastErr = new ApiError("rate_limited", "지금 요청이 많아 처리할 수 없습니다. 잠시 후 다시 시도해 주세요.", 429, detail);
      } else if (res.status >= 500) {
        lastErr = new ApiError("upstream", UPSTREAM_MSG, 502, detail);
      } else {
        // 400/401/403/404/413 등: 재시도해도 같음 (설정 문제 또는 이미지 문제)
        throw new ApiError("upstream", UPSTREAM_MSG, 502, detail);
      }
      if (attempt === 0) await sleep(Math.min(1_500, Math.max(0, deadline - now() - 3_000)));
      continue;
    }

    let msg: MessagesResponse;
    try {
      msg = (await res.json()) as MessagesResponse;
    } catch {
      throw new ApiError("upstream", UPSTREAM_MSG, 502, "invalid JSON from anthropic");
    }
    console.log(JSON.stringify({ evt: "anthropic_usage", stop: msg.stop_reason, usage: msg.usage }));

    if (msg.stop_reason === "refusal") {
      throw new ApiError("upstream", "이 사진은 분석할 수 없습니다. 광물 표본이 잘 보이게 다시 찍어 주세요.", 502, "refusal");
    }
    const input = msg.stop_reason === "max_tokens" ? null : extractToolInput(msg);
    if (input) return input;
    lastErr = new ApiError("upstream", UPSTREAM_MSG, 502, `no tool call (stop_reason=${msg.stop_reason})`);
  }
  throw lastErr ?? new ApiError("upstream", "분석 시간이 너무 오래 걸렸습니다. 잠시 후 다시 시도해 주세요.", 502, "timeout");
}
