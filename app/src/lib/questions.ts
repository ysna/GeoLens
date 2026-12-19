import raw from '../../assets/questions.json';
import { formatRange, getMineral } from './minerals';
import { setsFor, TEST_LABEL, type LookalikeSet } from './lookalikes';
import { relatedTo } from './relationships';
import { isHazard } from './safety';
import type { Mineral } from './types';

/**
 * "Questions to explore": open inquiry questions for a mineral page. Curated questions come from
 * data/questions.json (validated by data/validate-questions.mjs); any other mineral gets two
 * questions generated from its own fields. Pure (unit-tested).
 */

export type Question = { q: string; hint?: string };

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export function loadQuestions(data: unknown): Record<string, Question[]> {
  const d = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  const m = d.minerals && typeof d.minerals === 'object' ? (d.minerals as Record<string, unknown>) : {};
  const out: Record<string, Question[]> = {};
  for (const [id, list] of Object.entries(m)) {
    const qs = (Array.isArray(list) ? list : [])
      .map((x) => {
        const o = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
        const q = str(o.q);
        const hint = str(o.hint);
        return q.endsWith('?') ? (hint ? { q, hint } : { q }) : null;
      })
      .filter((x): x is Question => x !== null);
    if (qs.length) out[id] = qs.slice(0, 4);
  }
  return out;
}

export const CURATED: Record<string, Question[]> = loadQuestions(raw);

/** One question about how the mineral forms, from its first environment (or a known source mineral). */
export function formationQuestion(m: Mineral): Question | null {
  const from = relatedTo(m.id).find((r) => r.label === 'Forms from' || r.label === 'Weathered from');
  if (from) {
    return {
      q: `${m.name} can form from ${from.other.name}. What did air or water change?`,
      hint: 'Compare the two formulas: what was added or lost?',
    };
  }
  const n = m.name;
  switch (m.environments[0]) {
    case 'igneous':
      return { q: `${n} crystallizes from molten rock. Would slow or fast cooling give bigger crystals?`, hint: 'Slow cooling gives atoms time to build large crystals.' };
    case 'pegmatite':
      return { q: `${n} grows in pegmatites. Why can crystals there grow so large?`, hint: 'Water-rich last melts let atoms move easily.' };
    case 'metamorphic':
      return { q: `${n} forms when rocks are heated and squeezed. What might the rock have been before?`, hint: 'Look at which elements are in its formula.' };
    case 'hydrothermal':
      return { q: `${n} grows from hot water in cracks. Where did the water and its elements come from?`, hint: 'Think of cooling magma or deep groundwater.' };
    case 'sedimentary':
      return { q: `${n} occurs in sedimentary rocks. Did it grow there, or arrive as grains?` };
    case 'weathering':
      return /O/.test(m.formula)
        ? { q: `${n} forms near the surface. What did air and water do to make it?`, hint: 'Look for oxygen, water or carbonate in its formula.' }
        : { q: `${n} forms near the surface. What did air and water do to make it?` };
    case 'evaporite':
      return { q: `${n} forms as salty water evaporates. What does a layer of it say about past climate?` };
    case 'biogenic':
      return { q: `Living things help make ${n}. How might an organism build a mineral?` };
    default:
      return null;
  }
}

const MODIFIERS = new Set(['pale', 'light', 'dark', 'deep', 'to', 'very', 'and', 'or', 'fresh']);
/** Color words of a streak or color, without modifiers ("pale brown" -> ["brown"]). */
export const colorWords = (s: string) =>
  s
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .split(/[\s,/-]+/)
    .map((w) => w.replace(/(ish|y)$/, ''))
    .filter((w) => w && !MODIFIERS.has(w));

/** One question about telling it apart: a look-alike, its streak, or its hardness. Never a test for hazards. */
export function testQuestion(m: Mineral, sets: LookalikeSet[] = setsFor(m.id)): Question {
  if (isHazard(m)) {
    return { q: `Why is ${m.name} better studied from photos than with scratch or streak tests?`, hint: 'Think about dust from the specimen.' };
  }
  const set = sets[0];
  const other = set?.minerals.filter((x) => x !== m.id).map((x) => getMineral(x)?.name ?? x)[0];
  if (set && other) {
    return { q: `${m.name} and ${other} look alike. Which one safe test tells them apart?`, hint: `Best test: ${TEST_LABEL[set.best_test.test].toLowerCase()}.` };
  }
  const streak = colorWords(m.streak);
  const color = (m.colors[0] ?? '').replace(/\s*\([^)]*\)/g, '').trim();
  const shared = colorWords(color).some((w) => streak.includes(w));
  if (streak.length && color && !streak.includes('white') && !streak.includes('colorless') && !shared) {
    return { q: `Why is the streak of ${m.name} ${m.streak} when the specimen can look ${color}?`, hint: 'Powder shows the color without surface shine.' };
  }
  const h = formatRange(m.mohs_min, m.mohs_max);
  return m.mohs_max < 5.5
    ? { q: `${m.name} has hardness ${h}. Would it scratch glass? What would scratch it?`, hint: 'Glass is about 5.5 on the Mohs scale.' }
    : { q: `${m.name} has hardness ${h}. Would it outlast softer minerals in a river? Why?` };
}

/** Two generated questions from a mineral's own fields. */
export function generateQuestions(m: Mineral): Question[] {
  return [formationQuestion(m), testQuestion(m)].filter((x): x is Question => x !== null);
}

/** Curated questions where we have them, else generated ones (2-4). */
export function questionsFor(m: Mineral, curated: Record<string, Question[]> = CURATED): Question[] {
  return curated[m.id]?.length ? curated[m.id] : generateQuestions(m);
}

/** The single "Think about it" line for a result's top candidate. */
export function thinkAboutIt(id: string | null | undefined): string | null {
  const m = getMineral(id);
  return m ? (questionsFor(m)[0]?.q ?? null) : null;
}
