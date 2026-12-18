import type { Candidate, IdentifyResponse } from "./types";
import type { Lookup } from "./mineralIndex";

export const MAX_CANDIDATES = 3;

const DEFAULT_RETAKE_TIPS = [
  "초점을 맞춰 표본에 더 가까이 다가가 찍어 주세요.",
  "그늘진 자연광(창가 등)에서 그림자 없이 찍어 주세요.",
  "깨진 신선한 면과 겉면을 각각 찍고, 동전 같은 크기 비교물을 함께 놓아 주세요.",
];

const SAFETY_DEFAULT_RADIOACTIVE =
  "방사성 광물일 수 있습니다. 오래 몸에 지니거나 침실에 두지 말고, 만진 뒤에는 손을 씻고 가루를 흡입하지 마세요.";
const SAFETY_DEFAULT_TOXIC =
  "독성 성분이 있을 수 있는 광물입니다. 맛보거나 핥지 말고, 만진 뒤에는 손을 씻고 가루를 흡입하지 마세요.";

function s(v: unknown, max = 600): string {
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  if (typeof v !== "string") return "";
  return v.trim().slice(0, max);
}

function sa(v: unknown, maxItems = 6, maxLen = 300): string[] {
  if (!Array.isArray(v)) return typeof v === "string" && v.trim() ? [v.trim().slice(0, maxLen)] : [];
  return v.map((x) => s(x, maxLen)).filter(Boolean).slice(0, maxItems);
}

export function clampProbability(v: unknown): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
  if (!Number.isFinite(n)) return 0;
  // 0~1 소수로 준 경우 백분율로 해석
  const pct = n > 0 && n <= 1 && !Number.isInteger(n) ? n * 100 : n;
  return Math.min(100, Math.max(0, Math.round(pct)));
}

function normCandidate(raw: unknown): Candidate | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Record<string, unknown>;
  const name_ko = s(c.name_ko, 80);
  const name_en = s(c.name_en, 80);
  if (!name_ko && !name_en) return null;
  const id = typeof c.id === "string" && c.id.trim() ? c.id.trim().slice(0, 80) : null;
  return {
    id,
    name_ko: name_ko || name_en,
    name_en,
    formula: s(c.formula, 120),
    probability: clampProbability(c.probability),
    mohs: s(c.mohs, 40),
    streak: s(c.streak, 60),
    luster: s(c.luster, 60),
    crystal_system: s(c.crystal_system, 40),
    density: s(c.density, 40),
    why: s(c.why, 800),
    confirm_tests: sa(c.confirm_tests, 4),
    look_alikes: sa(c.look_alikes, 4),
  };
}

/** 합이 100을 넘으면 비례 축소(내림)해서 합 ≤ 100, 순서 유지 */
export function capSum(cands: Candidate[]): Candidate[] {
  const sum = cands.reduce((a, c) => a + c.probability, 0);
  if (sum <= 100) return cands;
  return cands.map((c) => ({ ...c, probability: Math.floor((c.probability * 100) / sum) }));
}

/**
 * 모델 도구 입력(unknown) → 계약을 만족하는 응답.
 * - 문자열/배열 타입 강제, 길이 제한
 * - probability 0~100 정수 clamp, 내림차순 정렬, 최대 3개, 합계 ≤ 100
 * - id 를 도감 목록과 맞추고(이름으로 교정) 없으면 null
 * - 도감의 독성/방사성 플래그로 safety 보강
 * - is_mineral=false 인데 retake_tips 가 없고 후보도 없으면 기본 재촬영 팁
 */
export function normalizeResponse(raw: unknown, lookup?: Lookup): IdentifyResponse {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  let candidates = (Array.isArray(r.candidates) ? r.candidates : [])
    .map(normCandidate)
    .filter((c): c is Candidate => c !== null);

  // 같은 후보 중복 제거 (높은 확률 유지)
  candidates.sort((a, b) => b.probability - a.probability);
  const seen = new Set<string>();
  candidates = candidates.filter((c) => {
    const key = (c.id ?? c.name_ko).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  candidates = capSum(candidates.slice(0, MAX_CANDIDATES));

  const safetyNotes: string[] = [];
  if (lookup && lookup.size > 0) {
    candidates = candidates.map((c) => {
      const hit = lookup.resolve(c.id, c.name_ko, c.name_en);
      if (!hit) return { ...c, id: null };
      if (hit.radioactive || hit.toxic) {
        const note = hit.safety || (hit.radioactive ? SAFETY_DEFAULT_RADIOACTIVE : SAFETY_DEFAULT_TOXIC);
        safetyNotes.push(`${hit.ko || c.name_ko}: ${note}`);
      }
      return { ...c, id: hit.id };
    });
  }

  let safety = s(r.safety, 800);
  if (!safety && safetyNotes.length) safety = safetyNotes.join(" ");

  const isMineral = typeof r.is_mineral === "boolean" ? r.is_mineral : candidates.length > 0;
  let retake = sa(r.retake_tips, 5);
  if (!isMineral && candidates.length === 0 && retake.length === 0) retake = [...DEFAULT_RETAKE_TIPS];

  let summary = s(r.summary, 600);
  if (!summary) {
    summary = candidates[0]
      ? `${candidates[0].name_ko}일 가능성이 가장 높습니다.`
      : "사진만으로는 판단하기 어렵습니다. 다시 찍어 주세요.";
  }

  return {
    is_mineral: isMineral,
    summary,
    observed: sa(r.observed, 8, 200),
    candidates,
    safety,
    retake_tips: retake,
  };
}
