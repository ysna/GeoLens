import { describe, expect, it } from '@jest/globals';

import places from '../assets/places.json';
import { MINERALS } from '../src/lib/minerals';
import { buildPins, googleMapsUrl, PINS, regionFor, US_REGION } from '../src/lib/places';
import { stateAt, US_STATES } from '../src/lib/us-states';

describe('map pins', () => {
  it('every locality has a pin or is a named region', () => {
    const regions = new Set(places.regions);
    for (const m of MINERALS)
      for (const l of m.us_localities) {
        const key = `${l.state}|${l.place}`;
        expect([key, key in places.places || regions.has(key)]).toEqual([key, true]);
      }
  });

  it('pins sit in the state they are listed under', () => {
    // Garnet Ridge straddles the Arizona-Utah line.
    const wrong = PINS.filter((p) => stateAt(p.lat, p.lon) !== p.state).map((p) => `${p.state} ${p.feature} -> ${stateAt(p.lat, p.lon)}`);
    expect(wrong).toEqual(['AZ Garnet Ridge -> UT']);
  });

  it('localities at the same feature share one pin', () => {
    const pala = PINS.filter((p) => p.feature === 'Pala');
    expect(pala).toHaveLength(1);
    expect(pala[0].minerals.map((m) => m.id)).toEqual(['elbaite', 'lepidolite', 'spodumene']);
    expect(new Set(PINS.map((p) => p.id)).size).toBe(PINS.length);
    expect(buildPins([])).toEqual([]);
  });

  it('state views contain their pins and stay sane', () => {
    for (const { code } of US_STATES) {
      const r = regionFor(code);
      expect(r.longitudeDelta).toBeLessThan(60);
      for (const p of PINS.filter((x) => x.state === code)) {
        expect(Math.abs(p.lat - r.latitude)).toBeLessThan(r.latitudeDelta / 2);
        expect(Math.abs(p.lon - r.longitude)).toBeLessThan(r.longitudeDelta / 2);
      }
    }
    expect(regionFor(null)).toEqual(US_REGION);
  });

  it('builds a Google Maps link', () => {
    expect(googleMapsUrl({ lat: 31.4482, lon: -109.9284 })).toBe('https://www.google.com/maps/search/?api=1&query=31.4482%2C-109.9284');
  });
});
