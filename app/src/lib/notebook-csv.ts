import { isSampleRecord, type HistoryRecord } from './history-core';
import { csvField } from './study-stats';
import type { Observations } from './types';

/**
 * Field-notebook export: one CSV row per specimen. Pure (unit-tested).
 * Location (typed place name and coordinates) is included only when the user opts in, and
 * coordinates are rounded to 2 decimals (about 1 km).
 */

export const NOTEBOOK_COLUMNS = [
  'date_utc',
  'top_mineral',
  'top_mineral_id',
  'score',
  'confidence',
  'photos_only_top',
  'n_tests',
  'tests',
  'observations',
  'notes',
  'user_verdict',
  'user_name',
  'verdict_basis',
] as const;

export const LOCATION_COLUMNS = ['locality', 'latitude', 'longitude'] as const;

const OBS_KEYS: (keyof Observations)[] = ['streak', 'hardness', 'magnetic', 'weight', 'acid'];

export function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function notebookToCsv(records: HistoryRecord[], opts: { includeLocation?: boolean } = {}): string {
  const loc = opts.includeLocation === true;
  const header = loc ? [...NOTEBOOK_COLUMNS, ...LOCATION_COLUMNS] : [...NOTEBOOK_COLUMNS];
  const lines = [header.join(',')];
  // Sample-demo records are scripted, not real specimens: leave them out.
  const sorted = records.filter((r) => !isSampleRecord(r)).sort((a, b) => a.createdAt - b.createdAt);
  for (const r of sorted) {
    const top = r.result.is_mineral ? r.result.candidates[0] : undefined;
    const obs = OBS_KEYS.filter((k) => r.observations[k]).map((k) => `${k}=${r.observations[k]}`);
    const v = r.verdict;
    const row: (string | number | null)[] = [
      new Date(r.createdAt).toISOString(),
      top ? top.name : r.pending ? 'Not identified yet' : r.result.is_mineral ? 'No match' : 'Not a rock or mineral',
      top?.id ?? '',
      top ? top.probability : null,
      r.pending ? '' : r.result.confidence,
      r.photosOnlyTop?.name ?? '',
      r.tests.length,
      r.tests.map((t) => `${t.test}=${t.answer}`).join('; '),
      obs.join('; '),
      r.observations.memo ?? '',
      v?.verdict ?? '',
      v && v.verdict !== 'unsure' ? (v.labelName ?? '') : '',
      v && v.verdict !== 'unsure' ? (v.basis ?? 'not recorded') : '',
    ];
    if (loc) {
      const c = r.coords;
      row.push(r.locality ?? '', c ? round2(c.lat) : null, c ? round2(c.lon) : null);
    }
    lines.push(row.map((x) => csvField(x)).join(','));
  }
  return lines.join('\r\n') + '\r\n';
}
