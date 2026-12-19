import type { Confidence, PhotoAgreement, UserVerdict, VerdictBasis } from './types';

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  high: 'Confident',
  medium: 'Likely',
  low: 'Not sure yet',
};

export const AGREEMENT_LABEL: Record<PhotoAgreement, string> = {
  consistent: 'Photos agree',
  mixed: 'Photos disagree',
  single: 'Single photo',
};

export const VERDICT_LABEL: Record<UserVerdict, string> = {
  confirmed: 'Confirmed',
  corrected: 'Corrected',
  unsure: 'Not sure',
};

export const BASIS_OPTIONS: VerdictBasis[] = ['tests', 'label', 'expert', 'guess'];

export const BASIS_LABEL: Record<VerdictBasis, string> = {
  tests: 'Physical tests',
  label: 'Specimen label (known sample)',
  expert: 'Expert',
  guess: 'Just my guess (tentative)',
};

/** Label for a stored basis; older records have none. */
export function basisLabel(b: VerdictBasis | null | undefined): string {
  return b ? BASIS_LABEL[b] : 'not recorded';
}

export function isBasis(v: unknown): v is VerdictBasis {
  return typeof v === 'string' && (BASIS_OPTIONS as string[]).includes(v);
}

export function updatedAfter(n: number): string {
  return `Updated after ${n} ${n === 1 ? 'test' : 'tests'}`;
}
