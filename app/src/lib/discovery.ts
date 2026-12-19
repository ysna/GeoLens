/**
 * Discovery mode (pure, unit-tested): "Don't reveal the answer. Discover it yourself."
 *
 *  - Mystery Mineral: a numbered, deterministic daily mineral from the bundled encyclopedia. The student
 *    runs evidence steps (look, luster, streak, scratch tests, extra tests), predicts first if they like,
 *    then commits to a hypothesis. We check every clue they ran against their pick and the true mineral.
 *  - Own specimen: the student's hypothesis vs GeoLens, both checked against the observations they recorded.
 *
 * Hazard minerals (toxic, radioactive, asbestos, or any safety note) never become Mystery Minerals.
 */
import raw from '../../assets/minerals.json';
import { capitalize } from './formula';
import type { KV } from './history-core';
import { getMineral, matchMineralId, MINERALS } from './minerals';
import { acidKind, contradicts, describe, lusterKind, makeRng, streakSet, systemSet, type ClueKind } from './quiz';
import { ACID_OPTIONS, HARDNESS_OPTIONS, MAGNETIC_OPTIONS, STREAK_OPTIONS, WEIGHT_OPTIONS } from './observations';
import type { IdentifyResult, Mineral, Observations, TestAnswer } from './types';

// ---------- hazards ----------

const HAZARD_VALUES = new Set(['asbestos', 'radioactive', 'toxic']);

/** `hazard` from the raw asset, by id (the field is optional and may not be on Mineral yet). */
const RAW_HAZARD = new Map<string, string>(
  (Array.isArray(raw) ? (raw as Record<string, unknown>[]) : [])
    .filter((r) => r && typeof r.id === 'string' && typeof r.hazard === 'string')
    .map((r) => [String(r.id).toLowerCase(), String(r.hazard).toLowerCase()]),
);

/** True for anything with a safety concern: hazard field, toxic/radioactive flags or a safety note. */
export function isHazard(m: Mineral): boolean {
  const h = (m as Mineral & { hazard?: unknown }).hazard;
  if (typeof h === 'string' && HAZARD_VALUES.has(h.toLowerCase())) return true;
  if (HAZARD_VALUES.has(RAW_HAZARD.get(m.id) ?? '')) return true;
  return m.toxic || m.radioactive || m.safety_note.trim().length > 0;
}

// ---------- numbering & seeded selection ----------

const EPOCH = Date.UTC(2026, 0, 1);
const DAY = 86_400_000;

/** Mystery number for a (local) calendar day: 2026-01-01 is #1. */
export function mysteryNumber(date: Date = new Date()): number {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.max(1, Math.floor((day - EPOCH) / DAY) + 1);
}

export const formatMysteryNumber = (n: number) => `#${String(n).padStart(3, '0')}`;

const hMin = (m: Mineral) => (Number.isFinite(m.mohs_min) ? m.mohs_min : m.mohs_max);
const hMax = (m: Mineral) => (Number.isFinite(m.mohs_max) ? m.mohs_max : m.mohs_min);
const dMin = (m: Mineral) => (Number.isFinite(m.density_min) ? m.density_min : m.density_max);
const dMax = (m: Mineral) => (Number.isFinite(m.density_max) ? m.density_max : m.density_min);

/** Can this mineral be a Mystery Mineral? Safe and with enough data for every core step. */
export function mysteryEligible(m: Mineral): boolean {
  return (
    !isHazard(m) &&
    Number.isFinite(hMin(m)) &&
    streakSet(m.streak).size > 0 &&
    m.colors.length > 0 &&
    systemSet(m).size > 0 &&
    !!m.luster
  );
}

