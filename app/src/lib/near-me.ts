/** "Minerals near you" lists (pure): notable US finds in a state and minerals common in its rocks. */
import { MINERALS } from './minerals';
import type { Mineral } from './types';

export type NotableFind = { mineral: Mineral; places: string[] };

/** Minerals with a notable locality in the state, A–Z, with that state's place names. */
export function notableFinds(state: string, minerals: Mineral[] = MINERALS): NotableFind[] {
  const code = state.toUpperCase();
  const out: NotableFind[] = [];
  for (const m of minerals) {
    const places = [...new Set(m.us_localities.filter((l) => l.state === code).map((l) => l.place))];
    if (places.length) out.push({ mineral: m, places });
  }
  return out.sort((a, b) => a.mineral.name.localeCompare(b.mineral.name, 'en'));
}

export type CommonMineral = { mineral: Mineral; widespread: boolean };

/** Minerals common in ordinary rocks there: state-specific ones first, then the nationwide ones; A–Z within each. */
export function commonInState(state: string, minerals: Mineral[] = MINERALS): CommonMineral[] {
  const code = state.toUpperCase();
  const out: CommonMineral[] = [];
  for (const m of minerals) {
    if (m.us_states_common.includes(code)) out.push({ mineral: m, widespread: false });
    else if (m.us_states_common.includes('*')) out.push({ mineral: m, widespread: true });
  }
  return out.sort((a, b) => Number(a.widespread) - Number(b.widespread) || a.mineral.name.localeCompare(b.mineral.name, 'en'));
}

/** True when the mineral is listed as widespread nationwide (["*"]). */
export function isWidespread(m: Pick<Mineral, 'us_states_common'>): boolean {
  return m.us_states_common.includes('*');
}

/**
 * The three scopes on "Minerals near you", kept separate so the screen never mixes them:
 * - inState: minerals recorded in the state (a notable locality there, or listed as common in its rocks).
 *   Known occurrences, not a promise for any particular spot.
 * - everywhere: widespread nationwide minerals not already in `inState`.
 * (The third scope, bedrock at the user's spot, comes from Macrostrat, not from this data.)
 */
export type StateMineral = { mineral: Mineral; places: string[]; commonInRocks: boolean };
export type NearScopes = { inState: StateMineral[]; everywhere: Mineral[] };

export function nearScopes(state: string, minerals: Mineral[] = MINERALS): NearScopes {
  const code = state.toUpperCase();
  const inState: StateMineral[] = [];
  const everywhere: Mineral[] = [];
  for (const m of minerals) {
    const places = [...new Set(m.us_localities.filter((l) => l.state === code).map((l) => l.place))];
    const commonInRocks = m.us_states_common.includes(code);
    if (places.length || commonInRocks) inState.push({ mineral: m, places, commonInRocks });
    else if (isWidespread(m)) everywhere.push(m);
  }
  const az = (a: Mineral, b: Mineral) => a.name.localeCompare(b.name, 'en');
  inState.sort((a, b) => az(a.mineral, b.mineral));
  everywhere.sort(az);
  return { inState, everywhere };
}
