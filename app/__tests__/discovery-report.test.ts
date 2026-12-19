import { describe, expect, it } from '@jest/globals';

import {
  appendLine,
  buildReport,
  DEFAULT_QUESTION,
  defaultQuestion,
  draftKey,
  escapeHtml,
  evidenceSummary,
  hypothesisFromGuess,
  limitationSuggestions,
  loadDraft,
  nextQuestionSuggestion,
  parseDraft,
  REPORT_MOTTO,
  REPORT_TITLE,
  reportDate,
  reportHtml,
  saveDraft,
  SECTIONS,
} from '../src/lib/discovery-report';
import { memoryKV, migrateRecord, type HistoryRecord } from '../src/lib/history-core';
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
  it('title, motto, sections, date and default research question', () => {
    expect(REPORT_TITLE).toBe('My Mineral Discovery — GeoLens Scientific Investigation Report');
    expect(REPORT_MOTTO).toBe('Observe. Hypothesize. Test. Discover.');
    expect(SECTIONS).toEqual([
      'Research Question', 'My Initial Hypothesis', 'GeoLens Prediction', 'Observations and Evidence',
      'Revised Hypothesis', 'Claim, Evidence and Reasoning', 'Limitations', 'My Next Question',
    ]);
    expect(reportDate(DAY)).toBe('December 19, 2026');
    expect(defaultQuestion(rec())).toBe('Is it Calcite or Quartz?');
    expect(defaultQuestion(rec({}, 'high'))).toBe(DEFAULT_QUESTION);
    expect(buildReport(rec(), { draft: { question: '  ' } }).question).toBe('Is it Calcite or Quartz?');
    expect(buildReport(rec(), { draft: { question: 'Why does it fizz?' } }).question).toBe('Why does it fizz?');
  });

  it('student sections are never auto-filled from the app', () => {
    const r = buildReport(rec({ verdict: { verdict: 'confirmed', labelId: 'calcite', labelName: 'Calcite', at: 1, basis: 'tests' } }));
    for (const k of ['hypothesis', 'revised', 'claim', 'evidence', 'reasoning', 'limitations', 'nextQuestion', 'observationNotes'] as const)
      expect(r[k]).toBe('');
    const html = reportHtml(r);
    // blank writing lines for handwriting
    expect((html.match(/class="line"/g) ?? []).length).toBeGreaterThanOrEqual(15);
    expect(html).toContain(REPORT_MOTTO);
    expect(html).not.toMatch(/evidence supports/);
  });

  it('GeoLens prediction: photo-only top candidates (top 3 when stored, else top 1)', () => {
    expect(buildReport(rec()).prediction.map((c) => c.name)).toEqual(['Quartz']);
    const three = rec({
      photosOnlyTop3: [
        { id: 'quartz', name: 'Quartz', probability: 60 },
        { id: 'calcite', name: 'Calcite', probability: 25 },
        { id: 'halite', name: 'Halite', probability: 10 },
      ],
    });
    expect(buildReport(three).prediction.map((c) => c.name)).toEqual(['Quartz', 'Calcite', 'Halite']);
    expect(reportHtml(buildReport(three))).toMatch(/<li><b>Quartz<\/b>.*<li><b>Calcite<\/b>.*<li><b>Halite<\/b>/);
    // survives storage
    expect(migrateRecord(JSON.parse(JSON.stringify(three)))!.photosOnlyTop3).toHaveLength(3);
    expect(migrateRecord(JSON.parse(JSON.stringify(rec())))!.photosOnlyTop3).toBeUndefined();
  });

  it('observations and tests as rows; student text kept with line breaks', () => {
    const r = buildReport(
      rec({
        observations: { ...EMPTY_OBSERVATIONS, streak: 'white/colorless', memo: 'Found by the creek' },
        tests: [{ test: 'acid', question: 'Does it fizz?', answer: 'Fizzes strongly' }],
      }),
      { draft: { hypothesis: 'Quartz, because it is clear.', claim: 'Calcite', evidence: 'It fizzed.\nWhite streak.' } }
    );
    expect(r.observations).toEqual([
      { property: 'Streak', result: 'White' },
      { property: 'Vinegar / acid (guided test)', result: 'Fizzes' },
      { property: 'Notes', result: 'Found by the creek' },
    ]);
    const html = reportHtml(r);
    expect(html).toContain('Quartz, because it is clear.');
    expect(html).toContain('It fizzed.<br>White streak.');
  });

  it('evidence summary is a helper only (the student inserts it)', () => {
    const r = rec({
      observations: { ...EMPTY_OBSERVATIONS, streak: 'white/colorless' },
      tests: [{ test: 'acid', question: 'q', answer: 'Fizzes strongly' }],
      verdict: { verdict: 'confirmed', labelId: 'calcite', labelName: 'Calcite', at: 1, basis: 'tests' },
    });
    expect(evidenceSummary(r)).toBe('Streak: White; Vinegar / acid: Fizzes. This evidence supports Calcite rather than Quartz. How I know: Physical tests.');
    expect(evidenceSummary(rec())).toBe('This evidence supports Calcite rather than Quartz (not confirmed yet).');
    expect(evidenceSummary(rec({ result: normalizeIdentifyResult({ is_mineral: false, candidates: [] }) }))).toMatch(/could not name/);
    expect(appendLine('', 'A')).toBe('A');
    expect(appendLine('A', 'B')).toBe('A\nB');
    expect(appendLine('A\nB', 'B')).toBe('A\nB');
  });

  it('limitation suggestions from what was not done; next-question suggestion', () => {
    expect(limitationSuggestions(rec())).toEqual(['Only photographed one side.', 'No acid (vinegar) test done.', 'No streak test done.']);
    const done = rec({
      thumbnails: ['a', 'b'],
      observations: { ...EMPTY_OBSERVATIONS, streak: 'white/colorless', hardness: 'Scratched by copper coin (2.5–3.5)' },
      tests: [{ test: 'acid', question: 'q', answer: 'Fizzes strongly' }],
    });
    expect(limitationSuggestions(done)).toEqual(['No magnet test done.', 'No weight (heft) test done.']);
    const all = rec({ ...done, observations: { ...done.observations, magnetic: 'No reaction', weight: 'Average' } }, 'medium');
    expect(limitationSuggestions(all)).toEqual(['GeoLens was not confident.', 'Only one specimen was examined.']);
    expect(nextQuestionSuggestion(rec())).toMatch(/\?$/);
  });

  it('initial hypothesis comes only from the student guess', () => {
    expect(hypothesisFromGuess(null)).toBe('');
    expect(hypothesisFromGuess({ name: 'Calcite', reason: null })).toBe('I think it is Calcite.');
    expect(hypothesisFromGuess({ name: 'Calcite', reason: 'because it fizzes' })).toBe('I think it is Calcite because it fizzes');
  });

  it('drafts persist per record and drop unknown fields', async () => {
    const kv = memoryKV();
    expect(await loadDraft(kv, 'r1')).toBeNull();
    await saveDraft(kv, 'r1', { hypothesis: 'Quartz', includePlace: true, evil: 1 } as never);
    expect(await loadDraft(kv, 'r1')).toEqual({ hypothesis: 'Quartz', includePlace: true });
    expect(await loadDraft(kv, 'r2')).toBeNull();
    expect(kv.data.has(draftKey('r1'))).toBe(true);
    expect(parseDraft('not json')).toEqual({});
    expect(parseDraft(JSON.stringify({ claim: 'x'.repeat(5000) })).claim).toHaveLength(1000);
  });

  it('place only when opted in (default off)', () => {
    const r = rec({ locality: 'Creek bed', coords: { lat: 37.1234, lon: -122.9876 } as HistoryRecord['coords'] });
    expect(buildReport(r).place).toBeNull();
    expect(buildReport(r, { includePlace: true }).place).toBe('Creek bed');
    expect(buildReport(r, { draft: { includePlace: true } }).place).toBe('Creek bed');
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
        photosOnlyTop: { id: null, name: evil, probability: 50 },
      }),
      {
        draft: { question: evil, hypothesis: evil, revised: evil, claim: evil, evidence: evil, reasoning: evil, limitations: evil, nextQuestion: evil, observationNotes: evil },
        includePlace: true,
        photos: ['data:image/jpeg;base64,QUJD', 'file:///x.jpg', 'javascript:alert(1)', 'data:image/png;base64,"><script>'],
      }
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