function shuffle<T>(seed: number, xs: readonly T[]): T[] {
  const rng = makeRng(seed);
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const ORDER_SEED = 0xd15c0;

/**
 * The mystery for number `n`. A fixed shuffle of the eligible minerals is walked in order, so no
 * mineral repeats until every one has been used.
 */
export function mysteryFor(n: number, minerals: Mineral[] = MINERALS): Mineral {
  const pool = minerals.filter(mysteryEligible).sort((a, b) => a.id.localeCompare(b.id));
  if (!pool.length) throw new Error('No eligible minerals');
  const order = shuffle(ORDER_SEED, pool);
  const i = (((Math.floor(n) - 1) % order.length) + order.length) % order.length;
  return order[i];
}

// ---------- evidence from data ----------

export type StepId = 'look' | 'luster' | 'streak' | 'hardness' | 'acid' | 'magnet' | 'heft' | 'uv';
export const CORE_STEPS: StepId[] = ['look', 'luster', 'streak', 'hardness'];
export const EXTRA_STEPS: StepId[] = ['acid', 'magnet', 'heft', 'uv'];

export const STEP_INFO: Record<StepId, { title: string; prompt: string }> = {
  look: { title: 'Color and crystal shape', prompt: 'Color can fool you. Shape is a better clue.' },
  luster: { title: 'Luster', prompt: 'Does light reflect like metal, or like glass?' },
  streak: { title: 'Streak', prompt: 'Rub it on white unglazed tile. Powder color beats body color.' },
  hardness: { title: 'Hardness', prompt: 'Pick a tool. Does it scratch the mineral?' },
  acid: { title: 'Acid', prompt: 'A drop of dilute acid or vinegar. Any fizz?' },
  magnet: { title: 'Magnet', prompt: 'Hold a magnet close. Any pull?' },
  heft: { title: 'Heft', prompt: 'Heavy or light for its size?' },
  uv: { title: 'UV light', prompt: 'In the dark under UV. Does it glow?' },
};

const HABIT: [string, string][] = [
  ['cubic', 'Cubes or octahedra'],
  ['tetragonal', 'Square prisms'],
  ['hexagonal', 'Six-sided prisms or plates'],
  ['orthorhombic', 'Stubby prisms or tablets'],
  ['monoclinic', 'Slanted prisms or blades'],
  ['triclinic', 'Flat, skewed crystals'],
  ['amorphous', 'No crystal faces; rounded masses'],
];

/** Habit words from the crystal system ("trigonal" → rhombs or six-sided prisms). */
export function habitOf(m: Mineral): string {
  const s = m.crystal_system.toLowerCase();
  if (s.startsWith('trigonal')) return 'Rhombs or six-sided prisms';
  const hit = HABIT.find(([k]) => s.startsWith(k)) ?? HABIT.find(([k]) => s.includes(k));
  return hit ? hit[1] : 'Varied shapes';
}

const LUSTER_GLOSS: [RegExp, string][] = [
  [/submetallic/, 'Submetallic'],
  [/metallic/, 'Metallic'],
  [/adamantine/, 'Adamantine (brilliant)'],
  [/vitreous/, 'Vitreous (glassy)'],
  [/resinous/, 'Resinous'],
  [/pearly/, 'Pearly'],
  [/silky/, 'Silky'],
  [/greasy/, 'Greasy'],
  [/waxy/, 'Waxy'],
  [/earthy|dull/, 'Earthy (dull)'],
];

/** "vitreous to pearly" → "Vitreous (glassy) to pearly". */
export function lusterText(m: Mineral): string {
  const first = m.luster.toLowerCase().split(/,| to /)[0].trim();
  const hit = LUSTER_GLOSS.find(([re]) => re.test(first));
  const head = hit ? hit[1] : capitalize(first);
  const rest = m.luster.toLowerCase().split(/ to /).slice(1).join(' to ').split(',')[0].trim();
  return rest ? `${head} to ${rest}` : head;
}

export type Heft = 'light' | 'average' | 'heavy';
export function heftOf(m: Mineral): Heft | null {
  if (!Number.isFinite(dMin(m))) return null;
  if (dMax(m) < 2.5) return 'light';
  if (dMin(m) >= 4) return 'heavy';
  return 'average';
}

export type Glow = 'glows' | 'none';
const GLOW_COLORS = ['red', 'pink', 'orange', 'yellow', 'green', 'blue', 'white', 'violet', 'purple'];
export function glowOf(m: Mineral): Glow {
  const f = m.fluorescence.toLowerCase().trim();
  if (!f || /^(usually )?none/.test(f)) return 'none';
  return 'glows';
}
/** Generic UV text — never repeats variety names from the data (e.g. "kunzite"), which would leak the answer. */
function uvText(m: Mineral): string {
  if (glowOf(m) === 'none') return 'No glow expected';
  const f = m.fluorescence.toLowerCase();
  const colors = GLOW_COLORS.filter((c) => new RegExp(`\\b${c}\\b`).test(f));
  return colors.length ? `Some specimens glow ${colors.slice(0, 3).join(', ')}` : 'Some specimens glow';
}

const COLOR_WORDS: [RegExp, string][] = [
  [/colou?rless|clear/, 'colorless'],
  [/white|milky/, 'white'],
  [/gr[ae]y|silver|lead|steel/, 'gray'],
  [/black/, 'black'],
  [/red|crimson/, 'red'],
  [/pink|rose/, 'pink'],
  [/orange/, 'orange'],
  [/yellow|golden|gold|brass/, 'yellow'],
  [/brown|bronze|tan/, 'brown'],
  [/green/, 'green'],
  [/blue/, 'blue'],
  [/purple|violet|lilac/, 'purple'],
];

export function colorSet(m: Mineral): Set<string> {
  const out = new Set<string>();
  for (const c of m.colors) for (const [re, w] of COLOR_WORDS) if (re.test(c.toLowerCase())) out.add(w);
  return out;
}

/** Color names without notes in brackets, which can name a variety ("green (amazonite)"). */
export const plainColors = (m: Mineral) =>
  [...new Set(m.colors.map((c) => c.replace(/\s*\(.*?\)\s*/g, ' ').trim()).filter(Boolean))];

/** The evidence a step reveals, as short display lines. Hardness is per tool; see scratchOutcome. */
export function stepEvidence(m: Mineral, step: Exclude<StepId, 'hardness'>): string[] {
  switch (step) {
    case 'look':
      return [`Colors: ${plainColors(m).slice(0, 4).join(', ')}`, `Shape: ${habitOf(m)}`];
    case 'luster':
      return [lusterText(m), lusterKind(m) === 'metallic' ? 'Looks like metal' : lusterKind(m) === 'nonmetallic' ? 'Not metal-like' : 'Between metal and glass'];
    case 'streak':
      return [`${capitalize(m.streak.replace(/^colorless$/i, 'white'))} streak`];
    case 'acid': {
      const a = acidKind(m);
      return [a === 'fizz' ? 'Fizzes in dilute acid' : a === 'none' ? 'No fizz' : 'Only with hot acid or as powder'];
    }
    case 'magnet':
      return [m.magnetic === 'strong' ? 'Strongly attracted' : m.magnetic === 'weak' ? 'Weakly attracted' : 'No pull'];
    case 'heft': {
      const h = heftOf(m);
      const d = dMin(m) === dMax(m) ? `${dMin(m)}` : `${dMin(m)}–${dMax(m)}`;
      return h ? [`${capitalize(h)} for its size`, `Density ${d} g/cm³`] : ['Hard to judge'];
    }
    case 'uv':
      return [uvText(m)];
  }
}

// ---------- predictions ----------

export const PREDICTIONS: Partial<Record<StepId, string[]>> = {
  luster: ['Metallic', 'Non-metallic'],
  streak: ['White', 'Colored', 'Dark'],
  hardness: ['Soft (under 3)', 'Medium (3–5.5)', 'Hard (over 5.5)'],
  acid: ['Fizzes', 'No fizz'],
  magnet: ['Pulls', 'No pull'],
  heft: ['Light', 'Average', 'Heavy'],
  uv: ['Glows', 'No glow'],
};

/** Was the student's prediction for this step right about mineral `m`? */
export function predictionCorrect(m: Mineral, step: StepId, prediction: string): boolean {
  switch (step) {
    case 'luster':
      return prediction === 'Metallic' ? lusterKind(m) !== 'nonmetallic' : lusterKind(m) !== 'metallic';
    case 'streak': {
      const s = streakSet(m.streak);
      if (prediction === 'White') return s.has('white');
      if (prediction === 'Dark') return s.has('black') || s.has('gray');
      return [...s].some((c) => !['white', 'black', 'gray'].includes(c));
    }
    case 'hardness': {
      const [lo, hi] = prediction.startsWith('Soft') ? [0, 3] : prediction.startsWith('Medium') ? [3, 5.5] : [5.5, 10];
      return hMax(m) >= lo && hMin(m) <= hi;
    }
    case 'acid':
      return prediction === 'Fizzes' ? acidKind(m) === 'fizz' : acidKind(m) !== 'fizz';
    case 'magnet':
      return prediction === 'Pulls' ? m.magnetic !== 'none' : m.magnetic === 'none';
    case 'heft':
      return heftOf(m) === prediction.toLowerCase();
    case 'uv':
      return prediction === 'Glows' ? glowOf(m) === 'glows' : glowOf(m) === 'none';
    default:
      return false;
  }
}

// ---------- scratch tests ----------

export type ToolId = 'fingernail' | 'coin' | 'knife' | 'glass' | 'file';
export const TOOLS: { id: ToolId; label: string; hardness: number }[] = [
  { id: 'fingernail', label: 'Fingernail', hardness: 2.5 },
  { id: 'coin', label: 'Copper coin', hardness: 3.5 },
  { id: 'knife', label: 'Steel knife', hardness: 5.5 },
  { id: 'glass', label: 'Glass', hardness: 5.5 },
  { id: 'file', label: 'Steel file', hardness: 6.5 },
];
const toolOf = (id: ToolId) => TOOLS.find((t) => t.id === id)!;

/**
 * scratched: the tool is harder (mineral max < tool). resists: the mineral is harder (min > tool).
 * equal: the tool sits inside a narrow range (2.5–3 vs 2.5). directional: a wide range (kyanite 4.5–7)
 * straddles the tool — hard one way, soft the other.
 */
export type ScratchOutcome = 'scratched' | 'resists' | 'equal' | 'directional';

export function scratchOutcome(m: Mineral, tool: ToolId): ScratchOutcome | null {
  const lo = hMin(m);
  const hi = hMax(m);
  if (!Number.isFinite(lo)) return null;
  const t = toolOf(tool).hardness;
  if (hi < t) return 'scratched';
  if (lo > t) return 'resists';
  return hi - lo >= 1.5 ? 'directional' : 'equal';
}

/** "The steel knife scratches it" / "It scratches glass" … */
export function scratchText(tool: ToolId, o: ScratchOutcome): string {
  const name = toolOf(tool).label.toLowerCase();
  if (tool === 'glass') {
    return o === 'scratched'
      ? "It doesn't scratch glass"
      : o === 'resists'
        ? 'It scratches glass'
        : o === 'equal'
          ? 'It barely marks glass'
          : 'Scratches glass one way, not the other';
  }
  return o === 'scratched'
    ? `The ${name} scratches it`
    : o === 'resists'
      ? `The ${name} doesn't scratch it`
      : o === 'equal'
        ? `Barely — about as hard as a ${name}`
        : 'Scratches one way, not the other';
}

export type HardnessRange = { lo: number; hi: number };

/** Mohs range the student can conclude from their scratch tests (starts at 1–10). */
export function narrowRange(tests: { tool: ToolId; outcome: ScratchOutcome }[]): HardnessRange {
  let lo = 1;
  let hi = 10;
  for (const { tool, outcome } of tests) {
    const t = toolOf(tool).hardness;
    if (outcome === 'scratched') hi = Math.min(hi, t);
    else if (outcome === 'resists') lo = Math.max(lo, t);
    else if (outcome === 'equal') {
      lo = Math.max(lo, t - 0.5);
      hi = Math.min(hi, t + 0.5);
    }
  }
  if (lo > hi) [lo, hi] = [hi, lo];
  return { lo, hi };
}

export const formatRangeShort = (r: HardnessRange) => (r.lo === 1 && r.hi === 10 ? '1–10' : r.lo === r.hi ? `${r.lo}` : `${r.lo}–${r.hi}`);

// ---------- consistency of a hypothesis ----------

export type Fit = 'yes' | 'no' | 'unclear';

/** Every clue kind the student can reveal for a mystery. */
export type ClueId = 'color' | 'habit' | 'luster' | 'streak' | 'hardness' | 'acid' | 'magnet' | 'heft' | 'uv';

export const CLUE_LABEL: Record<ClueId, string> = {
  color: 'Color',
  habit: 'Crystal shape',
  luster: 'Luster',
  streak: 'Streak',
  hardness: 'Hardness',
  acid: 'Acid',
  magnet: 'Magnet',
  heft: 'Heft',
  uv: 'UV',
};

/** Color is a weak clue: many minerals come in many colors. */
export const WEAK_CLUES: ClueId[] = ['color', 'uv'];

/** Clues revealed by a step. */
export function cluesOfStep(step: StepId): ClueId[] {
  return step === 'look' ? ['color', 'habit'] : [step as ClueId];
}

const QUIZ_KIND: Partial<Record<ClueId, ClueKind>> = {
  habit: 'system',
  luster: 'luster',
  streak: 'streak',
  hardness: 'hardness',
  acid: 'acid',
  magnet: 'magnet',
  heft: 'density',
};

/**
 * Does `pick` fit the evidence the mystery `target` showed for this clue? For hardness, `range` is what
 * the student's scratch tests narrowed it to (defaults to the target's own range).
 */
export function clueFit(clue: ClueId, target: Mineral, pick: Mineral, range?: HardnessRange): Fit {
  switch (clue) {
    case 'color': {
      const a = colorSet(target);
      const b = colorSet(pick);
      if (!a.size || !b.size) return 'unclear';
      return [...a].some((c) => b.has(c)) ? 'yes' : 'no';
    }
    case 'habit': {
      if (contradicts(target, pick, 'system')) return 'no';
      const a = systemSet(target);
      const b = systemSet(pick);
      return [...a].some((x) => b.has(x)) ? 'yes' : 'unclear';
    }
    case 'luster':
      return contradicts(target, pick, 'luster') ? 'no' : 'yes';
    case 'streak':
      if (contradicts(target, pick, 'streak')) return 'no';
      return streakSet(pick.streak).size ? 'yes' : 'unclear';
    case 'hardness': {
      if (!Number.isFinite(hMin(pick))) return 'unclear';
      const r = range ?? { lo: hMin(target), hi: hMax(target) };
      if (hMax(pick) < r.lo || hMin(pick) > r.hi) return 'no';
      return 'yes';
    }
    case 'acid': {
      if (contradicts(target, pick, 'acid')) return 'no';
      return acidKind(target) === acidKind(pick) ? 'yes' : 'unclear';
    }
    case 'magnet': {
      if (target.magnetic === pick.magnetic) return 'yes';
      return target.magnetic === 'weak' || pick.magnetic === 'weak' ? 'unclear' : 'no';
    }
    case 'heft': {
      const a = heftOf(target);
      const b = heftOf(pick);
      if (!a || !b) return 'unclear';
      if (a === b) return 'yes';
      return contradicts(target, pick, 'density') || (a !== 'average' && b !== 'average') ? 'no' : 'unclear';
    }
    case 'uv':
      return glowOf(target) === glowOf(pick) ? 'yes' : 'unclear';
  }
}

export type EvidenceRow = { clue: ClueId; observed: string; pickFit: Fit; truthFit: Fit };

/** The evidence table for the reveal: one row per clue the student ran. */
export function evidenceTable(
  target: Mineral,
  pick: Mineral,
  clues: ClueId[],
  hardness: { tool: ToolId; outcome: ScratchOutcome }[] = [],
): EvidenceRow[] {
  const range = hardness.length ? narrowRange(hardness) : undefined;
  return clues.map((clue) => ({
    clue,
    observed: observedText(target, clue, range),
    pickFit: clueFit(clue, target, pick, range),
    truthFit: clueFit(clue, target, target, range),
  }));
}

function observedText(m: Mineral, clue: ClueId, range?: HardnessRange): string {
  switch (clue) {
    case 'color':
      return plainColors(m).slice(0, 3).join(', ');
    case 'habit':
      return habitOf(m);
    case 'hardness':
      return range ? `Mohs ${formatRangeShort(range)}` : 'Not tested';
    default:
      return stepEvidence(m, clue as Exclude<StepId, 'hardness' | 'look'>)[0];
  }
}

export function fitCounts(fits: Fit[]): { fits: number; against: number; unclear: number } {
  return {
    fits: fits.filter((f) => f === 'yes').length,
    against: fits.filter((f) => f === 'no').length,
    unclear: fits.filter((f) => f === 'unclear').length,
  };
}

const joinWords = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/**
 * "Follow the evidence": 1–3 short lines on why the pick was right or wrong, the strongest clue
 * against the look-alikes, and a skipped test that would have settled it.
 */
export function followTheEvidence(
  target: Mineral,
  pick: Mineral,
  rows: EvidenceRow[],
  lookAlikes: Mineral[] = [],
): string[] {
  const out: string[] = [];
  const correct = target.id === pick.id;
  const against = rows.filter((r) => r.pickFit === 'no');
  const strong = against.filter((r) => !WEAK_CLUES.includes(r.clue));
  if (correct) {
    out.push(rows.length ? `${target.name} fits every clue you ran.` : `Right — but with no evidence, it was a lucky guess.`);
  } else if (strong.length) {
    out.push(`${pick.name} doesn't fit the ${joinWords(strong.map((r) => CLUE_LABEL[r.clue].toLowerCase()))} clue${strong.length > 1 ? 's' : ''}.`);
    const k = QUIZ_KIND[strong[0].clue];
    if (k) out.push(`${target.name} ${describe(target, k, pick)}; ${pick.name} ${describe(pick, k, target)}.`);
  } else if (against.length) {
    out.push(`Only ${CLUE_LABEL[against[0].clue].toLowerCase()} argued against ${pick.name}. Color is a weak clue.`);
  } else {
    out.push(`Nothing you ran ruled out ${pick.name}.`);
  }
  // A skipped test that would have separated pick and target.
  if (!correct) {
    const ran = new Set(rows.map((r) => r.clue));
    const skipped = (['streak', 'hardness', 'acid', 'magnet', 'luster', 'heft', 'habit'] as ClueId[]).find(
      (c) => !ran.has(c) && clueFit(c, target, pick) === 'no',
    );
    if (skipped) {
      const k = QUIZ_KIND[skipped]!;
      out.push(`${STEP_LABEL_FOR[skipped]} would have settled it: ${target.name} ${describe(target, k, pick)}.`);
    } else if (!strong.length) {
      out.push('When the evidence fits several minerals, run another test before you commit.');
    }
  }
  // Strongest clue against the look-alikes.
  const others = lookAlikes.filter((m) => m.id !== target.id);
  if (correct && others.length && rows.length) {
    let best: { clue: ClueId; n: number } | null = null;
    for (const r of rows) {
      if (WEAK_CLUES.includes(r.clue)) continue;
      const range = r.clue === 'hardness' ? parseRange(r.observed) : undefined;
      const n = others.filter((o) => clueFit(r.clue, target, o, range) === 'no').length;
      if (n && (!best || n > best.n)) best = { clue: r.clue, n };
    }
    if (best) out.push(`${CLUE_LABEL[best.clue]} ruled out ${best.n} of ${others.length} look-alikes.`);
  }
  return out;
}

const STEP_LABEL_FOR: Record<ClueId, string> = {
  color: 'Color',
  habit: 'Crystal shape',
  luster: 'Luster',
  streak: 'A streak test',
  hardness: 'A scratch test',
  acid: 'An acid test',
  magnet: 'A magnet',
  heft: 'Heft',
  uv: 'UV',
};

function parseRange(text: string): HardnessRange | undefined {
  const m = /([\d.]+)(?:–([\d.]+))?/.exec(text);
  if (!m) return undefined;
  const lo = Number(m[1]);
  return { lo, hi: m[2] ? Number(m[2]) : lo };
}

// ---------- hypothesis candidates ----------

/** How easily `b` could be mistaken for `a` at a glance (looks only: color, luster, class, hardness). */
function lookAlikeScore(a: Mineral, b: Mineral): number {
  let s = 0;
  const ca = colorSet(a);
  s += [...colorSet(b)].filter((c) => ca.has(c)).length * 1.2;
  if (lusterKind(a) === lusterKind(b)) s += 2;
  if (a.class && a.class === b.class) s += 1.5;
  if (Number.isFinite(hMin(a)) && Number.isFinite(hMin(b)) && Math.abs(hMin(a) - hMin(b)) <= 1.5) s += 1;
  const sa = streakSet(a.streak);
  if ([...streakSet(b.streak)].some((x) => sa.has(x))) s += 0.5;
  return s;
}

/** `count` (4–6) plausible hypotheses including the target, in a seeded order. Hazards are left out. */
export function hypothesisOptions(target: Mineral, seed: number, count = 5, minerals: Mineral[] = MINERALS): Mineral[] {
  const rng = makeRng(seed ^ 0x5eed);
  const n = Math.max(4, Math.min(6, count));
  const pool = minerals
    .filter((m) => m.id !== target.id && m.formula !== target.formula && m.name !== target.name && !isHazard(m))
    .map((m) => ({ m, s: lookAlikeScore(target, m) + rng() * 1.5 }))
    .sort((x, y) => y.s - x.s)
    .slice(0, n - 1)
    .map((x) => x.m);
  return shuffle(seed, [target, ...pool]);
}

// ---------- score ----------

/** Evidence steps used: look, luster, streak, hardness (any number of tools = 1), and each extra test. */
export function stepsUsed(ran: StepId[]): number {
  return new Set(ran).size;
}

/** Correct and fewer steps = more points. Wrong = 0. */
export function mysteryScore(correct: boolean, steps: number): number {
  if (!correct) return 0;
  return Math.max(40, 100 - 8 * Math.max(0, steps));
}

// ---------- own specimen: hypothesis vs GeoLens ----------

export type ObsKey = 'streak' | 'hardness' | 'magnetic' | 'weight' | 'acid';
export const OBS_KEYS: ObsKey[] = ['streak', 'hardness', 'magnetic', 'weight', 'acid'];
export const OBS_LABEL: Record<ObsKey, string> = {
  streak: 'Streak',
  hardness: 'Hardness',
  magnetic: 'Magnet',
  weight: 'Weight',
  acid: 'Vinegar',
};

const OBS_STREAK: Record<string, string[]> = {
  'white/colorless': ['white'],
  gray: ['gray'],
  black: ['black'],
  'reddish-brown': ['red', 'brown'],
  'yellowish-brown': ['yellow', 'brown'],
  yellow: ['yellow'],
  green: ['green'],
  blue: ['blue'],
};

/** Mohs interval named by each hardness option (contract strings). */
export function hardnessOptionRange(option: string): HardnessRange | null {
  if (option.includes('fingernail')) return { lo: 1, hi: 2.5 };
  if (option.includes('copper coin')) return { lo: 2.5, hi: 3.5 };
  if (option.includes('steel knife')) return { lo: 3.5, hi: 5.5 };
  if (option.includes('glass')) return { lo: 5.5, hi: 6.5 };
  if (option.includes('steel file')) return { lo: 6.5, hi: 10 };
  return null;
}

/** Does mineral `m` fit one recorded observation? */
export function observationFit(key: ObsKey, value: string, m: Mineral): Fit {
  switch (key) {
    case 'streak': {
      const want = OBS_STREAK[value];
      const have = streakSet(m.streak);
      if (!want || !have.size) return 'unclear';
      return want.some((w) => have.has(w)) ? 'yes' : 'no';
    }
    case 'hardness': {
      const r = hardnessOptionRange(value);
      if (!r || !Number.isFinite(hMin(m))) return 'unclear';
      // Home scratch tests are rough: half a step of slack either side.
      return hMax(m) < r.lo - 0.5 || hMin(m) > r.hi + 0.5 ? 'no' : 'yes';
    }
    case 'magnetic': {
      const seen = value.startsWith('Strongly') ? 'strong' : value.startsWith('Weakly') ? 'weak' : 'none';
      if (seen === m.magnetic) return 'yes';
      return seen === 'weak' || m.magnetic === 'weak' ? 'unclear' : 'no';
    }
    case 'weight': {
      const seen: Heft = value.startsWith('Light') ? 'light' : value.startsWith('Heavy') ? 'heavy' : 'average';
      const h = heftOf(m);
      if (!h) return 'unclear';
      if (seen === h) return 'yes';
      if (seen === 'heavy' && dMax(m) < 3) return 'no';
      if (seen === 'light' && dMin(m) >= 4) return 'no';
      if (seen === 'average' && dMin(m) >= 5) return 'no';
      return 'unclear';
    }
    case 'acid': {
      const a = acidKind(m);
      if (value === 'Fizzes strongly') return a === 'fizz' ? 'yes' : a === 'none' ? 'no' : 'unclear';
      if (value === 'Fizzes only when powdered') return a === 'none' ? 'no' : 'yes';
      return a === 'fizz' ? 'no' : 'yes';
    }
  }
}

const OPTIONS_OF: Record<ObsKey, readonly string[]> = {
  streak: STREAK_OPTIONS,
  hardness: HARDNESS_OPTIONS,
  magnetic: MAGNETIC_OPTIONS,
  weight: WEIGHT_OPTIONS,
  acid: ACID_OPTIONS,
};

function testKey(test: string): ObsKey | null {
  const t = test.toLowerCase();
  if (t.includes('streak')) return 'streak';
  if (t.includes('hard') || t.includes('scratch')) return 'hardness';
  if (t.includes('magnet')) return 'magnetic';
  if (t.includes('weight') || t.includes('heft')) return 'weight';
  if (t.includes('acid') || t.includes('vinegar')) return 'acid';
  return null;
}

/** Map a next-test answer onto an observation option, when it clearly is one. */
function answerOption(key: ObsKey, answer: string): string | null {
  const exact = OPTIONS_OF[key].find((o) => o === answer);
  if (exact) return exact;
  const a = answer.toLowerCase();
  if (key === 'acid') return /no\b|none|nothing/.test(a) ? 'No reaction' : /powder/.test(a) ? 'Fizzes only when powdered' : /fizz|bubbl/.test(a) ? 'Fizzes strongly' : null;
  if (key === 'magnetic') return /^no\b|none|not/.test(a) ? 'No reaction' : /weak/.test(a) ? 'Weakly attracted' : /strong|yes|attract/.test(a) ? 'Strongly attracted' : null;
  if (key === 'streak') return STREAK_OPTIONS.find((o) => o !== 'other' && a.includes(o.split('/')[0])) ?? null;
  return null;
}

/** Observations plus answers from the next-test loop (later answers fill gaps, never overwrite). */
export function withTestAnswers(obs: Observations, tests: TestAnswer[]): Observations {
  const out = { ...obs };
  for (const t of tests) {
    const key = testKey(t.test);
    if (!key || out[key]) continue;
    const v = answerOption(key, t.answer);
    if (v) out[key] = v;
  }
  return out;
}

export type ObsRow = { key: ObsKey; value: string; mine: Fit | null; geolens: Fit | null };

/** One row per recorded observation: does your hypothesis / GeoLens's answer fit it? */
export function observationTable(obs: Observations, mine: Mineral | null | undefined, geolens: Mineral | null | undefined): ObsRow[] {
  return OBS_KEYS.filter((k) => !!obs[k]).map((key) => {
    const value = obs[key] as string;
    return {
      key,
      value,
      mine: mine ? observationFit(key, value, mine) : null,
      geolens: geolens ? observationFit(key, value, geolens) : null,
    };
  });
}

export type Agreement =
  | { kind: 'agree' }
  | { kind: 'listed'; rank: number; probability: number }
  | { kind: 'differ' }
  | { kind: 'none' };

const candidateId = (c: { id: string | null; name: string }) => c.id ?? matchMineralId(c.name);

/** Does GeoLens agree with the student's hypothesis? */
export function agreementOf(hypothesisId: string, result: IdentifyResult | null | undefined): Agreement {
  if (!result || !result.is_mineral || !result.candidates.length) return { kind: 'none' };
  const i = result.candidates.findIndex((c) => candidateId(c) === hypothesisId);
  if (i === 0) return { kind: 'agree' };
  if (i > 0) return { kind: 'listed', rank: i + 1, probability: result.candidates[i].probability };
  return { kind: 'differ' };
}

/** GeoLens's top answer as an encyclopedia entry, if it has one. */
export function geolensMineral(result: IdentifyResult | null | undefined): Mineral | undefined {
  const top = result && result.is_mineral ? result.candidates[0] : undefined;
  return top ? getMineral(candidateId(top)) : undefined;
}

// ---------- local history ----------

export type MysteryPlay = {
  n: number;
  mineralId: string;
  pickId: string;
  reason: string | null;
  correct: boolean;
  steps: number;
  predictions: { right: number; total: number };
  score: number;
  at: number;
};

export type OwnHypothesis = {
  /** Field-notebook record id. */
  recordId: string;
  hypothesisId: string;
  reason: string | null;
  geolensTopId: string | null;
  agree: boolean;
  at: number;
};

export type DiscoveryData = { v: 1; mysteries: MysteryPlay[]; own: OwnHypothesis[] };

const KEY = 'discovery:v1';
const MAX = 200;
export const EMPTY_DISCOVERY: DiscoveryData = { v: 1, mysteries: [], own: [] };

export async function loadDiscovery(kv: KV): Promise<DiscoveryData> {
  try {
    const raw = await kv.getItem(KEY);
    const d = raw ? (JSON.parse(raw) as Partial<DiscoveryData>) : null;
    if (!d || d.v !== 1) return { ...EMPTY_DISCOVERY };
    return { v: 1, mysteries: Array.isArray(d.mysteries) ? d.mysteries : [], own: Array.isArray(d.own) ? d.own : [] };
  } catch {
    return { ...EMPTY_DISCOVERY };
  }
}

/** Newest first. Replaying a number replaces nothing — every play is kept (up to 200). */
export async function saveMysteryPlay(kv: KV, play: MysteryPlay): Promise<DiscoveryData> {
  const d = await loadDiscovery(kv);
  const next: DiscoveryData = { ...d, mysteries: [play, ...d.mysteries].slice(0, MAX) };
  await kv.setItem(KEY, JSON.stringify(next));
  return next;
}

/** Insert or update the hypothesis for a notebook record. */
export async function saveOwnHypothesis(kv: KV, entry: OwnHypothesis): Promise<DiscoveryData> {
  const d = await loadDiscovery(kv);
  const own = [entry, ...d.own.filter((o) => o.recordId !== entry.recordId)].slice(0, MAX);
  const next: DiscoveryData = { ...d, own };
  await kv.setItem(KEY, JSON.stringify(next));
  return next;
}

export function discoveryStats(d: DiscoveryData): { played: number; solved: number; streak: number; best: number } {
  let streak = 0;
  for (const p of d.mysteries) {
    if (!p.correct) break;
    streak++;
  }
  return {
    played: d.mysteries.length,
    solved: d.mysteries.filter((p) => p.correct).length,
    streak,
    best: d.mysteries.reduce((b, p) => Math.max(b, p.score), 0),
  };
}

export function playFor(d: DiscoveryData, n: number): MysteryPlay | undefined {
  return d.mysteries.find((p) => p.n === n);
}
