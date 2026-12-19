/**
 * "Why here?" — a one-line geological reason a mineral is recorded in a state (pure).
 *
 * Curated entries cover a few classic state–mineral pairs (checked against standard references and
 * state geological surveys). Everything else falls back to the general "how it forms" sentence from
 * the mineral's own `formation` text, clearly labelled as general rather than local.
 */
import type { Mineral } from './types';

export type WhyHere = { text: string; /** true = specific to this state; false = general formation note */ local: boolean };

type Entry = { state: string; minerals: string[]; why: string };

export const WHY_HERE: Entry[] = [
  {
    state: 'AZ',
    minerals: ['azurite', 'malachite', 'cuprite'],
    why: "Arizona's big copper deposits (Bisbee, Morenci) sit near the surface. Rain and groundwater carrying oxygen and CO₂ altered the copper sulfides, and these minerals grew in that oxidised zone.",
  },
  {
    state: 'AZ',
    minerals: ['chrysocolla'],
    why: 'Grows where surface water oxidises porphyry copper deposits such as Globe-Miami and Ray, leaving copper silicate in the upper, weathered zone.',
  },
  {
    state: 'AZ',
    minerals: ['olivine'],
    why: 'San Carlos peridot comes from chunks of the mantle (xenoliths) carried up by young basalt eruptions.',
  },
  {
    state: 'HI',
    minerals: ['olivine'],
    why: "Hawaiian basalt is rich in olivine. Waves break the rock down and concentrate the heavy green grains as olivine sand.",
  },
  {
    state: 'AR',
    minerals: ['quartz'],
    why: 'During late Paleozoic mountain building in the Ouachitas, hot silica-rich water filled cracks in the folded sandstone and grew quartz crystals in veins.',
  },
  {
    state: 'AR',
    minerals: ['diamond'],
    why: 'Crater of Diamonds is the eroded top of a lamproite volcano about 106 million years old that carried diamonds up from the mantle.',
  },
  {
    state: 'NY',
    minerals: ['quartz'],
    why: '"Herkimer diamonds" are double-ended quartz crystals that grew in small cavities in Cambrian dolostone.',
  },
  {
    state: 'MI',
    minerals: ['copper', 'silver'],
    why: 'Hot fluids filled gas holes and pore spaces in the lava flows and conglomerates of the ~1.1-billion-year-old Midcontinent Rift (Keweenaw Peninsula), depositing native copper and silver.',
  },
  {
    state: 'MN',
    minerals: ['hematite', 'magnetite'],
    why: "The Mesabi Range iron ore is banded iron formation laid down in a sea about 1.9 billion years ago.",
  },
  {
    state: 'NJ',
    minerals: ['stilbite', 'heulandite', 'natrolite', 'chabazite', 'analcime', 'apophyllite', 'prehnite'],
    why: 'These grew from warm fluids in gas cavities of the Watchung basalt lava flows, erupted about 200 million years ago as the Atlantic began to open.',
  },
  {
    state: 'MO',
    minerals: ['galena', 'sphalerite'],
    why: 'Warm, salty brines from deep basins moved through limestone and dolomite and deposited lead and zinc ores (Mississippi Valley–type deposits).',
  },
  {
    state: 'IL',
    minerals: ['fluorite'],
    why: 'In the Illinois–Kentucky fluorspar district, hot fluids rose along faults and deposited fluorite in veins and in Mississippian limestone.',
  },
  {
    state: 'ME',
    minerals: ['elbaite', 'lepidolite'],
    why: "Grows in granite pegmatites — the last, fluid-rich part of a cooling granite magma, enriched in rare elements like boron and lithium.",
  },
  {
    state: 'CA',
    minerals: ['borax', 'ulexite'],
    why: 'Boron-rich water from volcanic sources collected in desert lake basins; as the water evaporated, borate minerals crystallised.',
  },
  {
    state: 'UT',
    minerals: ['halite'],
    why: 'Great Salt Lake is the salty remnant of Ice Age Lake Bonneville. As its water evaporates, halite crystallises.',
  },
  {
    state: 'KS',
    minerals: ['halite'],
    why: 'The Hutchinson salt formed when a shallow Permian sea evaporated, leaving thick beds of rock salt.',
  },
  {
    state: 'OK',
    minerals: ['barite'],
    why: 'Rose rocks are barite that crystallised from groundwater in the pore spaces of the red Permian Garber Sandstone, trapping sand grains.',
  },
];

const ENV_SENTENCE: Record<string, string> = {
  weathering: 'Forms near the surface where water and air alter other minerals.',
  hydrothermal: 'Grows from hot, mineral-rich water in veins and cavities.',
  pegmatite: 'Grows as large crystals in pegmatites, very coarse granite-like veins.',
  evaporite: 'Crystallises when salty water evaporates.',
  igneous: 'Crystallises from cooling magma or lava.',
  metamorphic: 'Forms when rocks are changed by heat and pressure underground.',
  sedimentary: 'Occurs in sedimentary rocks laid down by water, wind or ice.',
  biogenic: 'Made by living things, such as shells and bones.',
};
/** Most specific environment first. */
const ENV_ORDER = ['evaporite', 'pegmatite', 'weathering', 'hydrothermal', 'metamorphic', 'igneous', 'biogenic', 'sedimentary'];

/** First sentence of a text (stops at ". " followed by a capital letter or at the end). */
export function firstSentence(text: string): string {
  const t = text.trim();
  if (!t) return '';
  const m = t.match(/^.*?[.!?](?=\s+[A-Z(]|$)/s);
  return (m ? m[0] : t).trim();
}

export function curatedWhy(stateCode: string, mineralId: string): string | null {
  const code = stateCode.toUpperCase();
  return WHY_HERE.find((e) => e.state === code && e.minerals.includes(mineralId))?.why ?? null;
}

/** Local reason when curated, else the general formation sentence; null when nothing is known. */
export function whyHere(m: Pick<Mineral, 'id' | 'formation' | 'environments'>, stateCode: string): WhyHere | null {
  const local = curatedWhy(stateCode, m.id);
  if (local) return { text: local, local: true };
  const general = firstSentence(m.formation ?? '');
  if (general) return { text: general, local: false };
  const env = ENV_ORDER.find((e) => (m.environments ?? []).includes(e));
  return env ? { text: ENV_SENTENCE[env], local: false } : null;
}
