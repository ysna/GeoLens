import { ApiError } from "./errors";
import { TEST_IDS, canonicalTest } from "./tests";
import type { Confidence } from "./types";

/**
 * Opt-in accuracy feedback (docs/CONTRACT.md "POST /feedback").
 * Only ids, enums and a version string are accepted: no images, no free text, no device ids, no IPs.
 * Rows carry only the UTC day, not a timestamp.
 */

export const MAX_FEEDBACK_BYTES = 2_048;
export const MAX_TESTS_USED = 10;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VERSION_RE = /^[0-9A-Za-z][0-9A-Za-z.+-]{0,19}$/;
const KEYS = ["app_version", "photos_only_top", "final_top", "final_confidence", "tests_used", "user_label", "user_verdict"];
const VERDICTS = ["confirmed", "corrected", "unsure"] as const;
const CONFIDENCES = ["high", "medium", "low"] as const;
const TEST_SET = new Set<string>(TEST_IDS);

export type Verdict = (typeof VERDICTS)[number];

export interface FeedbackRecord {
  app_version: string;
  photos_only_top: string | null;
  final_top: string | null;
  final_confidence: Confidence | null;
  tests_used: string[];
  user_label: string | null;
  user_verdict: Verdict;
}

function bad(msg: string): never {
  throw new ApiError("bad_request", msg);
}

function slugOrNull(v: unknown, key: string): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v !== "string" || v.length > 64 || !SLUG_RE.test(v)) bad(`${key} must be a mineral id (lowercase slug, max 64 characters) or null.`);
  return v;
}

export function validateFeedback(body: unknown): FeedbackRecord {
  if (!body || typeof body !== "object" || Array.isArray(body)) bad("The request body must be a JSON object.");
  const b = body as Record<string, unknown>;
  const unknown = Object.keys(b).filter((k) => !KEYS.includes(k));
  if (unknown.length) bad(`Unknown field(s): ${unknown.slice(0, 3).map((k) => k.slice(0, 32)).join(", ")}.`);

  if (typeof b.app_version !== "string" || !VERSION_RE.test(b.app_version)) bad("app_version is missing or invalid.");

  const photos_only_top = slugOrNull(b.photos_only_top, "photos_only_top");
  const final_top = slugOrNull(b.final_top, "final_top");
  let user_label = slugOrNull(b.user_label, "user_label");

  let final_confidence: Confidence | null = null;
  if (b.final_confidence !== null && b.final_confidence !== undefined) {
    if (!(CONFIDENCES as readonly unknown[]).includes(b.final_confidence)) bad("final_confidence must be high, medium, low or null.");
    final_confidence = b.final_confidence as Confidence;
  }

  let tests_used: string[] = [];
  if (b.tests_used !== undefined && b.tests_used !== null) {
    if (!Array.isArray(b.tests_used)) bad("tests_used must be an array.");
    if (b.tests_used.length > MAX_TESTS_USED) bad(`tests_used may contain at most ${MAX_TESTS_USED} tests.`);
    // Canonicalize aliases (e.g. "magnet" -> "magnetic") and silently drop unknown names,
    // so an older or newer app version never loses a whole feedback record over one test name.
    const ids: string[] = [];
    for (const t of b.tests_used) {
      if (typeof t !== "string") bad("tests_used must contain strings.");
      const c = canonicalTest(t);
      if (c) ids.push(c);
    }
    tests_used = [...new Set(ids)];
  }

  if (!(VERDICTS as readonly unknown[]).includes(b.user_verdict)) bad("user_verdict must be confirmed, corrected or unsure.");
  const user_verdict = b.user_verdict as Verdict;

  if (user_verdict === "confirmed") {
    if (!final_top) bad("A confirmed result needs final_top.");
    if (user_label === null) user_label = final_top;
    if (user_label !== final_top) bad("For a confirmed result user_label must equal final_top.");
  } else if (user_verdict === "corrected") {
    if (user_label !== null && user_label === final_top) bad("For a corrected result user_label must differ from final_top.");
  }

  return { app_version: b.app_version, photos_only_top, final_top, final_confidence, tests_used, user_label, user_verdict };
}

