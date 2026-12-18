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
}

export interface Observations {
  streak: string | null;
  hardness: string | null;
  magnetic: string | null;
  weight: string | null;
  acid: string | null;
  memo: string | null;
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
}

export interface Candidate {
  id: string | null;
  name_ko: string;
  name_en: string;
  formula: string;
  probability: number;
  mohs: string;
  streak: string;
  luster: string;
  crystal_system: string;
  density: string;
  why: string;
  confirm_tests: string[];
  look_alikes: string[];
}

export interface IdentifyResponse {
  is_mineral: boolean;
  summary: string;
  observed: string[];
  candidates: Candidate[];
  safety: string;
  retake_tips: string[];
}

export interface MineralIndexEntry {
  id: string;
  ko: string;
  en: string;
  aka?: string[];
  toxic?: boolean;
  radioactive?: boolean;
  safety?: string;
}
