import { describe, expect, it } from '@jest/globals';

import { memoryKV } from '../src/lib/history-core';
import { normalizeIdentifyResult } from '../src/lib/normalize';
import {
  buildBackup,
  createStudyStore,
  finalFrom,
  mergeStudy,
  migrateStudy,
  migrateTrial,
  nextSpecimenCode,
  parseBackup,
  photosOnlyFrom,
  STUDY_SCHEMA,
  StudySchemaError,
  type StudyData,
  type StudySpecimen,
  type Trial,
  type TrialTop,
} from '../src/lib/study-core';
import {
  analyzeStudy,
  csvField,
  CSV_COLUMNS,
  isMatch,
  mcnemarExact,
  summaryText,
  trialsToCsv,
  wilson,
} from '../src/lib/study-stats';

const spec = (id: string, trueId: string | null, trueName: string, code = id.toUpperCase()): StudySpecimen => ({
  id, code, trueId, trueName, source: '', notes: '', createdAt: 1, updatedAt: 1,
});
const top = (...ids: string[]): TrialTop[] => ids.map((id, i) => ({ id, name: id[0].toUpperCase() + id.slice(1), probability: 60 - i * 20 }));

let seq = 0;
function trial(specimenId: string, photo: string[], final: string[] | null, patch: Partial<Trial> = {}): Trial {
  seq++;
  return {
    v: 1,
    id: `t${seq}`,
    specimenId,
    createdAt: 1_700_000_000_000 + seq * 1000,
    finishedAt: final ? 1_700_000_000_000 + seq * 1000 + 500 : null,
    conditions: { angle: 'top', lighting: 'daylight', background: 'plain', nPhotos: 1 },
    thumbnails: [],
    photosOnly: { isMineral: true, top: top(...photo), confidence: 'medium', photoAgreement: 'single' },
    final: final ? { isMineral: true, top: top(...final), confidence: 'high', tests: [], identifyCalls: 1 } : null,
    appVersion: '1.0.0',
    modelNote: '',
    ...patch,
  };
}

describe('wilson', () => {
  it('matches known values', () => {
    const ci = wilson(8, 10)!;
    expect(ci.low).toBeCloseTo(0.490, 3);
    expect(ci.high).toBeCloseTo(0.943, 3);
    const z = wilson(0, 10)!;
    expect(z.low).toBe(0);
    expect(z.high).toBeCloseTo(0.2775, 3);
    const all = wilson(10, 10)!;
    expect(all.high).toBe(1);
    expect(all.low).toBeCloseTo(0.7225, 3);
  });
  it('is null for n = 0 or invalid input', () => {
    expect(wilson(0, 0)).toBeNull();
    expect(wilson(5, 3)).toBeNull();
  });
});

describe('mcnemarExact', () => {
  it('matches the exact binomial two-sided p', () => {
    expect(mcnemarExact(1, 6)).toBeCloseTo(0.125, 10);
    expect(mcnemarExact(6, 1)).toBeCloseTo(0.125, 10);
    expect(mcnemarExact(0, 0)).toBe(1);
    expect(mcnemarExact(3, 3)).toBe(1);
    expect(mcnemarExact(0, 10)).toBeCloseTo(2 / 1024, 10);
    // b=2, c=12: 2 * (1 + 14 + 91) / 2^14
    expect(mcnemarExact(2, 12)).toBeCloseTo((2 * 106) / 16384, 10);
  });
});

describe('isMatch', () => {
  it('matches by id, or by name for "other" specimens', () => {
    expect(isMatch(spec('a', 'calcite', 'Calcite'), { id: 'calcite', name: 'Calcite', probability: 1 })).toBe(true);
    expect(isMatch(spec('a', 'calcite', 'Calcite'), { id: 'quartz', name: 'Calcite', probability: 1 })).toBe(false);
    expect(isMatch(spec('a', null, 'Smoky Quartz'), { id: null, name: 'smoky quartz', probability: 1 })).toBe(true);
    expect(isMatch(spec('a', null, 'Slag'), { id: 'slag', name: 'Furnace slag', probability: 1 })).toBe(true);
    expect(isMatch(spec('a', 'calcite', 'Calcite'), undefined)).toBe(false);
  });
});

