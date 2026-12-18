import { describe, expect, it } from '@jest/globals';
import { createHistoryStore, memoryKV, MAX_RECORDS, newId, type HistoryRecord } from '../src/lib/history-core';
import { EMPTY_OBSERVATIONS } from '../src/lib/observations';
import { searchMinerals, getMineral } from '../src/lib/minerals';
import type { Mineral } from '../src/lib/types';

const m = (id: string, name_ko: string, name_en: string, aliases_ko: string[] = []): Mineral =>
  ({ id, name_ko, name_en, aliases_ko, formula: '' }) as unknown as Mineral;
const FIXTURE = [
  m('quartz', '석영', 'Quartz', ['수정']),
  m('magnetite', '자철석', 'Magnetite'),
  m('calcite', '방해석', 'Calcite'),
];

function rec(id: string, createdAt: number, name = '석영'): HistoryRecord {
  return {
    id,
    createdAt,
    thumbnails: [`file:///${id}.jpg`],
    observations: EMPTY_OBSERVATIONS,
    result: {
      is_mineral: true,
      summary: '',
      observed: [],
      candidates: [
        {
          id: 'quartz', name_ko: name, name_en: 'Quartz', formula: 'SiO2', probability: 70,
          mohs: '7', streak: '', luster: '', crystal_system: '', density: '', why: '',
          confirm_tests: [], look_alikes: [],
        },
      ],
      safety: '',
      retake_tips: [],
    },
  };
}

describe('history store', () => {
  it('추가·조회·최신순 정렬·삭제', async () => {
    const removed: string[] = [];
    const store = createHistoryStore(memoryKV(), (r) => {
      removed.push(r.id);
    });
    await store.add(rec('a', 1));
    await store.add(rec('b', 3, '방해석'));
    await store.add(rec('c', 2));
    const list = await store.list();
    expect(list.map((x) => x.id)).toEqual(['b', 'c', 'a']);
    expect(list[0]).toMatchObject({ title: '방해석', probability: 70, thumbnail: 'file:///b.jpg' });
    expect((await store.get('c'))?.createdAt).toBe(2);

    await store.remove('c');
    expect((await store.list()).map((x) => x.id)).toEqual(['b', 'a']);
    expect(await store.get('c')).toBeNull();
    expect(removed).toEqual(['c']);
  });

  it(`최대 ${MAX_RECORDS}개 유지, 오래된 것부터 삭제`, async () => {
    const kv = memoryKV();
    const removed: string[] = [];
    const store = createHistoryStore(kv, (r) => {
      removed.push(r.id);
    });
    for (let i = 0; i < MAX_RECORDS + 2; i++) await store.add(rec(`r${i}`, i));
    const list = await store.list();
    expect(list).toHaveLength(MAX_RECORDS);
    expect(removed).toEqual(['r0', 'r1']);
    expect(kv.data.has('history:rec:r0')).toBe(false);
  });

  it('깨진 인덱스는 빈 목록', async () => {
    const kv = memoryKV();
    await kv.setItem('history:index', '{not json');
    expect(await createHistoryStore(kv).list()).toEqual([]);
  });

  it('광물 아님 결과 요약', async () => {
    const store = createHistoryStore(memoryKV());
    const r = rec('x', 1);
    r.result = { ...r.result, is_mineral: false, candidates: [] };
    await store.add(r);
    expect((await store.list())[0]).toMatchObject({ isMineral: false, probability: null });
  });

  it('newId 는 고유', () => {
    expect(newId(1, 0.1)).not.toEqual(newId(1, 0.2));
  });
});

describe('minerals search', () => {
  it('한글·영문·별칭 검색', () => {
    expect(searchMinerals('석영', FIXTURE)[0].id).toBe('quartz');
    expect(searchMinerals('QUARTZ', FIXTURE)[0].id).toBe('quartz');
    expect(searchMinerals('수정', FIXTURE)[0].id).toBe('quartz');
    expect(searchMinerals('mag', FIXTURE)[0].id).toBe('magnetite');
    expect(searchMinerals('없는광물', FIXTURE)).toEqual([]);
    expect(searchMinerals('', FIXTURE).map((x) => x.name_ko)).toEqual(['방해석', '석영', '자철석']);
  });
  it('번들 데이터: id 조회는 대소문자 무시', () => {
    expect(getMineral('Calcite')?.name_ko).toBe('방해석');
    expect(getMineral(null)).toBeUndefined();
  });
});
