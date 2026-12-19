import { describe, expect, it } from '@jest/globals';

import type { HistoryRecord } from '../src/lib/history-core';
import { LOCATION_COLUMNS, NOTEBOOK_COLUMNS, notebookToCsv, round2 } from '../src/lib/notebook-csv';
import { normalizeIdentifyResult } from '../src/lib/normalize';
import { EMPTY_OBSERVATIONS } from '../src/lib/observations';

function rec(id: string, createdAt: number, patch: Partial<HistoryRecord> = {}): HistoryRecord {
  return {
    v: 2,
    id,
    createdAt,
    updatedAt: createdAt,
    thumbnails: [],
    observations: EMPTY_OBSERVATIONS,
    tests: [],
    photosOnlyTop: { id: 'quartz', name: 'Quartz', probability: 60 },
    result: normalizeIdentifyResult({
      confidence: 'medium',
      candidates: [
        { id: 'quartz', name: 'Quartz', probability: 70 },
        { id: 'calcite', name: 'Calcite', probability: 20 },
      ],
    }),
    verdict: null,
    feedbackSent: false,
    ...patch,
  };
}

/** Minimal RFC 4180 parser for the round-trip checks. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let f = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') {
        f += '"';
        i++;
      } else if (ch === '"') q = false;
      else f += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') {
      row.push(f);
      f = '';
    } else if (ch === '\r' && text[i + 1] === '\n') {
      row.push(f);
      rows.push(row);
      row = [];
      f = '';
      i++;
    } else f += ch;
  }
  return rows;
}

describe('notebook CSV export', () => {
  it('writes a header and one row per specimen, oldest first', () => {
    const csv = notebookToCsv([rec('b', Date.UTC(2026, 1, 2)), rec('a', Date.UTC(2026, 0, 1))]);
    const rows = parseCsv(csv);
    expect(rows[0]).toEqual([...NOTEBOOK_COLUMNS]);
    expect(rows).toHaveLength(3);
    expect(rows[1][0]).toBe('2026-01-01T00:00:00.000Z');
    expect(rows[1].slice(1, 6)).toEqual(['Quartz', 'quartz', '70', 'medium', 'Quartz']);
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('escapes commas, quotes and newlines in notes and test answers', () => {
    const memo = 'Found by the creek, "shiny"\nnext to a fence';
    const r = rec('x', 1, {
      observations: { ...EMPTY_OBSERVATIONS, streak: 'white/colorless', memo },
      tests: [{ test: 'hardness', question: 'q', answer: 'Scratches glass (5.5–6.5)' }],
      verdict: { verdict: 'corrected', labelId: null, labelName: 'Smoky, quartz', at: 2 },
    });
    const csv = notebookToCsv([r]);
    expect(csv).toContain('"Found by the creek, ""shiny""\nnext to a fence"');
    const row = parseCsv(csv)[1];
    expect(row).toHaveLength(NOTEBOOK_COLUMNS.length);
    const col = (c: (typeof NOTEBOOK_COLUMNS)[number]) => row[NOTEBOOK_COLUMNS.indexOf(c)];
    expect(col('notes')).toBe(memo);
    expect(col('tests')).toBe('hardness=Scratches glass (5.5–6.5)');
    expect(col('n_tests')).toBe('1');
    expect(col('observations')).toBe('streak=white/colorless');
    expect(col('user_verdict')).toBe('corrected');
    expect(col('user_name')).toBe('Smoky, quartz');
    expect(col('verdict_basis')).toBe('not recorded');
  });

  it('exports the confirmation basis', () => {
    const r = rec('x', 1, { verdict: { verdict: 'confirmed', labelId: 'quartz', labelName: 'Quartz', at: 2, basis: 'label' } });
    const u = rec('y', 2, { verdict: { verdict: 'unsure', labelId: null, labelName: null, at: 2 } });
    const rows = parseCsv(notebookToCsv([r, u]));
    expect(rows[1][NOTEBOOK_COLUMNS.indexOf('verdict_basis')]).toBe('label');
    expect(rows[2][NOTEBOOK_COLUMNS.indexOf('verdict_basis')]).toBe('');
  });

  it('neutralises spreadsheet formulas in user text', () => {
    const r = rec('x', 1, { observations: { ...EMPTY_OBSERVATIONS, memo: '=HYPERLINK("x")' } });
    expect(parseCsv(notebookToCsv([r]))[1][NOTEBOOK_COLUMNS.indexOf('notes')]).toBe('\'=HYPERLINK("x")');
  });

  it('leaves location out by default, even when the record has it', () => {
    const r = rec('x', 1, { locality: 'Secret Creek', coords: { lat: 37.123456, lon: -122.98765, accuracyM: 5, at: 1 } });
    const csv = notebookToCsv([r]);
    expect(csv).not.toContain('Secret Creek');
    expect(csv).not.toContain('37.1');
    expect(csv).not.toContain('latitude');
  });

  it('includes location rounded to 2 decimals only when asked, blank when missing', () => {
    const withCoords = rec('a', 1, { locality: 'Creek', coords: { lat: 37.126, lon: -122.98765, accuracyM: 5, at: 1 } });
    const without = rec('b', 2);
    const rows = parseCsv(notebookToCsv([withCoords, without], { includeLocation: true }));
    expect(rows[0]).toEqual([...NOTEBOOK_COLUMNS, ...LOCATION_COLUMNS]);
    expect(rows[1].slice(-3)).toEqual(['Creek', '37.13', '-122.99']);
    expect(rows[2].slice(-3)).toEqual(['', '', '']);
    expect(notebookToCsv([withCoords], { includeLocation: true })).not.toContain('37.126');
  });

  it('labels non-mineral results and leaves the user name blank for "unsure"', () => {
    const r = rec('x', 1, {
      result: normalizeIdentifyResult({ is_mineral: false, candidates: [] }),
      verdict: { verdict: 'unsure', labelId: null, labelName: 'Quartz', at: 2 },
    });
    const row = parseCsv(notebookToCsv([r]))[1];
    expect(row[1]).toBe('Not a rock or mineral');
    expect(row[3]).toBe('');
    expect(row[NOTEBOOK_COLUMNS.indexOf('user_name')]).toBe('');
  });

  it('round2 keeps two decimals', () => {
    expect(round2(51.5074)).toBe(51.51);
    expect(round2(-0.1278)).toBe(-0.13);
    expect(round2(-0.094)).toBe(-0.09);
  });
});
