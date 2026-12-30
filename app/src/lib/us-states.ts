/**
 * Offline US state lookup (pure). Simplified Census outlines from assets/us-states.json
 * (built by scripts/build-us-states.js). No network: coordinates never leave the phone here.
 */
import raw from '../../assets/us-states.json';

export type StateShape = { code: string; name: string; bbox: [number, number, number, number]; rings: number[][] };
export type StatesData = { states: StateShape[] };

const DATA = raw as unknown as StatesData;

export const US_STATES: { code: string; name: string }[] = DATA.states
  .map(({ code, name }) => ({ code, name }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));

const NAME = new Map(US_STATES.map((s) => [s.code, s.name]));

export function stateName(code: string | null | undefined): string | null {
  return code ? NAME.get(code.toUpperCase()) ?? null : null;
}

export function isStateCode(code: unknown): code is string {
  return typeof code === 'string' && NAME.has(code.toUpperCase());
}

/** [west, south, east, north] of the state outline. */
export function stateBounds(code: string): [number, number, number, number] | null {
  return DATA.states.find((s) => s.code === code.toUpperCase())?.bbox ?? null;
}

/** Even-odd test over all rings (holes and islands included). */
function inside(rings: number[][], lon: number, lat: number): boolean {
  let hit = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1];
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
    }
  }
  return hit;
}

/** Squared distance in "degrees at this latitude" from the point to the nearest edge. */
function edgeDist2(rings: number[][], lon: number, lat: number, k: number): number {
  let best = Infinity;
  for (const r of rings) {
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const ax = r[j] * k, ay = r[j + 1], bx = r[i] * k, by = r[i + 1];
      const px = lon * k, py = lat;
      const dx = bx - ax, dy = by - ay;
      const len = dx * dx + dy * dy;
      const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
      const ex = ax + t * dx - px, ey = ay + t * dy - py;
      best = Math.min(best, ex * ex + ey * ey);
    }
  }
  return best;
}

/** Coastline slack: a point this close (in degrees of latitude, ~22 km) to a simplified outline still counts. */
const SLACK_DEG = 0.2;

/**
 * Which US state (USPS code) contains the point, or null (ocean, Canada, Mexico, territories).
 * Falls back to the nearest outline within ~20 km so harbours and beaches cut off by simplification still resolve.
 */
export function stateAt(lat: number, lon: number, data: StatesData = DATA): string | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const near = data.states.filter(({ bbox: [w, s, e, n] }) => lon >= w - SLACK_DEG * 2 && lon <= e + SLACK_DEG * 2 && lat >= s - SLACK_DEG && lat <= n + SLACK_DEG);
  for (const st of near) if (inside(st.rings, lon, lat)) return st.code;
  const k = Math.cos((lat * Math.PI) / 180);
  let best: string | null = null;
  let bestD = SLACK_DEG * SLACK_DEG;
  for (const st of near) {
    const d = edgeDist2(st.rings, lon, lat, k);
    if (d < bestD) {
      bestD = d;
      best = st.code;
    }
  }
  return best;
}
