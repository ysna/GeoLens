/** Types for docs/CONTRACT.md (v2). */

export type Observations = {
  streak: string | null;
  hardness: string | null;
  magnetic: string | null;
  weight: string | null;
  acid: string | null;
  memo: string | null;
};

/** One answered step of the guided "next best test" loop. */
export type TestAnswer = { test: string; question: string; answer: string };

export type Confidence = 'high' | 'medium' | 'low';
export type PhotoAgreement = 'consistent' | 'mixed' | 'single';

export type Candidate = {
  id: string | null;
  name: string;
  formula: string;
  probability: number;
  mohs: string;
  streak: string;
  luster: string;
  crystal_system: string;
  density: string;
  /** v3: "" when the server did not say. */
  cleavage: string;
  /** v3: 1-2 sentences on how/where it forms; "" when missing. */
  formation_environment: string;
  why: string;
  look_alikes: string[];
};

export type NextTest = {
  test: string;
  question: string;
  how: string;
  options: string[];
};

export type IdentifyResult = {
  is_mineral: boolean;
  summary: string;
  confidence: Confidence;
  /** null when the server did not say (older server) — the tag is then hidden. */
  photo_agreement: PhotoAgreement | null;
  agreement_note: string;
  observed: string[];
  candidates: Candidate[];
  next_test: NextTest | null;
  safety: string;
  retake_tips: string[];
};

export type ApiErrorCode =
  | 'bad_request'
  | 'unauthorized'
  | 'rate_limited'
  | 'upstream'
  | 'network'
  | 'timeout'
  | 'config'
  | 'invalid_response'
  | 'unknown';

export type UserVerdict = 'confirmed' | 'corrected' | 'unsure';

/** "How do you know?" for a confirmed or corrected answer. Stays on the device. */
export type VerdictBasis = 'tests' | 'label' | 'expert' | 'guess';

/** POST /feedback body. Deliberately has no field that can carry photos, free text or device ids. */
export type FeedbackPayload = {
  app_version: string;
  photos_only_top: string | null;
  final_top: string | null;
  final_confidence: Confidence;
  tests_used: string[];
  user_label: string | null;
  user_verdict: UserVerdict;
};

export type MagneticLevel = 'none' | 'weak' | 'strong';

/** Most serious handling hazard of a mineral (data/minerals.json `hazard`). */
export type Hazard = 'none' | 'asbestos' | 'radioactive' | 'toxic';

/** data/minerals.json entry (v2, English). */
export type Mineral = {
  id: string;
  name: string;
  aliases: string[];
  formula: string;
  class: string;
  mohs_min: number;
  mohs_max: number;
  streak: string;
  luster: string;
  colors: string[];
  crystal_system: string;
  density_min: number;
  density_max: number;
  cleavage: string;
  magnetic: MagneticLevel;
  acid_reaction: string;
  fluorescence: string;
  toxic: boolean;
  radioactive: boolean;
  /** Derived from toxic/radioactive when an older asset has no `hazard`. */
  hazard: Hazard;
  safety_note: string;
  localities: string[];
  /** Notable US localities ([] when none listed). */
  us_localities: UsLocality[];
  /** USPS codes where it is common in ordinary rocks; ["*"] = widespread nationwide. */
  us_states_common: string[];
  description: string;
  tests: string[];
  /** v3 (optional in the data; [] / "" when missing). */
  environments: string[];
  formation: string;
  composition: CompositionPart[];
  composition_note: string;
};

export type UsLocality = { state: string; place: string };

export type CompositionPart = { element: string; wt_pct: number };
