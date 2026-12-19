import { describe, expect, it } from '@jest/globals';
import { buildFeedbackPayload, feedbackFromRecord } from '../src/lib/feedback';
import type { HistoryRecord } from '../src/lib/history-core';
import { normalizeIdentifyResult } from '../src/lib/normalize';
import { EMPTY_OBSERVATIONS } from '../src/lib/observations';
import { DEFAULT_SETTINGS, parseSettings } from '../src/lib/settings';

const ALLOWED_KEYS = [
  'app_version',
  'photos_only_top',
  'final_top',
  'final_confidence',
  'tests_used',
  'user_label',
  'user_verdict',
].sort();

const PRIVATE_MEMO = 'Found in Grandma Kim’s garden at 12 Elm Street, call 555-0100';
const PHOTO_URI = 'file:///data/user/0/app/files/history/abc_0.jpg';

function record(patch: Partial<HistoryRecord> = {}): HistoryRecord {
  return {
    v: 2,
    id: 'lx3k9-4f2a',
    createdAt: 1,
    updatedAt: 2,
    thumbnails: [PHOTO_URI, 'data:image/jpeg;base64,/9j/AAAA'],
    observations: { ...EMPTY_OBSERVATIONS, streak: 'white/colorless', memo: PRIVATE_MEMO },
    tests: [
      { test: 'acid', question: 'Does vinegar make it fizz?', answer: 'Fizzes strongly' },
      { test: 'hardness', question: 'Scratches glass?', answer: 'No' },
    ],
    photosOnlyTop: { id: 'quartz', name: 'Quartz', probability: 60 },
    result: normalizeIdentifyResult({
      confidence: 'medium',
      summary: 'Probably calcite',
      candidates: [{ id: 'calcite', name: 'Calcite', probability: 70 }],
    }),
    verdict: { verdict: 'corrected', labelId: 'aragonite', labelName: PRIVATE_MEMO, at: 3 },
    feedbackSent: false,
    ...patch,
  };
}

describe('feedback payload', () => {
  it('has exactly the contract keys and values', () => {
    const p = feedbackFromRecord(record(), '1.0.0')!;
    expect(Object.keys(p).sort()).toEqual(ALLOWED_KEYS);
    expect(p).toEqual({
      app_version: '1.0.0',
      photos_only_top: 'quartz',
      final_top: 'calcite',
      final_confidence: 'medium',
      tests_used: ['acid', 'hardness'],
      user_label: 'aragonite',
      user_verdict: 'corrected',
    });
  });

  it('never sends the confirmation basis (server contract unchanged)', () => {
    const p = feedbackFromRecord(record({ verdict: { verdict: 'confirmed', labelId: 'calcite', labelName: 'Calcite', at: 3, basis: 'expert' } }), '1.0.0')!;
    expect(Object.keys(p).sort()).toEqual(ALLOWED_KEYS);
    expect(JSON.stringify(p)).not.toContain('expert');
  });

  it('contains no PII: no photos, no free text, no ids', () => {
    const json = JSON.stringify(feedbackFromRecord(record(), '1.0.0'));
    for (const secret of [PRIVATE_MEMO, 'Grandma', '555', PHOTO_URI, 'base64', 'lx3k9', 'file://', 'Does vinegar', 'Fizzes', 'white/colorless']) {
      expect(json).not.toContain(secret);
    }
  });

  it('a typed correction that matched no mineral sends user_label null', () => {
    const p = feedbackFromRecord(
      record({ verdict: { verdict: 'corrected', labelId: null, labelName: 'my lucky rock', at: 1 } }),
      '1.0.0'
    )!;
    expect(p.user_label).toBeNull();
    expect(JSON.stringify(p)).not.toContain('lucky');
  });

  it('non-slug values are dropped even if they reach the builder', () => {
    const p = buildFeedbackPayload({
      appVersion: 'dev build on Yeseong’s phone',
      photosOnlyTop: 'John Smith',
      finalTop: 'calcite',
      finalConfidence: 'low',
      testsUsed: ['acid', 'my notes: 12 Elm St', 'acid'],
      userLabel: 'someone@example.com',
      verdict: 'corrected',
    });
    expect(p).toEqual({
      app_version: '0.0.0',
      photos_only_top: null,
      final_top: 'calcite',
      final_confidence: 'low',
      tests_used: ['acid'],
      user_label: null,
      user_verdict: 'corrected',
    });
  });

  it('confirmed uses the final top; unsure sends no label', () => {
    const c = feedbackFromRecord(record({ verdict: { verdict: 'confirmed', labelId: 'calcite', labelName: 'Calcite', at: 1 } }), '1.0.0')!;
    expect(c.user_label).toBe('calcite');
    const u = feedbackFromRecord(record({ verdict: { verdict: 'unsure', labelId: 'x', labelName: null, at: 1 } }), '1.0.0')!;
    expect(u.user_label).toBeNull();
  });

  it('nothing to send without a verdict or for non-minerals', () => {
    expect(feedbackFromRecord(record({ verdict: null }), '1.0.0')).toBeNull();
    const r = record();
    r.result = { ...r.result, is_mineral: false, candidates: [] };
    expect(feedbackFromRecord(r, '1.0.0')).toBeNull();
  });
});

describe('settings', () => {
  it('accuracy sharing is OFF by default and on bad data', () => {
    expect(DEFAULT_SETTINGS.shareAccuracy).toBe(false);
    expect(parseSettings(null).shareAccuracy).toBe(false);
    expect(parseSettings('{bad').shareAccuracy).toBe(false);
    expect(parseSettings('{"shareAccuracy":"yes"}').shareAccuracy).toBe(false);
    expect(parseSettings('{"shareAccuracy":true}').shareAccuracy).toBe(true);
  });
  it('theme is light by default and only accepts known values', () => {
    expect(DEFAULT_SETTINGS.theme).toBe('light');
    expect(parseSettings(null).theme).toBe('light');
    expect(parseSettings('{"theme":"dark"}').theme).toBe('dark');
    expect(parseSettings('{"theme":"system"}').theme).toBe('system');
    expect(parseSettings('{"theme":"neon"}').theme).toBe('light');
  });
});
