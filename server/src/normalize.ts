import type { Candidate, Confidence, IdentifyResponse, NextTest, PhotoAgreement } from "./types";
import type { Lookup } from "./mineralIndex";
import { canonicalTest, DESTRUCTIVE_TESTS } from "./tests";

export const MAX_CANDIDATES = 3;
/** "high" confidence requires at least this top-1 probability. */
export const HIGH_CONFIDENCE_MIN_PROB = 70;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 5;
export const MAX_CLEAVAGE = 120;
export const MAX_FORMATION = 400;

const DEFAULT_RETAKE_TIPS = [
  "Move closer and make sure the specimen is in sharp focus.",
  "Shoot in soft daylight (for example near a window) without harsh shadows.",
  "Photograph a fresh broken surface as well as the outside, with a coin next to it for scale.",
];

const SAFETY_DEFAULT_RADIOACTIVE =
  "May be radioactive. Do not carry it on you or keep it in a bedroom, wash your hands after handling, and do not breathe its dust.";
const SAFETY_DEFAULT_TOXIC =
  "May contain toxic elements. Never lick or taste it, wash your hands after handling, and do not breathe its dust.";

export interface NormalizeContext {
  lookup?: Lookup;
  /** Number of photos sent (photo_agreement is forced to "single" for 1). */
  imageCount?: number;
  /** Canonical ids of tests already done (observations + loop answers); next_test may not repeat them. */
  usedTests?: Set<string>;
}

// Light post-filter for the "geology only" rule: drop sentences making healing / metaphysical claims.
const METAPHYSICAL_RE =
  /\b(chakras?|metaphysical|crystal healing|healing (?:propert|power|energ|stone|crystal)|spiritual|auras?|zodiac|vibrational|reiki)\w*/i;

function stripMetaphysical(text: string): string {
  if (!METAPHYSICAL_RE.test(text)) return text;
  return text
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => !METAPHYSICAL_RE.test(sentence))
    .join(" ")
    .trim();
}

function s(v: unknown, max = 600): string {
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  if (typeof v !== "string") return "";
  return stripMetaphysical(v.trim()).slice(0, max);
}

function sa(v: unknown, maxItems = 6, maxLen = 300): string[] {
  if (!Array.isArray(v)) return typeof v === "string" && s(v, maxLen) ? [s(v, maxLen)] : [];
  return v.map((x) => s(x, maxLen)).filter(Boolean).slice(0, maxItems);
}

export function clampProbability(v: unknown): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
  if (!Number.isFinite(n)) return 0;
  // A 0-1 fraction is interpreted as a percentage.
  const pct = n > 0 && n <= 1 && !Number.isInteger(n) ? n * 100 : n;
  return Math.min(100, Math.max(0, Math.round(pct)));
}

function normCandidate(raw: unknown): Candidate | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Record<string, unknown>;
  // v1 compatibility: name_en / name_ko if the model ever returns them
  const name = s(c.name, 80) || s(c.name_en, 80) || s(c.name_ko, 80);
  if (!name) return null;
  const id = typeof c.id === "string" && c.id.trim() ? c.id.trim().slice(0, 64) : null;
  return {
    id,
    name,
    formula: s(c.formula, 120),
    probability: clampProbability(c.probability),
    mohs: s(c.mohs, 40),
    streak: s(c.streak, 60),
    luster: s(c.luster, 60),
    crystal_system: s(c.crystal_system, 40),
    density: s(c.density, 40),
    cleavage: s(c.cleavage, MAX_CLEAVAGE),
    formation_environment: s(c.formation_environment, MAX_FORMATION),
    why: s(c.why, 800),
    look_alikes: sa(c.look_alikes, 4),
  };
}

/** If the sum exceeds 100, scale down proportionally (floor) so the sum is <= 100; order is kept. */
export function capSum(cands: Candidate[]): Candidate[] {
  const sum = cands.reduce((a, c) => a + c.probability, 0);
  if (sum <= 100) return cands;
  return cands.map((c) => ({ ...c, probability: Math.floor((c.probability * 100) / sum) }));
}

function confidenceFromProb(p: number): Confidence {
  return p >= 80 ? "high" : p >= 50 ? "medium" : "low";
}

/** Enforce the enum and keep it honest: "high" needs a strong top candidate; nothing to show -> "low". */
export function normConfidence(v: unknown, candidates: Candidate[]): Confidence {
  const top = candidates[0]?.probability ?? 0;
  if (candidates.length === 0) return "low";
  let c: Confidence = v === "high" || v === "medium" || v === "low" ? v : confidenceFromProb(top);
  if (c === "high" && top < HIGH_CONFIDENCE_MIN_PROB) c = "medium";
  return c;
}

export function normNextTest(raw: unknown, used: Set<string>): NextTest | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const t = raw as Record<string, unknown>;
  const test = canonicalTest(t.test);
  if (!test || used.has(test)) return null;
  const question = s(t.question, 160);
  if (!question) return null;
  const seen = new Set<string>();
  const options: string[] = [];
  for (const o of Array.isArray(t.options) ? t.options : []) {
    const v = s(o, 60);
    const k = v.toLowerCase();
    if (!v || seen.has(k)) continue;
    seen.add(k);
    options.push(v);
  }
  if (options.length < MIN_OPTIONS) return null;
  return { test, question, how: s(t.how, 300), options: options.slice(0, MAX_OPTIONS) };
}

