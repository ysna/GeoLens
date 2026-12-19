/**
 * "Local bedrock" lookup via Macrostrat's public API (University of Wisconsin–Madison).
 * Only called when the user taps "Show local geology"; sends coordinates rounded to ~1 km.
 * Never goes through the GeoLens server.
 */
export type Bedrock = { name: string; lithology: string; age: string };

/**
 * Macrostrat's four map-scale buckets (docs: macrostrat.org/docs/maps/geologic-maps). Macrostrat does not
 * publish fixed ratios for them, so the app shows what each bucket is made of rather than a number.
 */
export type MapScale = 'large' | 'medium' | 'small' | 'tiny';
export const SCALE_LABEL: Record<MapScale, string> = {
  large: 'large (detailed local maps, e.g. quadrangles)',
  medium: 'medium (regional and state maps)',
  small: 'small (national / continental compilations)',
  tiny: 'tiny (global compilations)',
};
const SCALE_RANK: Record<string, number> = { large: 0, medium: 1, small: 2, tiny: 3 };

/** Bedrock plus what the timeline and source line need. */
export type BedrockUnit = Bedrock & { scale: MapScale | null; bAge: number | null; tAge: number | null; sourceId: number | null };

const s = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

export function bedrockUrl(lat: number, lon: number): string {
  const r = (v: number) => Math.round(v * 100) / 100;
  return `https://macrostrat.org/api/v2/geologic_units/map?lat=${r(lat)}&lng=${r(lon)}`;
}

/** "Major:{sandstone, shale}, Minor:{coal}" → "Sandstone, shale, coal". */
export function cleanLithology(v: string): string {
  const t = v.replace(/\b(major|minor|incidental)\s*:\s*/gi, '').replace(/[{}]/g, '').replace(/\s*,\s*/g, ', ').replace(/,\s*,/g, ',').trim().replace(/^,|,$/g, '').trim();
  return t ? t[0].toUpperCase() + t.slice(1) : '';
}

function ageText(u: Record<string, unknown>): string {
  const b = s(u.b_int_name), t = s(u.t_int_name);
  const named = s(u.best_int_name) || (b && t && b !== t ? `${b} to ${t}` : b || t) || s(u.age);
  const bAge = num(u.b_int_age), tAge = num(u.t_int_age);
  const fmt = (n: number) => (n >= 10 ? String(Math.round(n)) : String(Math.round(n * 10) / 10));
  const ma = bAge != null && tAge != null ? (Math.round(bAge) === Math.round(tAge) ? `~${fmt(bAge)} Ma` : `${fmt(tAge)}–${fmt(bAge)} Ma`) : bAge != null ? `~${fmt(bAge)} Ma` : '';
  return [named, ma && `(${ma})`].filter(Boolean).join(' ');
}

/**
 * Picks one unit from `{ success: { data: [...] } }` (also tolerates a bare array). Without a `scale`
 * parameter the API returns units from every scale bucket that covers the point, so this prefers the
 * most detailed scale, and within it the first named unit that lists real rock types.
 */
export function parseBedrockUnit(json: unknown): BedrockUnit | null {
  const root = json as { success?: { data?: unknown } } | unknown[] | null;
  const data = Array.isArray(root) ? root : (root as { success?: { data?: unknown } } | null)?.success?.data;
  if (!Array.isArray(data)) return null;
  let best: { unit: BedrockUnit; rank: number; lith: boolean } | null = null;
  for (const x of data) {
    if (!x || typeof x !== 'object') continue;
    const u = x as Record<string, unknown>;
    const name = s(u.name) || s(u.strat_name);
    if (!name || /^water$/i.test(name)) continue;
    const sc = s(u.scale).toLowerCase();
    const scale = sc in SCALE_RANK ? (sc as MapScale) : null;
    const unit: BedrockUnit = {
      name,
      lithology: cleanLithology(s(u.lith)),
      age: ageText(u),
      scale,
      bAge: num(u.b_int_age),
      tAge: num(u.t_int_age),
      sourceId: num(u.source_id),
    };
    const rank = scale ? SCALE_RANK[scale] : 4;
    const lith = !!unit.lithology;
    if (!best || rank < best.rank || (rank === best.rank && lith && !best.lith)) best = { unit, rank, lith };
  }
  return best?.unit ?? null;
}

/** Name, rock types and age text of the chosen unit (see parseBedrockUnit). */
export function parseBedrock(json: unknown): Bedrock | null {
  const u = parseBedrockUnit(json);
  return u ? { name: u.name, lithology: u.lithology, age: u.age } : null;
}

export class BedrockError extends Error {}

export async function fetchBedrock(lat: number, lon: number, fetcher: typeof fetch = fetch, timeoutMs = 8000): Promise<BedrockUnit | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetcher(bedrockUrl(lat, lon), { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new BedrockError(`HTTP ${res.status}`);
    return parseBedrockUnit(await res.json());
  } catch (e) {
    throw e instanceof BedrockError ? e : new BedrockError(ctrl.signal.aborted ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
}
