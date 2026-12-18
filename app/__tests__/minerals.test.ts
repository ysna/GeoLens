import { describe, expect, it } from '@jest/globals';
import { formatRange, getMineral, loadMinerals, matchMineralId, MINERALS, searchMinerals, toMineral } from '../src/lib/minerals';
import { HARDNESS_OPTIONS, STREAK_OPTIONS } from '../src/lib/observations';

const FIXTURE = loadMinerals([
  { id: 'quartz', name: 'Quartz', aliases: ['rock crystal', 'amethyst'], formula: 'SiO2', magnetic: 'none' },
  { id: 'magnetite', name: 'Magnetite', aliases: ['lodestone'], formula: 'Fe3O4', magnetic: 'strong' },
  { id: 'calcite', name: 'Calcite', aliases: [], formula: 'CaCO3' },
]);

describe('encyclopedia', () => {
  it('searches names, aliases and formulas', () => {
    expect(searchMinerals('QUARTZ', FIXTURE)[0].id).toBe('quartz');
    expect(searchMinerals('rock crystal', FIXTURE)[0].id).toBe('quartz');
    expect(searchMinerals('lode', FIXTURE)[0].id).toBe('magnetite');
    expect(searchMinerals('caco3', FIXTURE)[0].id).toBe('calcite');
    expect(searchMinerals('unobtainium', FIXTURE)).toEqual([]);
    expect(searchMinerals('', FIXTURE).map((m) => m.name)).toEqual(['Calcite', 'Magnetite', 'Quartz']);
  });

  it('maps free text to an id only on an exact match', () => {
    expect(matchMineralId('Amethyst', FIXTURE)).toBe('quartz');
    expect(matchMineralId(' calcite ', FIXTURE)).toBe('calcite');
    expect(matchMineralId('calc', FIXTURE)).toBeNull();
    expect(matchMineralId('', FIXTURE)).toBeNull();
  });

  it('reads a v1 (pre-sync) asset without crashing', () => {
    const m = toMineral({ id: 'Pyrite', name_ko: '황철석', name_en: 'Pyrite', aliases_ko: ['바보의 금'], magnetic: true, korea_localities: ['x'] })!;
    expect(m).toMatchObject({ id: 'pyrite', name: 'Pyrite', aliases: [], magnetic: 'strong', localities: [] });
    expect(toMineral({ id: 'x' })).toBeNull();
  });

  it('bundled data loads and ids are case-insensitive', () => {
    expect(MINERALS.length).toBeGreaterThan(0);
    expect(getMineral('Quartz')?.name).toBe('Quartz');
    expect(getMineral(null)).toBeUndefined();
  });

  it('formats ranges', () => {
    expect(formatRange(7, 7)).toBe('7');
    expect(formatRange(5.5, 6.5)).toBe('5.5–6.5');
    expect(formatRange(NaN, NaN)).toBe('');
  });
});

describe('observation strings match the contract', () => {
  it('streak and hardness', () => {
    expect(STREAK_OPTIONS).toEqual([
      'white/colorless', 'gray', 'black', 'reddish-brown', 'yellowish-brown', 'yellow', 'green', 'blue', 'other',
    ]);
    expect(HARDNESS_OPTIONS[1]).toBe('Scratched by copper coin (2.5–3.5)');
  });
});
