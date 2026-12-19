import raw from '../../assets/minerals.json';
import type { CompositionPart, Hazard, MagneticLevel, Mineral, UsLocality } from './types';

/**
 * Bundled offline encyclopedia. Refresh from ../data/minerals.json with `npm run sync-data`.
 * toMineral() reads the v2 (English) format and also tolerates a v1 asset (name_en/name_ko,
 * aliases_ko, boolean magnetic, korea_localities) so the app keeps working until data is re-synced.
 */
const s = (v: unknown): string => (typeof v === 'string' ? v : '');
const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function magneticLevel(v: unknown): MagneticLevel {
  if (v === 'strong' || v === 'weak' || v === 'none') return v;
  if (v === true) return 'strong'; // v1 boolean
  return 'none';
}

export function toMineral(input: unknown): Mineral | null {
  if (!input || typeof input !== 'object') return null;
  const m = input as Record<string, unknown>;
  const id = s(m.id).trim().toLowerCase();
  const name = s(m.name) || s(m.name_en) || s(m.name_ko);
  if (!id || !name) return null;
  return {
    id,
    name,
    aliases: list(m.aliases),
    formula: s(m.formula),
    class: s(m.class),
    mohs_min: n(m.mohs_min),
    mohs_max: n(m.mohs_max),
    streak: s(m.streak),
    luster: s(m.luster),
    colors: list(m.colors),
    crystal_system: s(m.crystal_system),
    density_min: n(m.density_min),
    density_max: n(m.density_max),
    cleavage: s(m.cleavage),
    magnetic: magneticLevel(m.magnetic),
    acid_reaction: s(m.acid_reaction),
    fluorescence: s(m.fluorescence),
    toxic: m.toxic === true,
    radioactive: m.radioactive === true,
    hazard: hazardOf(m),
    safety_note: s(m.safety_note),
    localities: list(m.localities),
    us_localities: usLocalities(m.us_localities),
    us_states_common: list(m.us_states_common).map((x) => (x === '*' ? x : x.trim().toUpperCase())).filter((x) => x === '*' || /^[A-Z]{2}$/.test(x)),
    description: s(m.description),
    tests: list(m.tests),
    environments: list(m.environments).map((e) => e.trim().toLowerCase()).filter(Boolean),
    formation: s(m.formation),
    composition: composition(m.composition),
    composition_note: s(m.composition_note),
  };
}

function usLocalities(v: unknown): UsLocality[] {
  if (!Array.isArray(v)) return [];
  const out: UsLocality[] = [];
  for (const x of v) {
    if (!x || typeof x !== 'object') continue;
    const r = x as Record<string, unknown>;
    const state = s(r.state).trim().toUpperCase();
    const place = s(r.place).trim();
    if (/^[A-Z]{2}$/.test(state) && place) out.push({ state, place });
  }
  return out;
}

const HAZARDS: Hazard[] = ['none', 'asbestos', 'radioactive', 'toxic'];

/** `hazard` from the data, else derived from the older flags (radioactive > toxic). */
function hazardOf(m: Record<string, unknown>): Hazard {
  if (HAZARDS.includes(m.hazard as Hazard)) return m.hazard as Hazard;
  return m.radioactive === true ? 'radioactive' : m.toxic === true ? 'toxic' : 'none';
}

/** v3 `composition`: [{element, wt_pct}], tolerant of a missing or malformed field. */
function composition(v: unknown): CompositionPart[] {
  if (!Array.isArray(v)) return [];
  const out: CompositionPart[] = [];
  for (const x of v) {
    if (!x || typeof x !== 'object') continue;
    const r = x as Record<string, unknown>;
    const element = s(r.element).trim();
    const pct = typeof r.wt_pct === 'number' ? r.wt_pct : typeof r.wt_pct === 'string' ? parseFloat(r.wt_pct) : NaN;
    if (element && Number.isFinite(pct) && pct > 0 && pct <= 100) out.push({ element, wt_pct: pct });
  }
  return out.sort((a, b) => b.wt_pct - a.wt_pct);
}

export const ENVIRONMENT_LABEL: Record<string, string> = {
  igneous: 'Igneous',
  metamorphic: 'Metamorphic',
  sedimentary: 'Sedimentary',
  hydrothermal: 'Hydrothermal',
  weathering: 'Weathering',
  evaporite: 'Evaporite',
  pegmatite: 'Pegmatite',
  biogenic: 'Biogenic',
};

export function loadMinerals(data: unknown): Mineral[] {
  return (Array.isArray(data) ? data : []).map(toMineral).filter((m): m is Mineral => m !== null);
}

export const MINERALS: Mineral[] = loadMinerals(raw);

const BY_ID = new Map(MINERALS.map((m) => [m.id, m]));

export function getMineral(id: string | null | undefined): Mineral | undefined {
  return id ? BY_ID.get(id.toLowerCase()) : undefined;
}

function norm(v: string | undefined): string {
  return (v ?? '').toLowerCase().replace(/[\s\-_·']/g, '');
}

/** Search by name, alias, id or formula (case/space-insensitive), best matches first. */
export function searchMinerals(query: string, minerals: Mineral[] = MINERALS): Mineral[] {
  const q = norm(query);
  const sorted = [...minerals].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  if (!q) return sorted;
  const scored: { m: Mineral; s: number }[] = [];
  for (const m of sorted) {
    const names = [m.name, ...m.aliases, m.id].map(norm);
    let score = 0;
    if (names.some((x) => x === q)) score = 3;
    else if (names.some((x) => x.startsWith(q))) score = 2;
    else if (names.some((x) => x.includes(q)) || norm(m.formula).includes(q)) score = 1;
    if (score) scored.push({ m, s: score });
  }
  return scored.sort((a, b) => b.s - a.s).map((x) => x.m);
}

/** Map free text ("Rock crystal", "calcite") to an encyclopedia id only on an exact name/alias/id match. */
export function matchMineralId(text: string, minerals: Mineral[] = MINERALS): string | null {
  const q = norm(text);
  if (!q) return null;
  const hit = minerals.find((m) => [m.name, ...m.aliases, m.id].some((x) => norm(x) === q));
  return hit?.id ?? null;
}

export function formatRange(min: number, max: number): string {
  const hasMin = Number.isFinite(min);
  const hasMax = Number.isFinite(max);
  if (!hasMin && !hasMax) return '';
  if (!hasMax || min === max) return String(min);
  if (!hasMin) return String(max);
  return `${min}–${max}`;
}

export const MAGNETIC_LABEL: Record<MagneticLevel, string> = {
  none: 'None',
  weak: 'Weak',
  strong: 'Strong',
};
