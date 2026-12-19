import { describe, expect, it } from '@jest/globals';

import { COLLECTING_CAVEAT, COLLECTING_RULES, LAND_STATUS_MAP_URL, LEAVE_NO_TRACE } from '../src/lib/collecting';
import { ageSpan, EARTH_AGE_MA, eraAt, ERAS, timePos } from '../src/lib/geo-time';
import { parseBedrockUnit, SCALE_LABEL } from '../src/lib/macrostrat';
import { loadMinerals, MINERALS } from '../src/lib/minerals';
import { isWidespread, nearScopes } from '../src/lib/near-me';
import { US_STATES } from '../src/lib/us-states';
import { curatedWhy, firstSentence, WHY_HERE, whyHere } from '../src/lib/why-here';

describe('near scopes', () => {
  it('keeps "recorded in the state" and "almost everywhere" separate and non-overlapping', () => {
    for (const { code } of US_STATES) {
      const { inState, everywhere } = nearScopes(code);
      const a = new Set(inState.map((x) => x.mineral.id));
      for (const m of everywhere) {
        expect(a.has(m.id)).toBe(false);
        expect(isWidespread(m)).toBe(true);
      }
      for (const x of inState) expect(x.places.length > 0 || x.commonInRocks).toBe(true);
    }
  });

  it('Arizona: azurite with Bisbee in-state; widespread minerals without an AZ locality go to "everywhere"', () => {
    const { inState, everywhere } = nearScopes('az');
    expect(inState.find((x) => x.mineral.id === 'azurite')?.places).toContain('Bisbee');
    expect(inState.find((x) => x.mineral.id === 'chrysocolla')?.commonInRocks).toBe(true);
    expect(inState.some((x) => x.mineral.id === 'quartz')).toBe(true); // Four Peaks amethyst
    expect(everywhere.map((m) => m.id)).toContain('calcite');
    expect(everywhere.map((m) => m.id)).not.toContain('quartz');
    const names = inState.map((x) => x.mineral.name);
    expect([...names].sort((p, q) => p.localeCompare(q, 'en'))).toEqual(names);
  });

  it('works on custom data', () => {
    const ms = loadMinerals([
      { id: 'a', name: 'A', us_localities: [{ state: 'NJ', place: 'Franklin' }, { state: 'NJ', place: 'Franklin' }], us_states_common: [] },
      { id: 'b', name: 'B', us_localities: [], us_states_common: ['*'] },
      { id: 'c', name: 'C', us_localities: [], us_states_common: ['NJ'] },
      { id: 'd', name: 'D', us_localities: [{ state: 'NY', place: 'X' }], us_states_common: [] },
    ]);
    const s = nearScopes('NJ', ms);
    expect(s.inState.map((x) => [x.mineral.id, x.places, x.commonInRocks])).toEqual([
      ['a', ['Franklin'], false],
      ['c', [], true],
    ]);
    expect(s.everywhere.map((m) => m.id)).toEqual(['b']);
  });
});

describe('geologic time line', () => {
  it('uses ICS era boundaries', () => {
    expect(ERAS.map((e) => [e.name, e.startMa, e.endMa])).toEqual([
      ['Precambrian', 4567, 538.8],
      ['Paleozoic', 538.8, 251.902],
      ['Mesozoic', 251.902, 66],
      ['Cenozoic', 66, 0],
    ]);
    expect(ERAS.reduce((s, e) => s + e.w, 0)).toBeCloseTo(1, 10);
  });

  it('maps ages monotonically from Earth formation (0) to today (1), with eras at their boundaries', () => {
    expect(timePos(EARTH_AGE_MA)).toBe(0);
    expect(timePos(0)).toBe(1);
    expect(timePos(538.8)).toBeCloseTo(0.34);
    expect(timePos(251.902)).toBeCloseTo(0.56);
    expect(timePos(66)).toBeCloseTo(0.78);
    expect(timePos(9999)).toBe(0);
    expect(timePos(-5)).toBe(1);
    expect(timePos(NaN)).toBeNull();
    let prev = -1;
    for (let a = 4567; a >= 0; a -= 7.3) {
      const p = timePos(a)!;
      expect(p).toBeGreaterThanOrEqual(prev);
      prev = p;
    }
    // Late Cretaceous sits in the Mesozoic band; Pleistocene is visibly near "today".
    expect(timePos(80)).toBeGreaterThan(0.56);
    expect(timePos(80)).toBeLessThan(0.78);
    expect(timePos(1)).toBeGreaterThan(0.99);
  });

  it('names the era and builds a visible span', () => {
    expect(eraAt(1400)?.id).toBe('precambrian');
    expect(eraAt(300)?.id).toBe('paleozoic');
    expect(eraAt(100)?.id).toBe('mesozoic');
    expect(eraAt(66)?.id).toBe('cenozoic');
    expect(eraAt(-1)).toBeNull();
    const [l, r] = ageSpan(100, 66)!;
    expect(l).toBeCloseTo(timePos(100)!);
    expect(r).toBeCloseTo(0.78);
    const [a, b] = ageSpan(0.129, 0.0117)!;
    expect(b - a).toBeCloseTo(0.02);
    expect(b).toBeLessThanOrEqual(1);
    expect(ageSpan(1400, null)).not.toBeNull();
    expect(ageSpan(null, null)).toBeNull();
  });
});