describe('analyzeStudy', () => {
  const specimens = [spec('s1', 'calcite', 'Calcite'), spec('s2', 'quartz', 'Quartz'), spec('s3', 'pyrite', 'Pyrite')];
  const trials = [
    trial('s1', ['quartz', 'calcite'], ['calcite', 'quartz']), // photo top1 wrong, top3 right; final right (c)
    trial('s1', ['calcite'], ['calcite']), // both right (a)
    trial('s1', ['quartz', 'halite'], ['quartz', 'halite'], { conditions: { angle: 'side', lighting: 'flash', background: 'cluttered', nPhotos: 2 } }), // both wrong (d)
    trial('s2', ['quartz'], ['calcite']), // photo right, final wrong (b)
    trial('s2', ['quartz'], ['quartz']), // a
    trial('s3', ['pyrite'], null), // unfinished: excluded
  ];
  const data: StudyData = { schema: STUDY_SCHEMA, specimens, trials, modelNote: 'm1' };
  const an = analyzeStudy(data);

  it('counts trials and specimens (finished only)', () => {
    expect(an.nTrials).toBe(5);
    expect(an.nSpecimens).toBe(2);
    expect(an.nUnfinished).toBe(1);
  });
  it('computes top-1 / top-3 with Wilson intervals', () => {
    expect(an.photo.top1).toMatchObject({ k: 3, n: 5 });
    expect(an.photo.top3).toMatchObject({ k: 4, n: 5 });
    expect(an.final.top1).toMatchObject({ k: 3, n: 5 });
    expect(an.final.top3.k).toBe(3);
    expect(an.photo.top1.ci!.low).toBeCloseTo(wilson(3, 5)!.low, 10);
  });
  it('builds the paired table for McNemar', () => {
    expect(an.mcnemar).toMatchObject({ a: 2, b: 1, c: 1, d: 1 });
    expect(an.mcnemar.p).toBe(1);
  });
  it('specimen-level majority', () => {
    // s1: photo 1/3 (no), final 2/3 (yes); s2: photo 2/2 (yes), final 1/2 (tie -> no)
    expect(an.specimenLevel.photo).toMatchObject({ k: 1, n: 2 });
    expect(an.specimenLevel.final).toMatchObject({ k: 1, n: 2 });
  });
  it('calibration and conditions', () => {
    expect(an.calibration.photo).toHaveLength(1);
    expect(an.calibration.photo[0]).toMatchObject({ level: 'medium', n: 5, meanTopProbability: 60 });
    expect(an.byLighting.map((r) => [r.level, r.n])).toEqual([['daylight', 4], ['flash', 1]]);
    expect(an.byAngle.find((r) => r.level === 'side')!.photoTop1.k).toBe(0);
  });
  it('most confused pairs', () => {
    expect(an.confusedPairs.photo[0]).toEqual({ trueName: 'Calcite', predicted: 'Quartz', count: 2 });
    expect(an.confusedPairs.final).toEqual(
      expect.arrayContaining([
        { trueName: 'Calcite', predicted: 'Quartz', count: 1 },
        { trueName: 'Quartz', predicted: 'Calcite', count: 1 },
      ])
    );
    expect(an.confusion[0]).toMatchObject({ trueName: 'Calcite', n: 3 });
  });
  it('summary text includes the key numbers and the caveat', () => {
    const t = summaryText(an, { appVersion: '1.0.0', modelNote: 'm1', now: 0 });
    expect(t).toContain('Photos only  top-1: 3/5 = 60.0%');
    expect(t).toContain('b=1, c=1');
    expect(t).toContain('Caveat:');
  });
  it('handles an empty study', () => {
    const e = analyzeStudy({ schema: STUDY_SCHEMA, specimens: [], trials: [], modelNote: '' });
    expect(e.nTrials).toBe(0);
    expect(e.photo.top1.p).toBeNull();
    expect(e.mcnemar.p).toBe(1);
  });
});

