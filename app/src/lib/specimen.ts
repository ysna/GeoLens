import type { Candidate, IdentifyResult, NextTest, Observations, TestAnswer } from './types';

/**
 * State of one specimen while the user works through the guided "next best test" loop.
 * Pure reducer-style helpers so the loop is unit-testable without React.
 */
export type SpecimenState = {
  /** Answers given in the loop, in order. Sent as `tests` on every re-run. */
  tests: TestAnswer[];
  /** First result for this specimen (photos + any observations entered up front). */
  photosOnly: IdentifyResult | null;
  /** Latest result (after the most recent re-run). */
  current: IdentifyResult | null;
};

export const EMPTY_SPECIMEN: SpecimenState = { tests: [], photosOnly: null, current: null };

/** Record a fresh /identify result. The very first one is kept as the photos-only baseline. */
export function applyResult(state: SpecimenState, result: IdentifyResult): SpecimenState {
  return { ...state, photosOnly: state.photosOnly ?? result, current: result };
}

/**
 * Append the user's answer to a proposed test. Returns the same state if the option is not one of
 * the test's options or the test was already answered (prevents double taps from duplicating).
 */
export function answerTest(state: SpecimenState, next: NextTest, answer: string): SpecimenState {
  if (!next.options.includes(answer)) return state;
  if (state.tests.some((t) => t.test === next.test)) return state;
  return { ...state, tests: [...state.tests, { test: next.test, question: next.question, answer }] };
}

export function topCandidate(r: IdentifyResult | null | undefined): Candidate | null {
  return r && r.is_mineral ? (r.candidates[0] ?? null) : null;
}

/** Did the leading candidate change between the photos-only result and now? */
export function topChanged(state: SpecimenState): boolean {
  const a = topCandidate(state.photosOnly);
  const b = topCandidate(state.current);
  if (!a || !b) return false;
  return (a.id ?? a.name.toLowerCase()) !== (b.id ?? b.name.toLowerCase());
}

/** Exact JSON body for POST /identify. */
export function buildIdentifyBody(images: string[], observations: Observations, tests: TestAnswer[]) {
  return {
    images,
    observations,
    tests: tests.map(({ test, question, answer }) => ({ test, question, answer })),
  };
}