export async function insertFeedback(db: D1Database, rec: FeedbackRecord, now = new Date()): Promise<void> {
  await db
    .prepare(
      `INSERT INTO feedback (day, app_version, photos_only_top, final_top, final_confidence, tests_used, n_tests, user_label, user_verdict)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      now.toISOString().slice(0, 10),
      rec.app_version,
      rec.photos_only_top,
      rec.final_top,
      rec.final_confidence,
      JSON.stringify(rec.tests_used),
      rec.tests_used.length,
      rec.user_label,
      rec.user_verdict,
    )
    .run();
}

// A record is "labelled" when the user gave a definite label (confirmed or corrected with a label).
const LABELLED = "user_label IS NOT NULL AND user_verdict <> 'unsure'";

interface TotalsRow {
  total: number | null;
  confirmed: number | null;
  corrected: number | null;
  unsure: number | null;
  labelled: number | null;
  photos_only_correct: number | null;
  final_correct: number | null;
  with_tests: number | null;
  avg_tests: number | null;
}
interface ConfRow {
  final_confidence: string | null;
  labelled: number;
  correct: number;
}
interface TestRow {
  test: string;
  n: number;
}

const rate = (num: number, den: number) => (den > 0 ? Math.round((num / den) * 1000) / 1000 : null);

export async function computeStats(db: D1Database) {
  const totals = (await db
    .prepare(
      `SELECT COUNT(*) AS total,
        SUM(user_verdict = 'confirmed') AS confirmed,
        SUM(user_verdict = 'corrected') AS corrected,
        SUM(user_verdict = 'unsure') AS unsure,
        SUM(${LABELLED}) AS labelled,
        SUM(${LABELLED} AND photos_only_top IS NOT NULL AND photos_only_top = user_label) AS photos_only_correct,
        SUM(${LABELLED} AND final_top IS NOT NULL AND final_top = user_label) AS final_correct,
        SUM(n_tests > 0) AS with_tests,
        AVG(n_tests) AS avg_tests
      FROM feedback`,
    )
    .first<TotalsRow>()) ?? ({} as TotalsRow);

  const conf = await db
    .prepare(
      `SELECT final_confidence, COUNT(*) AS labelled, SUM(final_top IS NOT NULL AND final_top = user_label) AS correct
       FROM feedback WHERE ${LABELLED} GROUP BY final_confidence`,
    )
    .all<ConfRow>();

  const tests = await db
    .prepare(`SELECT j.value AS test, COUNT(*) AS n FROM feedback, json_each(feedback.tests_used) AS j GROUP BY j.value`)
    .all<TestRow>();

  const n = (v: number | null | undefined) => Number(v ?? 0);
  const labelled = n(totals.labelled);
  const by_confidence: Record<string, { labelled: number; correct: number; rate: number | null }> = {};
  for (const c of ["high", "medium", "low"]) by_confidence[c] = { labelled: 0, correct: 0, rate: null };
  for (const row of conf.results ?? []) {
    const k = row.final_confidence ?? "unknown";
    by_confidence[k] = { labelled: n(row.labelled), correct: n(row.correct), rate: rate(n(row.correct), n(row.labelled)) };
  }
  const test_usage: Record<string, number> = {};
  for (const t of TEST_IDS) test_usage[t] = 0;
  for (const row of tests.results ?? []) if (TEST_SET.has(row.test)) test_usage[row.test] = n(row.n);

  return {
    total: n(totals.total),
    verdicts: { confirmed: n(totals.confirmed), corrected: n(totals.corrected), unsure: n(totals.unsure) },
    labelled,
    top1: {
      photos_only: { correct: n(totals.photos_only_correct), rate: rate(n(totals.photos_only_correct), labelled) },
      after_tests: { correct: n(totals.final_correct), rate: rate(n(totals.final_correct), labelled) },
    },
    with_tests: n(totals.with_tests),
    avg_tests: totals.avg_tests === null || totals.avg_tests === undefined ? null : Math.round(totals.avg_tests * 100) / 100,
    by_confidence,
    test_usage,
    note: "Opt-in, anonymous user feedback. Rates are top-1 agreement with the user's own label among labelled records; not a controlled benchmark.",
  };
}
