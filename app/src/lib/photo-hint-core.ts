/**
 * Photo hint (pure, unit-tested): what the small on-device model makes of a specimen photo when there is
 * no signal. It is often wrong, so the UI states its measured accuracy first, shows ranks rather than
 * scores, and leaves out minerals the user's own tests rule out. Never a verdict, never part of the
 * notebook result or accuracy statistics.
 */
import info from '../../assets/model/photo-model.json';
import type { FieldMatches } from './field-match';
import { getMineral, MINERALS } from './minerals';
import { isDustHazard } from './safety';
import type { Mineral } from './types';

export const HINT_SIZE = 224;
export const HINT_COUNT = 5;

/** Mineral ids the model can answer, in output order, and how it did on photos it was not trained on. */
export const HINT_CLASSES: string[] = info.classes;
export const HINT_ACCURACY = info.test;

/** Probability per mineral id, most likely first. */
export type PhotoHint = { id: string; p: number }[];

const percent = (x: number) => `${Math.round(x * 100)}%`;

/** Shown before the first use and next to every hint. Keep the numbers from the measured test. */
export const HINT_LIMITS = [
  `Often wrong. On ${HINT_ACCURACY.photos.toLocaleString('en-US')} museum photos it had not seen, its first guess was right ${percent(HINT_ACCURACY.top1)} of the time, and the right mineral was in its top five ${percent(HINT_ACCURACY.top5)} of the time.`,
  'Expect worse on rough field finds: it learned from clean collector photos.',
  `It knows ${HINT_CLASSES.length} of the ${MINERALS.length} minerals in GeoLens, and it does not recognize ordinary rocks, glass or slag.`,
  'It can miss asbestos and radioactive minerals. Never use it to decide that a specimen is safe.',
] as const;

/** RGB bytes of a HINT_SIZE square → the model's float input (0–255; the model normalizes itself). */
export function toInput(rgb: ArrayLike<number>): Float32Array {
  if (rgb.length !== HINT_SIZE * HINT_SIZE * 3) throw new Error('Unexpected image size');
  return Float32Array.from(rgb);
}

/** Resize so the short side fits, then cut the middle square — as in training. */
export function squareCrop(width: number, height: number) {
  const scale = HINT_SIZE / Math.min(width, height);
  const w = Math.max(HINT_SIZE, Math.round(width * scale));
  const h = Math.max(HINT_SIZE, Math.round(height * scale));
  return {
    resize: { width: w, height: h },
    crop: { originX: Math.floor((w - HINT_SIZE) / 2), originY: Math.floor((h - HINT_SIZE) / 2), width: HINT_SIZE, height: HINT_SIZE },
  };
}

/** One hint from the raw model outputs of 1–3 photos of the same specimen. */
export function toHint(logits: ArrayLike<number>[]): PhotoHint {
  if (!logits.length || logits.some((l) => l.length !== HINT_CLASSES.length)) throw new Error('Unexpected model output');
  const mean = HINT_CLASSES.map(() => 0);
  for (const l of logits) {
    const max = Math.max(...Array.from(l));
    const exp = Array.from(l, (x) => Math.exp(x - max));
    const sum = exp.reduce((a, b) => a + b, 0);
    exp.forEach((e, i) => (mean[i] += e / sum / logits.length));
  }
  return HINT_CLASSES.map((id, i) => ({ id, p: Math.round(mean[i] * 1e4) / 1e4 })).sort((a, b) => b.p - a.p);
}

/** Below this the first guess was right for only 18% of the test photos. */
const UNSURE_BELOW = 0.2;

/** True when nothing stood out: the photo may show a mineral, or a rock, that the model does not know. */
export const hintUnsure = (hint: PhotoHint): boolean => (hint[0]?.p ?? 0) < UNSURE_BELOW;

/** The hint's leading minerals that the user's answers do not rule out. */
export function hintedMinerals(hint: PhotoHint, matches: FieldMatches): Mineral[] {
  const left = new Set(matches.matches.map((m) => m.mineral.id));
  return hint
    .filter((h) => left.has(h.id))
    .slice(0, HINT_COUNT)
    .map((h) => getMineral(h.id))
    .filter((m): m is Mineral => !!m);
}

/** Asbestos and radioactive minerals among the leading three of the hint. */
export const hintHazards = (minerals: Mineral[]): Mineral[] => minerals.slice(0, 3).filter(isDustHazard);
