import { isSampleRecord, type HistoryRecord } from './history-core';
import { cleanId } from './normalize';
import type { Confidence, FeedbackPayload, UserVerdict } from './types';

/**
 * Builds the opt-in POST /feedback body (docs/CONTRACT.md). Only these seven keys ever leave the
 * device: no photos, no notes/free text, no device or user ids. Mineral ids and test names are
 * forced to short lower-case slugs, so even a free-text answer typed by the user can never be sent.
 */
export function buildFeedbackPayload(input: {
  appVersion: string;
  photosOnlyTop: string | null | undefined;
  finalTop: string | null | undefined;
  finalConfidence: Confidence;
  testsUsed: string[];
  userLabel: string | null | undefined;
  verdict: UserVerdict;
}): FeedbackPayload {
  const version = /^\d+\.\d+\.\d+$/.test(input.appVersion) ? input.appVersion : '0.0.0';
  const tests = Array.from(
    new Set(input.testsUsed.map(cleanId).filter((t): t is string => t !== null))
  ).slice(0, 10);
  const finalTop = cleanId(input.finalTop);
  return {
    app_version: version,
    photos_only_top: cleanId(input.photosOnlyTop),
    final_top: finalTop,
    final_confidence: input.finalConfidence,
    tests_used: tests,
    user_label:
      input.verdict === 'unsure'
        ? null
        : input.verdict === 'confirmed'
          ? finalTop
          : cleanId(input.userLabel),
    user_verdict: input.verdict,
  };
}

/** Feedback for a stored specimen that has a verdict; null if there is nothing to report. */
export function feedbackFromRecord(rec: HistoryRecord, appVersion: string): FeedbackPayload | null {
  // The offline sample demo is scripted, not a real specimen: never report it.
  if (isSampleRecord(rec)) return null;
  if (!rec.verdict || !rec.result.is_mineral) return null;
  return buildFeedbackPayload({
    appVersion,
    photosOnlyTop: rec.photosOnlyTop?.id,
    finalTop: rec.result.candidates[0]?.id,
    finalConfidence: rec.result.confidence,
    testsUsed: rec.tests.map((t) => t.test),
    userLabel: rec.verdict.labelId,
    verdict: rec.verdict.verdict,
  });
}