describe('Macrostrat unit choice and scale', () => {
  it('prefers the most detailed scale and keeps ages and scale', () => {
    const json = {
      success: {
        data: [
          { name: 'Paleozoic sedimentary rocks', lith: 'sedimentary rocks', scale: 'tiny', b_int_age: 538.8, t_int_age: 251.902 },
          { name: 'Sandstone, undivided', lith: 'sandstone, shale', scale: 'medium', b_int_age: 538.8, t_int_age: 486.85, source_id: 459 },
          { name: 'Wonewoc Formation', lith: '', scale: 'large', b_int_age: 538.8, t_int_age: 486.85, best_int_name: 'Cambrian', source_id: 6 },
        ],
      },
    };
    expect(parseBedrockUnit(json)).toMatchObject({ name: 'Wonewoc Formation', scale: 'large', bAge: 538.8, tAge: 486.85, sourceId: 6 });
    expect(parseBedrockUnit({ success: { data: [{ name: 'X', lith: 'granite', scale: 'weird' }] } })?.scale).toBeNull();
    expect(Object.keys(SCALE_LABEL).sort()).toEqual(['large', 'medium', 'small', 'tiny']);
  });
});

describe('collecting rules data', () => {
  it('is complete, short and links only to official https pages', () => {
    const ids = COLLECTING_RULES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(['nps', 'blm', 'usfs', 'state', 'private', 'tribal', 'fossils', 'claims']));
    for (const r of COLLECTING_RULES) {
      expect(['no', 'limited', 'ask']).toContain(r.verdict);
      expect(r.text.length).toBeLessThanOrEqual(220);
      if (r.url) expect(r.url).toMatch(/^https:\/\/www\.(nps\.gov|blm\.gov|fs\.usda\.gov|usgs\.gov|ecfr\.gov)\//);
    }
    for (const r of COLLECTING_RULES) {
      for (const l of r.links ?? []) {
        expect(l.url).toMatch(/^https:\/\/www\.(nps\.gov|blm\.gov|ecfr\.gov)\//);
        expect(l.url).not.toMatch(/[?#]|utm_/);
      }
      if (r.url) expect(r.url).not.toMatch(/[?#]|utm_/);
      for (const d of r.details ?? []) expect(d.length).toBeLessThanOrEqual(90);
    }
    expect(LAND_STATUS_MAP_URL).toMatch(/^https:\/\/www\.usgs\.gov\//);
    expect(COLLECTING_RULES.find((r) => r.id === 'nps')).toMatchObject({ verdict: 'no', cite: '36 CFR 2.1' });
    expect(COLLECTING_RULES.find((r) => r.id === 'blm')).toMatchObject({ verdict: 'limited', cite: '43 CFR 8365.1-5' });
    const blm = COLLECTING_RULES.find((r) => r.id === 'blm')!;
    expect(blm.text).toMatch(/personal, non-commercial use/);
    expect(blm.text).toMatch(/developed recreation sites, on active mining claims, in wilderness and other protected areas/);
    // Wilderness is not a blanket ban (BLM: collection allowed with hand tools unless locally restricted).
    expect(blm.text).not.toMatch(/not in .*wilderness/i);
    expect(blm.details?.join(' ')).toMatch(/Wilderness: hand tools only/);
    expect(blm.links?.map((l) => l.url)).toContain('https://www.ecfr.gov/current/title-43/section-8365.1-5');
    expect(COLLECTING_RULES.find((r) => r.id === 'nps')?.links?.[0].url).toBe('https://www.nps.gov/subjects/geology/permits.htm');
    expect(COLLECTING_CAVEAT).toMatch(/Rules change and vary locally — check with the land manager before collecting/);
    expect(LEAVE_NO_TRACE).toMatch(/photograph/);
  });
  it('never claims to know the legal status of a specific spot', () => {
    const all = COLLECTING_RULES.map((r) => r.text).join(' ') + COLLECTING_CAVEAT;
    expect(all).not.toMatch(/you (can|may) collect here|this spot is/i);
  });
});

describe('why here', () => {
  const ids = new Set(MINERALS.map((m) => m.id));
  it('curated entries refer to real minerals recorded in that state', () => {
    expect(WHY_HERE.length).toBeGreaterThanOrEqual(10);
    for (const e of WHY_HERE) {
      for (const id of e.minerals) {
        expect(ids.has(id)).toBe(true);
        const { inState } = nearScopes(e.state);
        expect(inState.some((x) => x.mineral.id === id)).toBe(true);
      }
      expect(e.why.length).toBeLessThanOrEqual(240);
    }
  });
  it('Arizona azurite gets the oxidised-copper explanation; others fall back to general formation', () => {
    const az = MINERALS.find((m) => m.id === 'azurite')!;
    const w = whyHere(az, 'az');
    expect(w?.local).toBe(true);
    expect(w?.text).toMatch(/oxidi[sz]ed zone/);
    expect(curatedWhy('NM', 'azurite')).toBeNull();
    const g = whyHere(az, 'NM');
    expect(g?.local).toBe(false);
    expect(g?.text).toMatch(/^Forms in the oxidized zones of copper deposits/);
    expect(g?.text.endsWith('.')).toBe(true);
    expect(whyHere({ id: 'x', formation: '', environments: ['evaporite', 'sedimentary'] }, 'KS')?.text).toMatch(/evaporates/);
    expect(whyHere({ id: 'x', formation: '', environments: [] }, 'KS')).toBeNull();
  });
  it('every in-state mineral gets some reason', () => {
    for (const { code } of US_STATES) for (const x of nearScopes(code).inState) expect(whyHere(x.mineral, code)).not.toBeNull();
  });
  it('firstSentence stops at a sentence end, not at abbreviations in numbers', () => {
    expect(firstSentence('Forms at ~1.1 Ga in rifts. Associated with X.')).toBe('Forms at ~1.1 Ga in rifts.');
    expect(firstSentence('No period')).toBe('No period');
  });
});
