/**
 * Offline mineral quiz (pure, unit-tested). Two question types, built from the bundled encyclopedia:
 *
 *  - identify: 3–4 scientific clues → "Which mineral is it?" with the target and 3 plausible distractors.
 *    Every distractor clearly contradicts at least one shown clue, so exactly one option fits.
 *  - tell-apart: "Which test best tells A from B?" — exactly one of streak / hardness / acid / magnet
 *    differs clearly between A and B, and that test is the answer.
 *
 * Hazardous minerals (hazard != "none": asbestos, radioactive, toxic) never appear in tell-apart
 * questions, and as identify targets they get only clues you can see without touching tools
 * (luster, crystal system, cleavage, color) — the quiz never suggests scratching, streaking or acid on them.
 *
 * "Clearly" is conservative: hardness must differ by ≥ 1 Mohs step, streaks share no color word,
 * acid is cold fizz vs none, cleavage is none vs good/perfect or a different number of directions.
 */
import { capitalize, formatMohs } from './formula';
import type { KV } from './history-core';
import { MINERALS } from './minerals';
import type { Mineral } from './types';

// ---------- seeded random ----------

export type Rng = () => number;

/** mulberry32: small, fast, deterministic. */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0 || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(rng: Rng, xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)];

function shuffle<T>(rng: Rng, xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- properties ----------

export type ClueKind =
  | 'hardness'
  | 'streak'
  | 'acid'
  | 'magnet'
  | 'system'
  | 'cleavage'
  | 'luster'
  | 'density'
  | 'color';

/** Clues that need no physical test: the only ones used for hazardous minerals. */
export const SAFE_CLUES: ClueKind[] = ['luster', 'system', 'cleavage', 'color'];

export const isHazardous = (m: Mineral) => m.hazard !== 'none';

const COLOR_WORDS = ['white', 'colorless', 'black', 'gray', 'red', 'brown', 'yellow', 'green', 'blue', 'orange', 'pink', 'purple', 'violet', 'gold', 'brass', 'silver'];

/** Base color words of a mineral's colors ("pale green" → green; violet → purple; brass → gold). */
export function colorSet(m: Mineral): Set<string> {
  const out = new Set<string>();
  for (const c of m.colors) {
    const s = c.toLowerCase().replace(/grey/g, 'gray');
    for (const w of COLOR_WORDS) if (s.includes(w)) out.add(w === 'violet' ? 'purple' : w === 'brass' ? 'gold' : w);
  }
  return out;
}

const hasHardness = (m: Mineral) => Number.isFinite(m.mohs_min) || Number.isFinite(m.mohs_max);
const hMin = (m: Mineral) => (Number.isFinite(m.mohs_min) ? m.mohs_min : m.mohs_max);
const hMax = (m: Mineral) => (Number.isFinite(m.mohs_max) ? m.mohs_max : m.mohs_min);
const dMin = (m: Mineral) => (Number.isFinite(m.density_min) ? m.density_min : m.density_max);
const dMax = (m: Mineral) => (Number.isFinite(m.density_max) ? m.density_max : m.density_min);

const STREAK_WORDS = ['white', 'colorless', 'black', 'gray', 'red', 'brown', 'yellow', 'green', 'blue', 'orange', 'pink', 'purple'];

/** Color words in a streak ("grayish-black" → gray, black; "colorless" counts as white). */
export function streakSet(streak: string): Set<string> {
  const s = streak.toLowerCase().replace(/grey/g, 'gray').replace(/reddish/g, 'red').replace(/brownish/g, 'brown');
  const out = new Set<string>();
  for (const w of STREAK_WORDS) if (s.includes(w)) out.add(w === 'colorless' ? 'white' : w);
  if (/lead|silver|steel/.test(s)) out.add('gray');
  return out;
}

export type AcidKind = 'fizz' | 'none' | 'other';
export function acidKind(m: Mineral): AcidKind {
  const a = m.acid_reaction.toLowerCase().trim();
  if (!a || a === 'none' || a.startsWith('none')) return 'none';
  if (/fizz/.test(a) && !/without fizz|no fizz|not fizz|hot|warm|powder|weak/.test(a)) return 'fizz';
  return 'other';
}

/** Crystal systems a value may mean ("monoclinic (some triclinic)" → both). Trigonal ≈ hexagonal. */
export function systemSet(m: Mineral): Set<string> {
  const s = m.crystal_system.toLowerCase();
  const out = new Set<string>();
  for (const w of ['cubic', 'tetragonal', 'orthorhombic', 'monoclinic', 'triclinic', 'trigonal', 'hexagonal', 'amorphous'])
    if (s.includes(w)) out.add(w === 'trigonal' ? 'hexagonal' : w);
  if (/lower-symmetry|pseudo/.test(s)) out.add('*');
  return out;
}

type Cleavage = { kind: 'none' | 'good' | 'other'; dirs: number | null };
const DIR_WORDS: [RegExp, number][] = [
  [/\bone\b|\b1\b/, 1],
  [/\btwo\b|\b2\b/, 2],
  [/\bthree\b|\b3\b|rhombohedral|cubic/, 3],
  [/\bfour\b|\b4\b|octahedral/, 4],
  [/\bsix\b|\b6\b|dodecahedral/, 6],
];
export function cleavageOf(m: Mineral): Cleavage {
  const c = m.cleavage.toLowerCase().trim();
  if (!c) return { kind: 'other', dirs: null };
  if (/^none|^absent|^no /.test(c)) return { kind: 'none', dirs: null };
  if (/^(perfect|good|excellent|distinct)/.test(c)) {
    const head = c.split(/[,;]/)[0];
    const hit = DIR_WORDS.find(([re]) => re.test(head));
    return { kind: 'good', dirs: hit ? hit[1] : null };
  }
  return { kind: 'other', dirs: null };
}

export type LusterKind = 'metallic' | 'nonmetallic' | 'mixed';
export function lusterKind(m: Mineral): LusterKind {
  const l = m.luster.toLowerCase();
  if (!l) return 'mixed';
  if (/submetallic|sub-metallic/.test(l)) return 'mixed';
  const metal = /metallic/.test(l);
  const other = /vitreous|glassy|resinous|pearly|silky|greasy|waxy|adamantine|earthy|dull/.test(l);
  if (metal && !other) return 'metallic';
  if (!metal) return 'nonmetallic';
  return 'mixed';
}

/** Can this property be stated as a clue for this mineral? */
function usable(m: Mineral, k: ClueKind): boolean {
  switch (k) {
    case 'hardness':
      return hasHardness(m);
    case 'streak':
      return streakSet(m.streak).size > 0;
    case 'acid':
      return acidKind(m) !== 'other';
    case 'magnet':
      return true;
    case 'system': {
      const s = systemSet(m);
      return s.size === 1 && !s.has('*');
    }
    case 'cleavage': {
      const c = cleavageOf(m);
      return c.kind === 'none' || (c.kind === 'good' && c.dirs !== null);
    }
    case 'luster':
      return lusterKind(m) !== 'mixed';
    case 'density':
      return Number.isFinite(dMin(m)) && dMin(m) >= 4;
    case 'color':
      return colorSet(m).size > 0 && colorSet(m).size <= 3;
  }
}

/** True when A and B clearly differ in this property, so the clue rules one of them out. */
export function contradicts(a: Mineral, b: Mineral, k: ClueKind): boolean {
  switch (k) {
    case 'hardness':
      if (!hasHardness(a) || !hasHardness(b)) return false;
      return hMin(b) - hMax(a) >= 1 || hMin(a) - hMax(b) >= 1;
    case 'streak': {
      const sa = streakSet(a.streak);
      const sb = streakSet(b.streak);
      if (!sa.size || !sb.size) return false;
      for (const x of sa) if (sb.has(x)) return false;
      return true;
    }
    case 'acid': {
      const x = acidKind(a);
      const y = acidKind(b);
      return (x === 'fizz' && y === 'none') || (x === 'none' && y === 'fizz');
    }
    case 'magnet':
      return a.magnetic !== b.magnetic;
    case 'system': {
      const sa = systemSet(a);
      const sb = systemSet(b);
      if (!sa.size || !sb.size || sa.has('*') || sb.has('*')) return false;
      for (const x of sa) if (sb.has(x)) return false;
      return true;
    }
    case 'cleavage': {
      const x = cleavageOf(a);
      const y = cleavageOf(b);
      if (x.kind === 'other' || y.kind === 'other') return false;
      if (x.kind !== y.kind) return true;
      return x.kind === 'good' && x.dirs !== null && y.dirs !== null && x.dirs !== y.dirs;
    }
    case 'luster': {
      const x = lusterKind(a);
      const y = lusterKind(b);
      return x !== 'mixed' && y !== 'mixed' && x !== y;
    }
    case 'density':
      if (!Number.isFinite(dMin(a)) || !Number.isFinite(dMin(b))) return false;
      return dMin(b) - dMax(a) >= 1 || dMin(a) - dMax(b) >= 1;
    case 'color': {
      const ca = colorSet(a);
      const cb = colorSet(b);
      if (!ca.size || !cb.size) return false;
      for (const x of ca) if (cb.has(x)) return false;
      return true;
    }
  }
}

const mohsShort = (m: Mineral) => formatMohs(hMin(m), hMax(m)).replace(' / 10', '');
const densityShort = (m: Mineral) =>
  dMin(m) === dMax(m) || !Number.isFinite(dMax(m)) ? `${dMin(m)}` : `${dMin(m)}–${dMax(m)}`;
const streakWord = (m: Mineral) => m.streak.toLowerCase().replace(/^colorless$/, 'white');
const cleavageWords = (c: Cleavage) =>
  c.dirs === 1 ? 'one direction' : `${['', '', 'two', 'three', 'four', '', 'six'][c.dirs ?? 0] || c.dirs} directions`;

/** Short clue text, as shown on the question card ("Mohs 3", "White streak", "Fizzes in acid"). */
export function clueText(m: Mineral, k: ClueKind): string {
  switch (k) {
    case 'hardness':
      return `Mohs ${mohsShort(m)}`;
    case 'streak':
      return `${capitalize(streakWord(m))} streak`;
    case 'acid':
      return acidKind(m) === 'fizz' ? 'Fizzes in dilute acid' : 'No fizz in acid';
    case 'magnet':
      return m.magnetic === 'strong' ? 'Strongly magnetic' : m.magnetic === 'weak' ? 'Weakly magnetic' : 'Not magnetic';
    case 'system':
      return capitalize(m.crystal_system.split(/\s|\(/)[0]);
    case 'cleavage': {
      const c = cleavageOf(m);
      if (c.kind === 'none') return 'No cleavage';
      const style = /rhombohedral/.test(m.cleavage) ? 'rhombohedral' : /cubic/.test(m.cleavage) ? 'cubic' : /octahedral/.test(m.cleavage) ? 'octahedral' : '';
      const strength = m.cleavage.toLowerCase().startsWith('perfect') ? 'Perfect' : 'Good';
      return style ? `${strength} ${style} cleavage` : `${strength} cleavage in ${cleavageWords(c)}`;
    }
    case 'luster':
      return lusterKind(m) === 'metallic' ? 'Metallic luster' : 'Non-metallic luster';
    case 'density':
      return `Heavy: density ${densityShort(m)}`;
    case 'color':
      return `Usually ${colorList(m)}`;
  }
}

const colorList = (m: Mineral) => {
  const c = [...colorSet(m)];
  return c.length <= 1 ? c.join('') : `${c.slice(0, -1).join(', ')} or ${c[c.length - 1]}`;
};

/** "Calcite fizzes in acid" — a property stated as a predicate for explanations. */
export function describe(m: Mineral, k: ClueKind, other?: Mineral): string {
  switch (k) {
    case 'hardness': {
      const note = (x: Mineral) => (hMin(x) >= 6 ? ' (scratches glass)' : hMax(x) <= 2.5 ? ' (a fingernail scratches it)' : '');
      const extra = other && note(other) === note(m) ? '' : note(m);
      return `is Mohs ${mohsShort(m)}${extra}`;
    }
    case 'streak':
      return `has a ${streakWord(m)} streak`;
    case 'acid': {
      const a = acidKind(m);
      return a === 'fizz' ? 'fizzes in acid' : a === 'none' ? "doesn't fizz in acid" : 'reacts only with hot or strong acid';
    }
    case 'magnet':
      return m.magnetic === 'strong' ? 'is strongly magnetic' : m.magnetic === 'weak' ? 'is weakly magnetic' : "isn't magnetic";
    case 'system':
      return `is ${m.crystal_system.split(/\s\(/)[0]}`;
    case 'cleavage': {
      const c = cleavageOf(m);
      if (c.kind === 'none') return 'has no cleavage';
      if (c.kind === 'good' && c.dirs) return `cleaves in ${cleavageWords(c)}`;
      return `has ${m.cleavage.split(/[,(]/)[0].trim()} cleavage`;
    }
    case 'luster':
      return lusterKind(m) === 'metallic' ? 'looks metallic' : lusterKind(m) === 'nonmetallic' ? "isn't metallic" : `has a ${m.luster} luster`;
    case 'density':
      return `has density ${densityShort(m)}`;
    case 'color':
      return `is usually ${colorList(m)}`;
  }
}

// ---------- questions ----------

export type IdentifyQuestion = {
  type: 'identify';
  prompt: string;
  targetId: string;
  clues: { kind: ClueKind; text: string }[];
  /** 4 mineral ids in display order. */
  options: { id: string; label: string }[];
  answerIndex: number;
  /** Per option: one line shown after answering. */
  explain: string[];
};

export type TestOption = 'streak' | 'hardness' | 'acid' | 'magnet';
export const TEST_LABEL: Record<TestOption, string> = {
  streak: 'Streak plate',
  hardness: 'Scratch test (hardness)',
  acid: 'Drop of acid / vinegar',
  magnet: 'Magnet',
};

export type TellApartQuestion = {
  type: 'tell-apart';
  prompt: string;
  aId: string;
  bId: string;
  options: { id: TestOption; label: string }[];
  answerIndex: number;
  explain: string[];
};

const SHORT_TEST: Record<TestOption, string> = { streak: 'Streak', hardness: 'Hardness', acid: 'Acid', magnet: 'A magnet' };

export type Question = IdentifyQuestion | TellApartQuestion;

/** Clue preference: the diagnostic ones first, "not magnetic"/"no fizz" only as fillers. */
function clueWeight(m: Mineral, k: ClueKind): number {
  if (k === 'magnet') return m.magnetic === 'none' ? 0.2 : 3;
  if (k === 'acid') return acidKind(m) === 'fizz' ? 3 : 0.3;
  if (k === 'density') return 1.5;
  if (k === 'luster') return lusterKind(m) === 'metallic' ? 1.5 : 0.4;
  if (k === 'cleavage') return 1.4;
  if (k === 'color') return 0.8;
  if (k === 'streak') return streakSet(m.streak).has('white') ? 0.8 : 2;
  return 1.2;
}

const ALL_KINDS: ClueKind[] = ['hardness', 'streak', 'acid', 'magnet', 'system', 'cleavage', 'luster', 'density'];

/** Weighted sample without replacement. */
function weightedTake<T>(rng: Rng, items: T[], weight: (t: T) => number, n: number): T[] {
  const pool = [...items];
  const out: T[] = [];
  while (out.length < n && pool.length) {
    const total = pool.reduce((s, t) => s + weight(t), 0);
    let r = rng() * total;
    let i = 0;
    for (; i < pool.length - 1; i++) {
      r -= weight(pool[i]);
      if (r <= 0) break;
    }
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

/** How easily B could be mistaken for A at a glance (shared class, hardness, luster, streak…). */
function plausibility(a: Mineral, b: Mineral): number {
  let s = 0;
  if (a.class && a.class === b.class) s += 2;
  if (hasHardness(a) && hasHardness(b) && Math.abs(hMin(a) - hMin(b)) <= 1.5) s += 2;
  if (lusterKind(a) === lusterKind(b)) s += 1.5;
  const sa = streakSet(a.streak);
  if ([...streakSet(b.streak)].some((x) => sa.has(x))) s += 1;
  if (a.colors.some((c) => b.colors.includes(c))) s += 1;
  return s;
}

/** Is `m` ruled out by at least one of these clues about `target`? */
export function ruledOut(target: Mineral, m: Mineral, kinds: ClueKind[]): boolean {
  return kinds.some((k) => contradicts(target, m, k));
}

export function identifyQuestion(
  rng: Rng,
  target: Mineral,
  minerals: Mineral[] = MINERALS,
): IdentifyQuestion | null {
  // Hazardous targets: only clues that need no scratch, streak or acid test.
  const kinds = (isHazardous(target) ? SAFE_CLUES : ALL_KINDS).filter((k) => usable(target, k));
  if (kinds.length < 3) return null;
  for (let attempt = 0; attempt < 6; attempt++) {
    const n = Math.min(kinds.length, rng() < 0.5 ? 3 : 4);
    // Always show the most telling clue, then sample the rest by weight.
    const lead = [...kinds].sort((x, y) => clueWeight(target, y) - clueWeight(target, x))[0];
    const chosen = [lead, ...weightedTake(rng, kinds.filter((k) => k !== lead), (k) => clueWeight(target, k), n - 1)];
    const pool = minerals.filter(
      (m) => m.id !== target.id && m.formula !== target.formula && m.name !== target.name && ruledOut(target, m, chosen),
    );
    if (pool.length < 3) continue;
    const ranked = pool
      .map((m) => ({ m, s: plausibility(target, m) + rng() * 1.5 }))
      .sort((x, y) => y.s - x.s)
      .slice(0, 8);
    const distractors = shuffle(rng, ranked).slice(0, 3).map((x) => x.m);
    const opts = shuffle(rng, [target, ...distractors]);
    const explain = opts.map((o) => {
      if (o.id === target.id) {
        const foil = distractors[0];
        const k = chosen.find((c) => contradicts(target, foil, c)) ?? chosen[0];
        return `${target.name} ${describe(target, k, foil)}; ${foil.name} ${describe(foil, k, target)}.`;
      }
      const k = chosen.find((c) => contradicts(target, o, c))!;
      return `${target.name} ${describe(target, k, o)}; ${o.name} ${describe(o, k, target)}.`;
    });
    return {
      type: 'identify',
      prompt: 'Which mineral is it?',
      targetId: target.id,
      clues: chosen.map((k) => ({ kind: k, text: clueText(target, k) })),
      options: opts.map((o) => ({ id: o.id, label: o.name })),
      answerIndex: opts.indexOf(target),
      explain,
    };
  }
  return null;
}

export const TESTS: TestOption[] = ['streak', 'hardness', 'acid', 'magnet'];

/** The single home test that separates A from B, or null if none or more than one does. */
export function deciderTest(a: Mineral, b: Mineral): TestOption | null {
  const diff = TESTS.filter((t) => contradicts(a, b, t));
  return diff.length === 1 ? diff[0] : null;
}

export function tellApartQuestion(
  rng: Rng,
  a: Mineral,
  minerals: Mineral[] = MINERALS,
): TellApartQuestion | null {
  // Never ask which physical test to run on a hazardous mineral.
  if (isHazardous(a)) return null;
  const partners = minerals
    .filter((b) => !isHazardous(b) && b.id !== a.id && b.formula !== a.formula && deciderTest(a, b) !== null && plausibility(a, b) >= 3)
    .map((b) => ({ b, s: plausibility(a, b) + rng() * 2 }))
    .sort((x, y) => y.s - x.s)
    .slice(0, 5);
  if (!partners.length) return null;
  const b = pick(rng, partners).b;
  const test = deciderTest(a, b)!;
  const [first, second] = rng() < 0.5 ? [a, b] : [b, a];
  const options = TESTS.map((t) => ({ id: t, label: TEST_LABEL[t] }));
  const right = `${first.name} ${describe(first, test, second)}; ${second.name} ${describe(second, test, first)}.`;
  return {
    type: 'tell-apart',
    prompt: `Which test best tells ${first.name} from ${second.name}?`,
    aId: first.id,
    bId: second.id,
    options,
    answerIndex: TESTS.indexOf(test),
    explain: TESTS.map((t) => (t === test ? right : `${SHORT_TEST[t]} won't clearly separate them. ${right}`)),
  };
}

/** A quiz round: `count` questions, ~70% identify / 30% tell-apart, no repeated mineral as target. */
export function generateRound({
  seed,
  count = 10,
  include,
  minerals = MINERALS,
}: {
  seed: number;
  count?: number;
  /** Mineral id the round must include (as the first question's target). */
  include?: string | null;
  minerals?: Mineral[];
}): Question[] {
  const rng = makeRng(seed);
  const used = new Set<string>();
  const out: Question[] = [];
  const first = include ? minerals.find((m) => m.id === include) : undefined;
  if (first) {
    const q = identifyQuestion(rng, first, minerals) ?? tellApartQuestion(rng, first, minerals);
    if (q) {
      out.push(q);
      used.add(first.id);
    }
  }
  const order = shuffle(rng, minerals);
  for (let i = 0; out.length < count && i < order.length * 2; i++) {
    const m = order[i % order.length];
    if (used.has(m.id)) continue;
    const wantTell = rng() < 0.3;
    const q = wantTell
      ? (tellApartQuestion(rng, m, minerals) ?? identifyQuestion(rng, m, minerals))
      : (identifyQuestion(rng, m, minerals) ?? tellApartQuestion(rng, m, minerals));
    if (!q) continue;
    if (q.type === 'tell-apart' && (used.has(q.aId) || used.has(q.bId))) continue;
    out.push(q);
    if (q.type === 'identify') used.add(q.targetId);
    else (used.add(q.aId), used.add(q.bId));
  }
  return out;
}

// ---------- best score ----------

const BEST_KEY = 'quiz:best:v1';

export async function getBestScore(kv: KV): Promise<number> {
  const v = Number(await kv.getItem(BEST_KEY));
  return Number.isFinite(v) && v > 0 ? v : 0;
}

/** Saves `score` if it beats the stored best; returns the best after saving. */
export async function saveBestScore(kv: KV, score: number): Promise<number> {
  const best = await getBestScore(kv);
  if (score > best) {
    await kv.setItem(BEST_KEY, String(score));
    return score;
  }
  return best;
}
