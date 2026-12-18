/** docs/CONTRACT.md 의 타입 정의 */

export type Observations = {
  streak: string | null;
  hardness: string | null;
  magnetic: string | null;
  weight: string | null;
  acid: string | null;
  memo: string | null;
};

export type Candidate = {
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
};

export type IdentifyResult = {
  is_mineral: boolean;
  summary: string;
  observed: string[];
  candidates: Candidate[];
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

export type Mineral = {
  id: string;
  name_ko: string;
  name_en: string;
  aliases_ko: string[];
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
  magnetic: boolean;
  acid_reaction: string;
  toxic: boolean;
  radioactive: boolean;
  safety_note: string;
  korea_localities: string[];
  description: string;
  tests: string[];
};
