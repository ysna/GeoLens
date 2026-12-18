import type { Confidence, PhotoAgreement, UserVerdict } from './types';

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

export function updatedAfter(n: number): string {
  return `Updated after ${n} ${n === 1 ? 'test' : 'tests'}`;
}
