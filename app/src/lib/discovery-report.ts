import type { HistoryRecord } from './history-core';
import { basisLabel } from './labels';
import { getMineral } from './minerals';
import { optionLabel } from './observations';
import { questionsFor } from './questions';
import type { Observations } from './types';

/**
 * "My Discovery Report": a one-page student report built from a Notebook record.
 * Pure (unit-tested): buildReport() picks the content, reportHtml() renders printable HTML with
 * every piece of user or server text escaped. Place is included only when the user opts in.
 */

export const REPORT_TITLE = 'My Mineral Discovery — GeoLens Field Investigation Report';
export const DEFAULT_QUESTION = 'What mineral is my specimen?';

export type ReportRow = { property: string; result: string };

export type Report = {
  title: string;
  date: string;
  place: string | null;
  photos: string[];
  question: string;
  hypothesis: string;
  observations: ReportRow[];
  conclusion: string;
  basis: string;
  tentative: boolean;
  further: string | null;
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

function testName(test: string): string {
  const t = test.toLowerCase();
  if (t.includes('acid') || t.includes('vinegar')) return 'Vinegar / acid';
  if (t.includes('magnet')) return 'Magnet';
  if (t.includes('streak')) return 'Streak';
  if (t.includes('hard') || t.includes('scratch')) return 'Hardness';
  if (t.includes('weight') || t.includes('heavy') || t.includes('heft')) return 'Weight for size';
  return test.charAt(0).toUpperCase() + test.slice(1);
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

/** Only small inline images: data:image/... base64. Anything else is dropped. */
const DATA_URI = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/;
export const isEmbeddableImage = (s: string) => DATA_URI.test(s);

export function buildReport(
  rec: HistoryRecord,
  opts: { question?: string; includePlace?: boolean; photos?: string[] } = {}
): Report {
  const top = rec.result.is_mineral ? rec.result.candidates[0] : undefined;
  const v = rec.verdict && rec.verdict.verdict !== 'unsure' ? rec.verdict : null;
  const answerName = v?.labelName ?? top?.name ?? null;
  const answerId = v ? v.labelId : (top?.id ?? null);
  const first = rec.photosOnlyTop;

  // Tentative unless the user confirmed or corrected it with real evidence (not "just my guess").
  const tentative = !answerName || !v || v.basis === 'guess';
  let conclusion: string;
  if (!answerName) {
    conclusion = 'Inconclusive: GeoLens could not name a mineral yet. More tests are needed.';
  } else {
    const rival = first && first.name !== answerName ? first.name : null;
    const claim = rival ? `the evidence supports ${answerName} rather than ${rival}.` : `the evidence supports ${answerName}.`;
    conclusion = tentative
      ? `Tentative: ${claim} It is not confirmed yet.`
      : claim.charAt(0).toUpperCase() + claim.slice(1);
  }

  let place: string | null = null;
  if (opts.includePlace) {
    if (rec.locality) place = rec.locality;
    else if (rec.coords) place = `${rec.coords.lat.toFixed(2)}, ${rec.coords.lon.toFixed(2)}`;
  }

  const m = getMineral(answerId);
  const question = (opts.question ?? '').trim().slice(0, 200) || defaultQuestion(rec);

  return {
    title: REPORT_TITLE,
    date: reportDate(rec.createdAt),
    place,
    photos: (opts.photos ?? []).filter(isEmbeddableImage).slice(0, 3),
    question,
    hypothesis: first ? `It is ${first.name} (from the photo alone).` : 'No first hypothesis was recorded.',
    observations: observationRows(rec),
    conclusion,
    basis: v ? basisLabel(v.basis) : rec.verdict?.verdict === 'unsure' ? 'Not sure' : 'No answer marked yet',
    tentative,
    further: m ? (questionsFor(m)[0]?.q ?? null) : null,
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

export function reportHtml(r: Report): string {
  const e = escapeHtml;
  const rows = r.observations.length
    ? r.observations.map((x) => `<tr><td>${e(x.property)}</td><td>${e(x.result)}</td></tr>`).join('')
    : '<tr><td colspan="2" class="muted">No observations or tests recorded.</td></tr>';
  const photos = r.photos.length
    ? `<div class="photos">${r.photos.map((p, i) => `<img src="${e(p)}" alt="Specimen photo ${i + 1}">`).join('')}</div>`
    : '';
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(r.title)}</title>
<style>
@page { size: Letter; margin: 0.6in; }
* { box-sizing: border-box; }
body { font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1f2328; font-size: 13px; line-height: 1.45; margin: 0; padding: 24px; }
h1 { font-size: 20px; margin: 0 0 4px; color: #b4452d; }
.meta { color: #59636e; margin-bottom: 14px; }
h2 { font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: #59636e; margin: 16px 0 4px; }
p { margin: 0; }
.photos { display: flex; gap: 8px; margin: 8px 0 4px; }
.photos img { width: 150px; height: 150px; object-fit: cover; border-radius: 8px; border: 1px solid #d0d7de; }
table { width: 100%; border-collapse: collapse; margin-top: 4px; }
th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #d0d7de; vertical-align: top; }
th { background: #f6f8fa; font-size: 12px; }
.concl { border-left: 4px solid ${r.tentative ? '#bf8700' : '#1a7f37'}; padding: 6px 10px; background: #f6f8fa; }
.muted { color: #59636e; }
footer { margin-top: 20px; font-size: 11px; color: #59636e; }
</style></head>
<body>
<h1>${e(r.title)}</h1>
<div class="meta">${e(r.date)}${r.place ? ` · ${e(r.place)}` : ''}</div>
${photos}
<h2>Research question</h2><p>${e(r.question)}</p>
<h2>Initial hypothesis</h2><p>${e(r.hypothesis)}</p>
<h2>Observations</h2>
<table><thead><tr><th>Property</th><th>Result</th></tr></thead><tbody>${rows}</tbody></table>
<h2>Conclusion</h2><div class="concl"><p>${e(r.conclusion)}</p><p class="muted">How I know: ${e(r.basis)}</p></div>
${r.further ? `<h2>Further question</h2><p>${e(r.further)}</p>` : ''}
<footer>Made with GeoLens. A photo suggests; evidence decides.</footer>
</body></html>`;
}
