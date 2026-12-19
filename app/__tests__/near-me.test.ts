import { describe, expect, it } from '@jest/globals';

import rawMinerals from '../assets/minerals.json';
import rawStates from '../assets/us-states.json';
import { bedrockUrl, cleanLithology, fetchBedrock, parseBedrock } from '../src/lib/macrostrat';
import { MINERALS, loadMinerals, toMineral } from '../src/lib/minerals';
import { commonInState, notableFinds } from '../src/lib/near-me';
import { isStateCode, stateAt, stateName, US_STATES } from '../src/lib/us-states';

describe('offline state lookup', () => {
  it.each([
    ['Denver', 39.74, -104.99, 'CO'],
    ['Little Rock', 34.75, -92.29, 'AR'],
    ['New York City', 40.71, -74.0, 'NY'],
    ['Honolulu', 21.31, -157.86, 'HI'],
    ['Anchorage', 61.22, -149.9, 'AK'],
    ['Washington DC', 38.9, -77.03, 'DC'],
    ['Tucson', 32.22, -110.97, 'AZ'],
    ['Miami', 25.76, -80.19, 'FL'],
    ['Seattle', 47.61, -122.33, 'WA'],
    ['Kansas City MO', 39.1, -94.58, 'MO'],
    ['Kansas City KS', 39.11, -94.63, 'KS'],
    ['Chicago', 41.88, -87.63, 'IL'],
    ['Providence', 41.82, -71.41, 'RI'],
  ])('%s → %s', (_name, lat, lon, code) => {
    expect(stateAt(lat, lon)).toBe(code);
  });

  it.each([
    ['mid-Atlantic Ocean', 35, -50],
    ['Gulf of Mexico', 25.5, -90],
    ['Pacific off California', 33, -125],
    ['Toronto', 43.65, -79.38],
    ['Mexico City', 19.43, -99.13],
    ['Seoul', 37.57, 126.98],
    ['San Juan, Puerto Rico', 18.47, -66.11],
  ])('%s → null', (_name, lat, lon) => {
    expect(stateAt(lat, lon)).toBeNull();
  });

  it('rejects bad input', () => {
    expect(stateAt(NaN, 0)).toBeNull();
    expect(stateAt(95, 0)).toBeNull();
  });

  it('has 50 states + DC with names, and a small bundled asset', () => {
    expect(US_STATES).toHaveLength(51);
    expect(stateName('ar')).toBe('Arkansas');
    expect(isStateCode('DC')).toBe(true);
    expect(isStateCode('PR')).toBe(false);
    const kb = JSON.stringify(rawStates).length / 1024;
    expect(kb).toBeLessThan(150);
  });
});

describe('near-me lists', () => {
  it('Arkansas: notable finds include quartz (Hot Springs) and diamond', () => {
    const ar = notableFinds('AR');
    const quartz = ar.find((x) => x.mineral.id === 'quartz');
    expect(quartz?.places[0]).toMatch(/Hot Springs/);
    expect(ar.map((x) => x.mineral.id)).toEqual(expect.arrayContaining(['diamond', 'nepheline', 'gibbsite']));
    const names = ar.map((x) => x.mineral.name);
    expect([...names].sort((a, b) => a.localeCompare(b, 'en'))).toEqual(names);
  });

  it('Arizona: azurite and malachite at Bisbee', () => {
    const az = notableFinds('az');
    expect(az.find((x) => x.mineral.id === 'azurite')?.places).toContain('Bisbee');
    expect(az.find((x) => x.mineral.id === 'malachite')?.places).toContain('Bisbee');
  });

  it('common list puts state-specific minerals first, then widespread ones', () => {
    const list = commonInState('AZ');
    const firstWide = list.findIndex((x) => x.widespread);
    expect(firstWide).toBeGreaterThan(0);
    expect(list.slice(firstWide).every((x) => x.widespread)).toBe(true);
    expect(list.map((x) => x.mineral.id)).toEqual(expect.arrayContaining(['quartz', 'calcite', 'olivine']));
  });

  it('works on custom data and ignores other states', () => {
    const ms = loadMinerals([
      { id: 'a', name: 'A', us_localities: [{ state: 'NJ', place: 'Franklin' }, { state: 'NJ', place: 'Franklin' }], us_states_common: [] },
      { id: 'b', name: 'B', us_localities: [{ state: 'NY', place: 'Herkimer' }], us_states_common: ['*'] },
      { id: 'c', name: 'C', us_localities: 'bad', us_states_common: ['nj', 'XYZ'] },
    ]);
    expect(notableFinds('NJ', ms)).toEqual([{ mineral: ms[0], places: ['Franklin'] }]);
    expect(commonInState('NJ', ms).map((x) => [x.mineral.id, x.widespread])).toEqual([
      ['c', false],
      ['b', true],
    ]);
    expect(toMineral({ id: 'x', name: 'X' })?.us_localities).toEqual([]);
  });
});

