import type { HistoryRecord, KV, TopSnapshot } from './history-core';
import { basisLabel } from './labels';
import { getMineral } from './minerals';
import { optionLabel } from './observations';
import { questionsFor } from './questions';
import type { Observations } from './types';

/**
 * "My Mineral Discovery" report: a worksheet-style student report built from a Notebook record.
 * The student writes their own thinking (hypothesis, revised hypothesis, claim / evidence / reasoning,
 * limitations, next question); GeoLens fills in only its own prediction and the recorded evidence.
 * Pure (unit-tested): buildReport() picks the content, reportHtml() renders printable HTML with every
 * piece of user or server text escaped. Empty student fields print as blank lines for handwriting.
 * Place is included only when the user opts in.
 */

export const REPORT_TITLE = 'My Mineral Discovery — GeoLens Scientific Investigation Report';
export const REPORT_MOTTO = 'Observe. Hypothesize. Test. Discover.';
export const DEFAULT_QUESTION = 'What mineral is my specimen?';

/** Section headings, in order (numbered 1–8 on the page). */
export const SECTIONS = [
  'Research Question',
  'My Initial Hypothesis',
  'GeoLens Prediction',
  'Observations and Evidence',
  'Revised Hypothesis',
  'Claim, Evidence and Reasoning',
  'Limitations',
  'My Next Question',
] as const;

/** Short prompts shown as placeholders in the editor. */
export const PROMPTS = {
  hypothesis: 'Before using GeoLens, what did you think it was? Why?',
  observationNotes: 'Anything else you noticed (color, shine, shape, where you found it)…',
  revised: 'After the evidence, what do you think now? Did it change?',
  claim: 'Claim: what mineral is it?',
  evidence: 'Evidence: which observations or tests support your claim?',
  reasoning: 'Reasoning: why does that evidence point to this mineral?',
  limitations: 'What could make your answer wrong? What did you not test?',
  nextQuestion: 'What would you like to find out next?',
} as const;

export type ReportRow = { property: string; result: string };

/** What the student types. Every field is optional; missing = blank. */
export type ReportDraft = {
  question?: string;
  hypothesis?: string;
  observationNotes?: string;
  revised?: string;
  claim?: string;
  evidence?: string;
  reasoning?: string;
  limitations?: string;
  nextQuestion?: string;
  includePlace?: boolean;
};

export const DRAFT_FIELDS = [
  'question',
  'hypothesis',
  'observationNotes',
  'revised',
  'claim',
  'evidence',
  'reasoning',
  'limitations',
  'nextQuestion',
] as const;
export type DraftField = (typeof DRAFT_FIELDS)[number];
export const MAX_FIELD = 1000;

