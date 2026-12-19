/**
 * Geologic time line (pure). Era boundaries from the ICS International Chronostratigraphic Chart
 * (v2024/12; unchanged in v2026/06): base Hadean 4567 Ma, base Cambrian/Paleozoic 538.8 Ma,
 * base Triassic/Mesozoic 251.902 Ma, base Paleogene/Cenozoic 66.0 Ma.
 *
 * The bar is piecewise-linear: each era gets a fixed share of the width so the short Cenozoic stays
 * visible. Eras are therefore NOT drawn to scale (the Precambrian is ~88% of Earth history).
 */

export const EARTH_AGE_MA = 4567;

export type Era = { id: string; name: string; startMa: number; endMa: number; /** share of bar width */ w: number };

export const ERAS: Era[] = [
  { id: 'precambrian', name: 'Precambrian', startMa: EARTH_AGE_MA, endMa: 538.8, w: 0.34 },
  { id: 'paleozoic', name: 'Paleozoic', startMa: 538.8, endMa: 251.902, w: 0.22 },
  { id: 'mesozoic', name: 'Mesozoic', startMa: 251.902, endMa: 66, w: 0.22 },
  { id: 'cenozoic', name: 'Cenozoic', startMa: 66, endMa: 0, w: 0.22 },
];

/** Age in Ma → position 0 (Earth's formation, left) … 1 (today, right). Clamped; NaN → null. */
export function timePos(ageMa: number): number | null {
  if (!Number.isFinite(ageMa)) return null;
  const a = Math.min(EARTH_AGE_MA, Math.max(0, ageMa));
  let x = 0;
  for (const e of ERAS) {
    if (a <= e.startMa && a >= e.endMa) return x + (e.w * (e.startMa - a)) / (e.startMa - e.endMa);
    x += e.w;
  }
  return 1;
}

/** Era a given age falls in (boundary ages go to the younger era, as on the ICS chart). */
export function eraAt(ageMa: number): Era | null {
  if (!Number.isFinite(ageMa) || ageMa < 0 || ageMa > EARTH_AGE_MA) return null;
  for (let i = ERAS.length - 1; i >= 0; i--) if (ageMa <= ERAS[i].startMa) return ERAS[i];
  return null;
}

/**
 * Span to draw for a unit's age range (bottom = older, top = younger), as [left, right] fractions.
 * A very narrow span is widened to `minW` around its centre so it stays visible. Null when no age.
 */
export function ageSpan(bAgeMa: number | null | undefined, tAgeMa: number | null | undefined, minW = 0.02): [number, number] | null {
  const b = bAgeMa ?? tAgeMa, t = tAgeMa ?? bAgeMa;
  if (b == null || t == null) return null;
  const l = timePos(Math.max(b, t)), r = timePos(Math.min(b, t));
  if (l == null || r == null) return null;
  if (r - l >= minW) return [l, r];
  const c = (l + r) / 2;
  const lo = Math.max(0, Math.min(1 - minW, c - minW / 2));
  return [lo, lo + minW];
}
