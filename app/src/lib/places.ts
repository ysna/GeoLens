/** Map pins for notable US localities (pure). Coordinates: USGS GNIS features, bundled in assets/places.json. */
import raw from '../../assets/places.json';
import { MINERALS } from './minerals';
import type { Mineral } from './types';
import { stateBounds } from './us-states';

type RawPlace = { lat: number; lon: number; feature: string; gnis: number };
const PLACES = raw.places as Record<string, RawPlace>;

/** One pin: every listed locality that sits at the same named feature, with its minerals A–Z. */
export type Pin = { id: string; state: string; lat: number; lon: number; feature: string; places: string[]; minerals: Mineral[] };

export type Region = { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number };

export function buildPins(minerals: Mineral[] = MINERALS): Pin[] {
  const pins = new Map<string, Pin>();
  for (const m of minerals) {
    for (const l of m.us_localities) {
      const p = PLACES[`${l.state}|${l.place}`];
      if (!p) continue; // a region too large for one pin
      const id = `${l.state}-${p.gnis}`;
      const pin = pins.get(id) ?? { id, state: l.state, lat: p.lat, lon: p.lon, feature: p.feature, places: [], minerals: [] };
      if (!pin.places.includes(l.place)) pin.places.push(l.place);
      if (!pin.minerals.includes(m)) pin.minerals.push(m);
      pins.set(id, pin);
    }
  }
  for (const p of pins.values()) p.minerals.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  return [...pins.values()].sort((a, b) => a.state.localeCompare(b.state) || a.feature.localeCompare(b.feature, 'en'));
}

export const PINS: Pin[] = buildPins();

export const US_REGION: Region = { latitude: 38.5, longitude: -96.5, latitudeDelta: 32, longitudeDelta: 62 };

/** Whole-state view. Never centred on the user, so the map provider only learns which state is shown. */
export function regionFor(state: string | null): Region {
  // Alaska crosses the date line and Hawaii's outline runs far northwest, so both get a fixed view.
  if (state === 'AK') return { latitude: 63.5, longitude: -152, latitudeDelta: 20, longitudeDelta: 42 };
  if (state === 'HI') return { latitude: 20.6, longitude: -157.4, latitudeDelta: 5, longitudeDelta: 7 };
  const b = state ? stateBounds(state) : null;
  if (!b) return US_REGION;
  const [w, s, e, n] = b;
  return {
    latitude: (s + n) / 2,
    longitude: (w + e) / 2,
    latitudeDelta: Math.max(0.3, (n - s) * 1.15),
    longitudeDelta: Math.max(0.3, (e - w) * 1.15),
  };
}

/** Opens the Google Maps app, or the browser when it is not installed. */
export function googleMapsUrl(p: Pick<Pin, 'lat' | 'lon'>): string {
  return `https://www.google.com/maps/search/?api=1&query=${p.lat}%2C${p.lon}`;
}