describe('US locality data', () => {
  const codes = new Set(US_STATES.map((s) => s.code));
  it('every mineral has valid us_localities / us_states_common', () => {
    const raw = rawMinerals as unknown as Record<string, unknown>[];
    for (const m of raw) {
      expect(Array.isArray(m.us_localities)).toBe(true);
      expect(Array.isArray(m.us_states_common)).toBe(true);
    }
    for (const m of MINERALS) {
      expect(m.us_localities.length).toBeLessThanOrEqual(6);
      for (const l of m.us_localities) {
        expect(codes.has(l.state)).toBe(true);
        expect(l.place.length).toBeGreaterThan(0);
      }
      const c = m.us_states_common;
      expect(c.includes('*') ? c.length === 1 : c.every((x) => codes.has(x))).toBe(true);
    }
  });
  it('the widespread rock-formers are marked nationwide', () => {
    for (const id of ['quartz', 'calcite', 'plagioclase', 'muscovite', 'biotite']) {
      expect(MINERALS.find((m) => m.id === id)?.us_states_common).toEqual(['*']);
    }
  });
});

describe('Macrostrat bedrock', () => {
  const sample = {
    success: {
      v: 2,
      data: [
        { map_id: 1, name: '', strat_name: '' },
        {
          map_id: 2, name: 'Atoka Formation', lith: 'Major:{sandstone, shale}, Minor:{siltstone}',
          b_int_name: 'Morrowan', t_int_name: 'Atokan', best_int_name: 'Pennsylvanian', b_int_age: 323.2, t_int_age: 307,
        },
      ],
    },
  };
  it('parses the first named unit', () => {
    expect(parseBedrock(sample)).toEqual({ name: 'Atoka Formation', lithology: 'Sandstone, shale, siltstone', age: 'Pennsylvanian (307–323 Ma)' });
    expect(parseBedrock({ success: { data: [] } })).toBeNull();
    expect(parseBedrock({ error: 'x' })).toBeNull();
    expect(parseBedrock(null)).toBeNull();
  });
  it('falls back to interval names', () => {
    expect(parseBedrock([{ name: 'Granite', lith: 'granite', b_int_name: 'Mesoproterozoic', t_int_name: 'Mesoproterozoic', b_int_age: 1400, t_int_age: 1400 }])).toEqual({
      name: 'Granite', lithology: 'Granite', age: 'Mesoproterozoic (~1400 Ma)',
    });
    expect(cleanLithology('')).toBe('');
  });
  it('rounds coordinates to ~1 km in the request', () => {
    expect(bedrockUrl(34.74649, -92.28956)).toBe('https://macrostrat.org/api/v2/geologic_units/map?lat=34.75&lng=-92.29');
  });
  it('fetches and handles failures', async () => {
    const ok = (async () => ({ ok: true, status: 200, json: async () => sample })) as unknown as typeof fetch;
    await expect(fetchBedrock(34.75, -92.29, ok)).resolves.toMatchObject({ name: 'Atoka Formation' });
    const bad = (async () => ({ ok: false, status: 500, json: async () => ({}) })) as unknown as typeof fetch;
    await expect(fetchBedrock(34.75, -92.29, bad)).rejects.toThrow('HTTP 500');
    const hang = ((_u: string, init: { signal: AbortSignal }) =>
      new Promise((_r, rej) => init.signal.addEventListener('abort', () => rej(new Error('aborted'))))) as unknown as typeof fetch;
    await expect(fetchBedrock(34.75, -92.29, hang, 20)).rejects.toThrow('timeout');
  });
});

describe('parseBedrock with live-shaped Macrostrat data', () => {
  it('skips Water and units without lithology', () => {
    const { parseBedrock } = require('../src/lib/macrostrat');
    const json = { success: { data: [
      { name: 'Water', lith: '' },
      { name: 'Coarse unit', lith: '' },
      { name: 'Jackfork Sandstone', lith: 'Major:{sandstone}', best_int_name: 'Bashkirian' },
    ] } };
    expect(parseBedrock(json)?.name).toBe('Jackfork Sandstone');
    expect(parseBedrock({ success: { data: [{ name: 'Water' }, { name: 'Coarse unit' }] } })?.name).toBe('Coarse unit');
  });
});