describe('CSV', () => {
  it('escapes fields', () => {
    expect(csvField('plain')).toBe('plain');
    expect(csvField('a,b')).toBe('"a,b"');
    expect(csvField('say "hi"')).toBe('"say ""hi"""');
    expect(csvField('line1\nline2')).toBe('"line1\nline2"');
    expect(csvField(' padded')).toBe('" padded"');
    expect(csvField('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvField('+1,2')).toBe('"\'+1,2"');
    expect(csvField(42)).toBe('42');
    expect(csvField(null)).toBe('');
  });
  it('writes one row per trial with the documented columns', () => {
    const specimens = [spec('s1', 'calcite', 'Calcite, "Iceland spar"', 'S01'), spec('s2', null, 'Slag', 'S02')];
    const t1 = trial('s1', ['quartz', 'calcite', 'halite'], ['calcite'], {
      final: {
        isMineral: true,
        top: top('calcite'),
        confidence: 'high',
        tests: [{ test: 'acid', question: 'Vinegar?', answer: 'Fizzes strongly' }, { test: 'hardness', question: 'q', answer: 'a' }],
        identifyCalls: 3,
      },
      modelNote: 'server, v2',
    });
    const t2 = trial('s2', ['basalt'], null);
    const csv = trialsToCsv({ schema: STUDY_SCHEMA, specimens, trials: [t2, t1], modelNote: '' });
    const lines = csv.trimEnd().split('\r\n');
    expect(lines[0]).toBe(CSV_COLUMNS.join(','));
    expect(lines).toHaveLength(3);
    // sorted by time: t1 was created first
    const row = lines[1];
    expect(row.startsWith(`${t1.id},`)).toBe(true);
    expect(row).toContain(',S01,calcite,"Calcite, ""Iceland spar""",top,daylight,plain,1,quartz,calcite,halite,60,40,20,medium,single,acid;hardness,2,calcite,,,60,,,high,0,1,1,1,1.0.0,"server, v2",1,3,');
    expect(lines[2]).toContain(',S02,other,Slag,');
    expect(lines[2]).toMatch(/,0,0,,,1\.0\.0,,0,,$/);
  });
});

describe('study schema / migration', () => {
  it('lifts a pre-release (unversioned) trial into v1', () => {
    const t = migrateTrial({
      id: 'x',
      specimenId: 's1',
      createdAt: 5,
      angle: 'side',
      lighting: 'neon', // unknown -> first option
      photoTop: ['quartz', 'calcite'],
      finalTop: ['calcite'],
      tests: [{ test: 'acid', answer: 'Fizzes strongly' }, { bad: true }],
    })!;
    expect(t.v).toBe(1);
    expect(t.conditions).toEqual({ angle: 'side', lighting: 'daylight', background: 'plain', nPhotos: 1 });
    expect(t.photosOnly.top.map((x) => x.id)).toEqual(['quartz', 'calcite']);
    expect(t.final!.top[0].id).toBe('calcite');
    expect(t.final!.tests).toEqual([{ test: 'acid', question: '', answer: 'Fizzes strongly' }]);
    expect(t.final!.identifyCalls).toBe(2);
    expect(t.finishedAt).toBe(5);
  });
  it('keeps a v1 trial unchanged and refuses newer trial versions', () => {
    const t = trial('s1', ['quartz'], ['quartz']);
    expect(migrateTrial(JSON.parse(JSON.stringify(t)))).toEqual(t);
    expect(migrateTrial({ ...t, v: 2 })).toBeNull();
    expect(migrateTrial({ id: 'no-specimen' })).toBeNull();
  });
  it('drops bad records and orphan trials; refuses a newer schema', () => {
    const d = migrateStudy({
      schema: 1,
      specimens: [spec('s1', 'quartz', 'Quartz'), { id: 'bad' }],
      trials: [trial('s1', ['quartz'], null), trial('missing', ['quartz'], null), 'junk'],
    });
    expect(d.specimens).toHaveLength(1);
    expect(d.trials).toHaveLength(1);
    expect(() => migrateStudy({ schema: 99 })).toThrow(StudySchemaError);
    expect(migrateStudy(null)).toEqual({ schema: 1, specimens: [], trials: [], modelNote: '' });
  });
  it('round-trips a backup (without thumbnails) and merges by id', () => {
    const t = trial('s1', ['quartz'], ['quartz'], { thumbnails: ['file:///a.jpg'] });
    const data: StudyData = { schema: 1, specimens: [spec('s1', 'quartz', 'Quartz')], trials: [t], modelNote: 'n' };
    const back = parseBackup(buildBackup(data, 0));
    expect(back.trials[0].thumbnails).toEqual([]);
    expect(back.specimens).toEqual(data.specimens);
    const merged = mergeStudy(data, back);
    expect(merged.trials).toHaveLength(1);
    expect(merged.trials[0].thumbnails).toEqual(['file:///a.jpg']); // keeps local thumbnails
    expect(() => parseBackup('{"kind":"other"}')).toThrow(StudySchemaError);
    expect(() => parseBackup('not json')).toThrow(StudySchemaError);
  });
  it('store: CRUD, cascade delete, persistence', async () => {
    const kv = memoryKV();
    const removed: string[] = [];
    const store = createStudyStore(kv, (t) => {
      removed.push(t.id);
    });
    await store.putSpecimen(spec('s1', 'quartz', 'Quartz'));
    await store.putTrial(trial('s1', ['quartz'], null, { id: 'tA' }));
    const r = normalizeIdentifyResult({ confidence: 'high', candidates: [{ id: 'quartz', name: 'Quartz', probability: 90 }] });
    await store.updateTrial('tA', (x) => ({ ...x, final: finalFrom(r, [], 1), finishedAt: 9 }));
    const reloaded = await createStudyStore(kv).load();
    expect(reloaded.trials[0].final!.top[0].id).toBe('quartz');
    await store.removeSpecimen('s1');
    expect((await store.load()).trials).toHaveLength(0);
    expect(removed).toEqual(['tA']);
  });
  it('photosOnlyFrom never includes anything but the result', () => {
    const r = normalizeIdentifyResult({ is_mineral: false, candidates: [{ name: 'Glass', probability: 50 }] });
    expect(photosOnlyFrom(r)).toEqual({ isMineral: false, top: [], confidence: 'low', photoAgreement: null });
  });
  it('next specimen code', () => {
    expect(nextSpecimenCode([])).toBe('S01');
    expect(nextSpecimenCode([spec('a', null, 'x', 'S09'), spec('b', null, 'x', 'misc')])).toBe('S10');
  });
});
