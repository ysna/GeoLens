export interface Env {
  ANTHROPIC_API_KEY?: string;
  APP_KEY?: string;
  MODEL?: string;
  EFFORT?: string;
  TIMEOUT_MS?: string;
  ALLOWED_ORIGINS?: string;
  RATE_LIMIT_PER_MIN?: string;
  FALLBACKS?: string;
  /** Cloudflare Rate Limiting binding (wrangler.toml [[ratelimits]]). Optional. */
  RATE_LIMITER?: { limit(opts: { key: string }): Promise<{ success: boolean }> };
  /** Cloudflare D1 database for opt-in accuracy feedback (wrangler.toml [[d1_databases]]). Optional. */
  DB?: D1Database;
}

export interface Observations {
  streak: string | null;
  hardness: string | null;
  magnetic: string | null;
  weight: string | null;
  acid: string | null;
  memo: string | null;
}

/** One answered step of the guided "next best test" loop. */
export interface TestAnswer {
  test: string;
  question: string;
  answer: string;
}

export type MediaType = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

export interface ValidImage {
  data: string; // base64, no prefix
  mediaType: MediaType;
  bytes: number;
}

export interface IdentifyRequest {
  images: ValidImage[];
  observations: Observations;
  tests: TestAnswer[];
}

export type Confidence = "high" | "medium" | "low";
export type PhotoAgreement = "consistent" | "mixed" | "single";

export interface Candidate {
  id: string | null;
  name: string;
  formula: string;
  probability: number;
  mohs: string;
  streak: string;
  luster: string;
  crystal_system: string;
  density: string;
  /** v3: e.g. "perfect rhombohedral in 3 directions"; "" if unknown */
  cleavage: string;
  /** v3: 1-2 sentences on how/where it forms; "" if unknown */
  formation_environment: string;
  why: string;
  look_alikes: string[];
}

export interface NextTest {
  test: string;
  question: string;
  how: string;
  options: string[];
}

export interface IdentifyResponse {
  is_mineral: boolean;
  summary: string;
  confidence: Confidence;
  photo_agreement: PhotoAgreement;
  agreement_note: string;
  observed: string[];
  candidates: Candidate[];
  next_test: NextTest | null;
  safety: string;
  retake_tips: string[];
}

/** Compact entry generated from data/minerals.json by scripts/build-mineral-index.mjs */
export interface MineralIndexEntry {
  id: string;
  name: string;
  aliases?: string[];
  toxic?: boolean;
  radioactive?: boolean;
  /** Most serious handling hazard (absent = none). asbestos / radioactive suppress destructive next tests. */
  hazard?: "asbestos" | "radioactive" | "toxic";
  safety?: string;
  /** Reference cleavage, used only as a fallback when the model leaves cleavage empty (not sent in the prompt). */
  cleavage?: string;
  /** Reference formation text, used only as a fallback for formation_environment (not sent in the prompt). */
  formation?: string;
}
