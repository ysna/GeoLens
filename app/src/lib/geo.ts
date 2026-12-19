/** Field-notebook location helpers (pure). Coordinates stay on the device; they are never sent. */

export type Coords = { lat: number; lon: number; accuracyM: number | null; at: number };

export function roundCoord(v: number, digits = 5): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

export function validCoords(lat: unknown, lon: unknown): boolean {
  return (
    typeof lat === 'number' && typeof lon === 'number' && Number.isFinite(lat) && Number.isFinite(lon) &&
    Math.abs(lat) <= 90 && Math.abs(lon) <= 180
  );
}

/** Macrostrat geologic map centred on the point. */
export function geologicMapUrl(c: Pick<Coords, 'lat' | 'lon'>, zoom = 10): string {
  return `https://macrostrat.org/map/#x=${roundCoord(c.lon)}&y=${roundCoord(c.lat)}&z=${zoom}`;
}

export function formatCoords(c: Pick<Coords, 'lat' | 'lon'>): string {
  const ns = c.lat >= 0 ? 'N' : 'S';
  const ew = c.lon >= 0 ? 'E' : 'W';
  return `${Math.abs(c.lat).toFixed(5)}° ${ns}, ${Math.abs(c.lon).toFixed(5)}° ${ew}`;
}

export function migrateCoords(raw: unknown): Coords | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!validCoords(r.lat, r.lon)) return null;
  return {
    lat: r.lat as number,
    lon: r.lon as number,
    accuracyM: typeof r.accuracyM === 'number' && Number.isFinite(r.accuracyM) ? r.accuracyM : null,
    at: typeof r.at === 'number' ? r.at : 0,
  };
}