/** True when any (top-3) candidate is an asbestos or radioactive mineral. */
export function hasDustHazard(candidates: Candidate[], dusty: Set<string>): boolean {
  return candidates.slice(0, MAX_CANDIDATES).some((c) => c.id !== null && dusty.has(c.id));
}

/**
 * Raw model tool input (unknown) -> a response that satisfies docs/CONTRACT.md v2.
 * - coerce strings/arrays, cap lengths, strip healing/metaphysical sentences
 * - probability integer 0-100, sorted desc, max 3, sum <= 100, duplicates removed
 * - ids matched against the mineral index (fixed by name/alias), null if unknown
 * - empty cleavage / formation_environment filled from the index when the id matches
 * - safety notes added from the index's toxic/radioactive flags
 * - confidence/photo_agreement enums enforced ("single" iff one photo)
 * - next_test dropped if confidence is high, it repeats a used test, or has < 2 options
 * - next_test dropped if it is destructive (streak / hardness / acid) and an asbestos or radioactive
 *   mineral is among the candidates
 */
export function normalizeResponse(raw: unknown, ctx: NormalizeContext = {}): IdentifyResponse {
  const { lookup, imageCount, usedTests = new Set<string>() } = ctx;
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  let candidates = (Array.isArray(r.candidates) ? r.candidates : [])
    .map(normCandidate)
    .filter((c): c is Candidate => c !== null);

  const safetyNotes: { name: string; note: string }[] = [];
  /** Candidate keys (id or name) whose index entry is asbestos or radioactive. */
  const dusty = new Set<string>();
  if (lookup && lookup.size > 0) {
    candidates = candidates.map((c) => {
      const hit = lookup.resolve(c.id, c.name);
      if (!hit) return { ...c, id: null };
      if (hit.hazard === "asbestos" || hit.hazard === "radioactive") dusty.add(hit.id);
      // Index safety notes (toxic / radioactive / asbestos-bearing varieties) are always surfaced.
      if (hit.radioactive || hit.toxic || hit.safety) {
        const note = hit.safety || (hit.radioactive ? SAFETY_DEFAULT_RADIOACTIVE : SAFETY_DEFAULT_TOXIC);
        safetyNotes.push({ name: hit.name || c.name, note });
      }
      // Fill empty reference fields from the field guide (these are never put in the prompt).
      return {
        ...c,
        id: hit.id,
        cleavage: c.cleavage || s(hit.cleavage, MAX_CLEAVAGE),
        formation_environment: c.formation_environment || s(hit.formation, MAX_FORMATION),
      };
    });
  }

  // Remove duplicates (keep the higher probability), then sort/cap.
  candidates.sort((a, b) => b.probability - a.probability);
  const seen = new Set<string>();
  candidates = candidates.filter((c) => {
    const key = (c.id ?? c.name).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  candidates = capSum(candidates.slice(0, MAX_CANDIDATES));

  let safety = s(r.safety, 800);
  const extra = safetyNotes
    .filter((n, i, all) => all.findIndex((m) => m.name === n.name) === i)
    .filter((n) => !safety.toLowerCase().includes(n.name.toLowerCase()))
    .map((n) => `${n.name}: ${n.note}`);
  if (extra.length) safety = [safety, ...extra].filter(Boolean).join(" ");

  const isMineral = typeof r.is_mineral === "boolean" ? r.is_mineral : candidates.length > 0;
  let retake = sa(r.retake_tips, 5);
  if (!isMineral && candidates.length === 0 && retake.length === 0) retake = [...DEFAULT_RETAKE_TIPS];

  let summary = s(r.summary, 600);
  if (!summary) {
    summary = candidates[0]
      ? `Most likely ${candidates[0].name}.`
      : "The photos are not clear enough to identify this specimen. Please retake them.";
  }

  const confidence = normConfidence(r.confidence, candidates);

  let photo_agreement: PhotoAgreement;
  let agreement_note = s(r.agreement_note, 300);
  if (imageCount === 1) {
    photo_agreement = "single";
    agreement_note = "";
  } else if (r.photo_agreement === "consistent" || r.photo_agreement === "mixed") {
    photo_agreement = r.photo_agreement;
  } else if (imageCount === undefined && r.photo_agreement === "single") {
    photo_agreement = "single";
  } else {
    photo_agreement = agreement_note ? "mixed" : "consistent";
  }
  if (photo_agreement !== "mixed") agreement_note = "";

  let next_test = confidence === "high" || candidates.length === 0 ? null : normNextTest(r.next_test, usedTests);
  // Never ask for a scratch, streak or acid test while an asbestos / radioactive mineral is in the top 3.
  if (next_test && hasDustHazard(candidates, dusty) && DESTRUCTIVE_TESTS.has(next_test.test)) next_test = null;

  return {
    is_mineral: isMineral,
    summary,
    confidence,
    photo_agreement,
    agreement_note,
    observed: sa(r.observed, 8, 200),
    candidates,
    next_test,
    safety,
    retake_tips: retake,
  };
}