export type Report = {
  title: string;
  motto: string;
  date: string;
  place: string | null;
  photos: string[];
  question: string;
  hypothesis: string;
  /** GeoLens's photo-only candidates (auto). */
  prediction: TopSnapshot[];
  observations: ReportRow[];
  observationNotes: string;
  revised: string;
  claim: string;
  evidence: string;
  reasoning: string;
  limitations: string;
  nextQuestion: string;
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "December 19, 2026" (UTC, so it does not depend on the device locale). */
export function reportDate(ms: number): string {
  const d = new Date(ms);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/** "Is it A or B?" when the final answer is not certain and two candidates exist; else the general question. */
export function defaultQuestion(rec: HistoryRecord): string {
  const c = rec.result.is_mineral ? rec.result.candidates : [];
  if (c.length >= 2 && rec.result.confidence !== 'high') return `Is it ${c[0].name} or ${c[1].name}?`;
  return DEFAULT_QUESTION;
}

const OBS_ROWS: { key: keyof Observations; label: string }[] = [
  { key: 'streak', label: 'Streak' },
  { key: 'hardness', label: 'Hardness' },
  { key: 'magnetic', label: 'Magnet' },
  { key: 'weight', label: 'Weight for size' },
  { key: 'acid', label: 'Vinegar / acid' },
];

type TestKind = 'streak' | 'hardness' | 'magnet' | 'weight' | 'acid' | 'other';

function testKind(test: string): TestKind {
  const t = test.toLowerCase();
  if (t.includes('acid') || t.includes('vinegar')) return 'acid';
  if (t.includes('magnet')) return 'magnet';
  if (t.includes('streak')) return 'streak';
  if (t.includes('hard') || t.includes('scratch')) return 'hardness';
  if (t.includes('weight') || t.includes('heavy') || t.includes('heft')) return 'weight';
  return 'other';
}

const KIND_NAME: Record<Exclude<TestKind, 'other'>, string> = {
  streak: 'Streak',
  hardness: 'Hardness',
  magnet: 'Magnet',
  weight: 'Weight for size',
  acid: 'Vinegar / acid',
};

function testName(test: string): string {
  const k = testKind(test);
  return k === 'other' ? test.charAt(0).toUpperCase() + test.slice(1) : KIND_NAME[k];
}

export function observationRows(rec: HistoryRecord): ReportRow[] {
  const rows: ReportRow[] = [];
  for (const { key, label } of OBS_ROWS) {
    const v = rec.observations[key];
    if (v) rows.push({ property: label, result: optionLabel(v) });
  }
  for (const t of rec.tests) {
    const property = `${testName(t.test)} (guided test)`;
    rows.push({ property, result: optionLabel(t.answer) });
  }
  if (rec.observations.memo) rows.push({ property: 'Notes', result: rec.observations.memo });
  return rows;
}

/** Which of the five home tests were done (as an observation or a guided test). */
export function testsDone(rec: HistoryRecord): Set<TestKind> {
  const done = new Set<TestKind>();
  const map: Record<string, TestKind> = { streak: 'streak', hardness: 'hardness', magnetic: 'magnet', weight: 'weight', acid: 'acid' };
  for (const { key } of OBS_ROWS) if (rec.observations[key]) done.add(map[key]);
  for (const t of rec.tests) done.add(testKind(t.test));
  return done;
}

/**
 * Tap-to-add limitation ideas (2–3), from what was not done. The student decides whether to use them.
 */
export function limitationSuggestions(rec: HistoryRecord): string[] {
  const done = testsDone(rec);
  const out: string[] = [];
  if (rec.thumbnails.length <= 1) out.push('Only photographed one side.');
  const missing: [TestKind, string][] = [
    ['acid', 'No acid (vinegar) test done.'],
    ['streak', 'No streak test done.'],
    ['hardness', 'No hardness (scratch) test done.'],
    ['magnet', 'No magnet test done.'],
    ['weight', 'No weight (heft) test done.'],
  ];
  for (const [k, text] of missing) if (!done.has(k)) out.push(text);
  if (out.length < 2 && rec.result.confidence !== 'high') out.push('GeoLens was not confident.');
  if (out.length < 2) out.push('Only one specimen was examined.');
  return out.slice(0, 3);
}

/** One "next question" idea from the answer's mineral page (questions.ts), or null. */
export function nextQuestionSuggestion(rec: HistoryRecord): string | null {
  const v = rec.verdict && rec.verdict.verdict !== 'unsure' ? rec.verdict : null;
  const top = rec.result.is_mineral ? rec.result.candidates[0] : undefined;
  const m = getMineral(v ? v.labelId : (top?.id ?? null));
  return m ? (questionsFor(m)[0]?.q ?? null) : null;
}

/**
 * The app's suggested evidence sentence. Shown only when the student taps "Show the evidence summary",
 * and inserted only if they choose to.
 */
export function evidenceSummary(rec: HistoryRecord): string {
  const rows = observationRows(rec).filter((r) => r.property !== 'Notes');
  const v = rec.verdict && rec.verdict.verdict !== 'unsure' ? rec.verdict : null;
  const top = rec.result.is_mineral ? rec.result.candidates[0] : undefined;
  const answer = v?.labelName ?? top?.name ?? null;
  const rival = rec.photosOnlyTop && answer && rec.photosOnlyTop.name !== answer ? rec.photosOnlyTop.name : null;
  const parts: string[] = [];
  if (rows.length) parts.push(`${rows.map((r) => `${r.property.replace(' (guided test)', '')}: ${r.result}`).join('; ')}.`);
  if (answer) {
    const claim = rival ? `This evidence supports ${answer} rather than ${rival}` : `This evidence supports ${answer}`;
    const sure = v && v.basis && v.basis !== 'guess' ? '' : ' (not confirmed yet)';
    parts.push(`${claim}${sure}.`);
    if (v?.basis) parts.push(`How I know: ${basisLabel(v.basis)}.`);
  } else {
    parts.push('GeoLens could not name a mineral yet; more tests are needed.');
  }
  return parts.join(' ');
}

/** Only small inline images: data:image/... base64. Anything else is dropped. */
const DATA_URI = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/;
export const isEmbeddableImage = (s: string) => DATA_URI.test(s);

/** The student's own guess from "Guess first", as their words; null when there was none. */
export type OwnGuess = { name: string; reason: string | null } | null;

export function hypothesisFromGuess(g: OwnGuess): string {
  if (!g) return '';
  const r = (g.reason ?? '').trim();
  return r ? `I think it is ${g.name} because ${r.replace(/^because\s+/i, '')}` : `I think it is ${g.name}.`;
}

const clip = (s: string | undefined) => (s ?? '').slice(0, MAX_FIELD).trim();

export function buildReport(
  rec: HistoryRecord,
  opts: { draft?: ReportDraft; includePlace?: boolean; photos?: string[] } = {}
): Report {
  const d = opts.draft ?? {};
  let place: string | null = null;
  if (opts.includePlace ?? d.includePlace ?? false) {
    if (rec.locality) place = rec.locality;
    else if (rec.coords) place = `${rec.coords.lat.toFixed(2)}, ${rec.coords.lon.toFixed(2)}`;
  }
  const prediction = rec.photosOnlyTop3?.length
    ? rec.photosOnlyTop3.slice(0, 3)
    : rec.photosOnlyTop
      ? [rec.photosOnlyTop]
      : [];
  return {
    title: rec.sample ? `${REPORT_TITLE} (sample specimen)` : REPORT_TITLE,
    motto: REPORT_MOTTO,
    date: reportDate(rec.createdAt),
    place,
    photos: (opts.photos ?? []).filter(isEmbeddableImage).slice(0, 3),
    question: clip(d.question).slice(0, 200) || defaultQuestion(rec),
    hypothesis: clip(d.hypothesis),
    prediction,
    observations: observationRows(rec),
    observationNotes: clip(d.observationNotes),
    revised: clip(d.revised),
    claim: clip(d.claim),
    evidence: clip(d.evidence),
    reasoning: clip(d.reasoning),
    limitations: clip(d.limitations),
    nextQuestion: clip(d.nextQuestion),
  };
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Student text (line breaks kept), or blank writing lines when empty. */
function studentText(s: string, lines = 3): string {
  if (!s) return `<div class="blank">${'<div class="line"></div>'.repeat(lines)}</div>`;
  return `<p class="student">${escapeHtml(s).replace(/\r?\n/g, '<br>')}</p>`;
}

export function reportHtml(r: Report): string {
  const e = escapeHtml;
  const h = (i: number) => `<h2><span class="n">${i + 1}</span>${e(SECTIONS[i])}</h2>`;
  const rows = r.observations.length
    ? r.observations.map((x) => `<tr><td>${e(x.property)}</td><td>${e(x.result)}</td></tr>`).join('')
    : '<tr><td colspan="2" class="muted">No observations or tests recorded.</td></tr>';
  const photos = r.photos.length
    ? `<div class="photos">${r.photos.map((p, i) => `<img src="${e(p)}" alt="Specimen photo ${i + 1}">`).join('')}</div>`
    : '';
  const pred = r.prediction.length
    ? `<ol class="pred">${r.prediction
        .map((c) => `<li><b>${e(c.name)}</b>${c.probability > 0 ? ` <span class="muted">score ${Math.round(c.probability)}</span>` : ''}</li>`)
        .join('')}</ol><p class="muted small">From the photo alone, before any test.</p>`
    : '<p class="muted">No photo-only prediction was recorded.</p>';
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(r.title)}</title>
<style>
@page { size: Letter; margin: 0.55in; }
* { box-sizing: border-box; }
body { font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1f2328; font-size: 12.5px; line-height: 1.45; margin: 0; padding: 20px; }
h1 { font-size: 19px; margin: 0 0 2px; color: #6a3fc8; }
.meta { color: #59636e; margin-bottom: 10px; }
.name { margin: 4px 0 10px; color: #59636e; }
.name span { display: inline-block; width: 220px; border-bottom: 1px solid #8c959f; height: 14px; vertical-align: bottom; }
h2 { font-size: 12px; text-transform: uppercase; letter-spacing: .05em; color: #1f2328; margin: 14px 0 4px; break-after: avoid; }
h2 .n { display: inline-block; width: 18px; height: 18px; line-height: 18px; text-align: center; border-radius: 9px; background: #6a3fc8; color: #fff; font-size: 11px; margin-right: 6px; }
h3 { font-size: 11.5px; margin: 8px 0 2px; color: #59636e; }
p { margin: 0; }
.student { font-size: 13px; }
.blank .line { border-bottom: 1px solid #8c959f; height: 24px; }
.photos { display: flex; gap: 8px; margin: 6px 0 2px; }
.photos img { width: 140px; height: 140px; object-fit: cover; border-radius: 8px; border: 1px solid #d0d7de; }
.pred { margin: 2px 0 2px 18px; padding: 0; }
table { width: 100%; border-collapse: collapse; margin-top: 4px; }
th, td { text-align: left; padding: 5px 8px; border-bottom: 1px solid #d0d7de; vertical-align: top; }
th { background: #f6f8fa; font-size: 11.5px; }
.auto { font-size: 10px; color: #59636e; text-transform: none; letter-spacing: 0; font-weight: 400; margin-left: 6px; }
.muted { color: #59636e; }
.small { font-size: 11px; }
section { break-inside: avoid; }
footer { margin-top: 18px; padding-top: 8px; border-top: 1px solid #d0d7de; text-align: center; font-weight: 700; color: #6a3fc8; letter-spacing: .04em; }
</style></head>
<body>
<h1>${e(r.title)}</h1>
<div class="meta">${e(r.date)}${r.place ? ` · ${e(r.place)}` : ''}</div>
<div class="name">Name: <span></span></div>
${photos}
<section>${h(0)}<p class="student">${e(r.question)}</p></section>
<section>${h(1)}${studentText(r.hypothesis)}</section>
<section>${h(2).replace('</h2>', '<span class="auto">(from GeoLens)</span></h2>')}${pred}</section>
<section>${h(3).replace('</h2>', '<span class="auto">(recorded in GeoLens)</span></h2>')}
<table><thead><tr><th>Property</th><th>Result</th></tr></thead><tbody>${rows}</tbody></table>
<h3>My notes</h3>${studentText(r.observationNotes, 2)}</section>
<section>${h(4)}${studentText(r.revised)}</section>
<section>${h(5)}
<h3>Claim</h3>${studentText(r.claim, 1)}
<h3>Evidence</h3>${studentText(r.evidence, 2)}
<h3>Reasoning</h3>${studentText(r.reasoning, 2)}</section>
<section>${h(6)}${studentText(r.limitations, 2)}</section>
<section>${h(7)}${studentText(r.nextQuestion, 2)}</section>
<footer>${e(r.motto)}</footer>
</body></html>`;
}

// ---------- drafts (per record, on the device) ----------

export const draftKey = (recordId: string) => `report:draft:v1:${recordId}`;

/** Keep only known string fields (clipped) and the place switch. */
export function parseDraft(raw: string | null): ReportDraft {
  if (!raw) return {};
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!v || typeof v !== 'object') return {};
  const o = v as Record<string, unknown>;
  const out: ReportDraft = {};
  for (const k of DRAFT_FIELDS) if (typeof o[k] === 'string') out[k] = (o[k] as string).slice(0, MAX_FIELD);
  if (typeof o.includePlace === 'boolean') out.includePlace = o.includePlace;
  return out;
}

export async function loadDraft(kv: KV, recordId: string): Promise<ReportDraft | null> {
  const raw = await kv.getItem(draftKey(recordId));
  return raw == null ? null : parseDraft(raw);
}

export async function saveDraft(kv: KV, recordId: string, draft: ReportDraft): Promise<void> {
  await kv.setItem(draftKey(recordId), JSON.stringify(parseDraft(JSON.stringify(draft))));
}

/** Append a tapped suggestion as a new line (no duplicates). */
export function appendLine(text: string | undefined, line: string): string {
  const cur = (text ?? '').trimEnd();
  if (cur.split('\n').some((l) => l.trim() === line.trim())) return cur;
  return cur ? `${cur}\n${line}` : line;
}
