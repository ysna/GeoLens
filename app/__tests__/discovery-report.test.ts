import { describe, expect, it } from '@jest/globals';

import {
  buildReport,
  DEFAULT_QUESTION,
  defaultQuestion,
  escapeHtml,
  REPORT_TITLE,
  reportDate,
  reportHtml,
} from '../src/lib/discovery-report';
import type { HistoryRecord } from '../src/lib/history-core';
import { normalizeIdentifyResult } from '../src/lib/normalize';
import { EMPTY_OBSERVATIONS } from '../src/lib/observations';

const DAY = Date.UTC(2026, 11, 19, 15, 0, 0);

function rec(patch: Partial<HistoryRecord> = {}, confidence: 'high' | 'medium' | 'low' = 'medium'): HistoryRecord {
  return {
    v: 2,
    id: 'r1',
    createdAt: DAY,
    updatedAt: DAY,
    thumbnails: [],
    observations: EMPTY_OBSERVATIONS,
    tests: [],
    photosOnlyTop: { id: 'quartz', name: 'Quartz', probability: 60 },
    result: normalizeIdentifyResult({
      confidence,
      candidates: [
        { id: 'calcite', name: 'Calcite', probability: 70 },
        { id: 'quartz', name: 'Quartz', probability: 20 },
      ],
    }),
    verdict: null,
    feedbackSent: false,
    ...patch,
  };
}

describe('discovery report', () => {
  it('title, date and default research question', () => {
    expect(REPORT_TITLE).toBe('My Mineral Discovery — GeoLens Field Investigation Report');
    expect(reportDate(DAY)).toBe('December 19, 2026');
    expect(defaultQuestion(rec())).toBe('Is it Calcite or Quartz?');
    expect(defaultQuestion(rec({}, 'high'))).toBe(DEFAULT_QUESTION);
    expect(buildReport(rec(), { question: '  ' }).question).toBe('Is it Calcite or Quartz?');
    expect(buildReport(rec(), { question: 'Why does it fizz?' }).question).toBe('Why does it fizz?');
  });

  it('hypothesis from the photo-only answer; observations and tests as rows', () => {
    const r = buildReport(
      rec({
        observations: { ...EMPTY_OBSERVATIONS, streak: 'white/colorless', memo: 'Found by the creek' },
        tests: [{ test: 'acid', question: 'Does it fizz?', answer: 'Fizzes strongly' }],
      })
    );
    expect(r.hypothesis).toBe('It is Quartz (from the photo alone).');
    expect(r.observations).toEqual([
      { property: 'Streak', result: 'White' },
      { property: 'Vinegar / acid (guided test)', result: 'Fizzes' },
      { property: 'Notes', result: 'Found by the creek' },
    ]);
  });

  it('honest conclusion: supported with evidence, tentative without', () => {
    const confirmed = buildReport(rec({ verdict: { verdict: 'confirmed', labelId: 'calcite', labelName: 'Calcite', at: 1, basis: 'tests' } }));
    expect(confirmed.conclusion).toBe('The evidence supports Calcite rather than Quartz.');
    expect(confirmed.basis).toBe('Physical tests');
    expect(confirmed.tentative).toBe(false);
    const guess = buildReport(rec({ verdict: { verdict: 'confirmed', labelId: 'calcite', labelName: 'Calcite', at: 1, basis: 'guess' } }));
    expect(guess.conclusion).toBe('Tentative: the evidence supports Calcite rather than Quartz. It is not confirmed yet.');
    expect(guess.tentative).toBe(true);
    const none = buildReport(rec());
    expect(none.tentative).toBe(true);
    expect(none.basis).toBe('No answer marked yet');
    const old = buildReport(rec({ verdict: { verdict: 'confirmed', labelId: 'calcite', labelName: 'Calcite', at: 1 } }));
    expect(old.basis).toBe('not recorded');
    const notMineral = buildReport(rec({ result: normalizeIdentifyResult({ is_mineral: false, candidates: [] }) }));
    expect(notMineral.conclusion).toMatch(/^Inconclusive/);
    expect(confirmed.further).toBeTruthy();
  });

  it('place only when opted in', () => {
    const r = rec({ locality: 'Creek bed', coords: { lat: 37.1234, lon: -122.9876 } as HistoryRecord['coords'] });
    expect(buildReport(r).place).toBeNull();
    expect(buildReport(r, { includePlace: true }).place).toBe('Creek bed');
    expect(buildReport({ ...r, locality: null }, { includePlace: true }).place).toBe('37.12, -122.99');
    expect(reportHtml(buildReport(r))).not.toContain('Creek bed');
  });

  it('escapes all user text and embeds only data-URI photos', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
    const evil = '<script>alert(1)</script>';
    const r = buildReport(
      rec({
        locality: evil,
        observations: { ...EMPTY_OBSERVATIONS, memo: evil },
        verdict: { verdict: 'corrected', labelId: null, labelName: evil, at: 1, basis: 'expert' },
      }),
      { question: evil, includePlace: true, photos: ['data:image/jpeg;base64,QUJD', 'file:///x.jpg', 'javascript:alert(1)', 'data:image/png;base64,"><script>'] }
    );
    const html = reportHtml(r);
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(r.photos).toEqual(['data:image/jpeg;base64,QUJD']);
    expect(html).toContain('<img src="data:image/jpeg;base64,QUJD"');
    expect(html).not.toContain('file:///');
    expect(html).toMatch(/@page \{ size: Letter/);
  });
});
