import type { Observations } from './types';

/**
 * Option strings shared with the server prompt (docs/CONTRACT.md v2). They are sent verbatim,
 * so keep them byte-identical to the contract — change the server at the same time if you edit them.
 */
export const STREAK_OPTIONS = [
  'white/colorless',
  'gray',
  'black',
  'reddish-brown',
  'yellowish-brown',
  'yellow',
  'green',
  'blue',
  'other',
] as const;

export const HARDNESS_OPTIONS = [
  'Scratched by fingernail (≤2.5)',
  'Scratched by copper coin (2.5–3.5)',
  'Scratched by steel knife (3.5–5.5)',
  'Scratches glass (5.5–6.5)',
  'Not scratched by steel file (≥6.5)',
] as const;

export const MAGNETIC_OPTIONS = ['Strongly attracted', 'Weakly attracted', 'No reaction'] as const;
export const WEIGHT_OPTIONS = ['Light for its size', 'Average', 'Heavy for its size'] as const;
export const ACID_OPTIONS = ['Fizzes strongly', 'Fizzes only when powdered', 'No reaction'] as const;

export const EMPTY_OBSERVATIONS: Observations = {
  streak: null,
  hardness: null,
  magnetic: null,
  weight: null,
  acid: null,
  memo: null,
};

export function hasAnyObservation(o: Observations): boolean {
  return Object.values(o).some((v) => typeof v === 'string' && v.trim().length > 0);
}

/** Empty memo becomes null; memo capped at 500 chars. */
export function cleanObservations(o: Observations): Observations {
  const memo = o.memo?.trim();
  return { ...o, memo: memo ? memo.slice(0, 500) : null };
}
