import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { join } from 'path';

import { bestFieldTest, EMPTY_LOOK, fieldMatches } from '../src/lib/field-match';
import { migrateRecord, newPending, WAITING_RESULT } from '../src/lib/history-core';
import { MINERALS } from '../src/lib/minerals';
import { EMPTY_OBSERVATIONS, HARDNESS_OPTIONS } from '../src/lib/observations';
import {
  HINT_ACCURACY,
  HINT_CLASSES,
  HINT_COUNT,
  HINT_LIMITS,
  HINT_SIZE,
  hintedMinerals,
  hintHazards,
  hintUnsure,
  squareCrop,
  toHint,
  toInput,
} from '../src/lib/photo-hint-core';
import { isDustHazard } from '../src/lib/safety';

const logits = (scores: Record<string, number>) => HINT_CLASSES.map((id) => scores[id] ?? 0);
const NO_ANSWERS = fieldMatches(EMPTY_OBSERVATIONS, EMPTY_LOOK);

describe('photo hint', () => {
  it('only names minerals the app has a page for', () => {
    const known = new Set(MINERALS.map((m) => m.id));
    expect(HINT_CLASSES.filter((id) => !known.has(id))).toEqual([]);
    expect(new Set(HINT_CLASSES).size).toBe(HINT_CLASSES.length);
  });

  it('ships a model whose weights are inside the file, as Android needs', () => {
    const b = readFileSync(join(__dirname, '../assets/model/photo-hint.tflite'));
    expect(b.toString('latin1', 4, 8)).toBe('TFL3');
    // Minimal flatbuffer walk: Model.buffers is field 4; Buffer.offset is field 1 (0 = data is inside).
    const field = (table: number, n: number) => {
      const vtable = table - b.readInt32LE(table);
      const at = 4 + 2 * n;
      const rel = at < b.readUInt16LE(vtable) ? b.readUInt16LE(vtable + at) : 0;
      return rel ? table + rel : 0;
    };
    const at = field(b.readUInt32LE(0), 4);
    const vector = at + b.readUInt32LE(at);
    const outside = Array.from({ length: b.readUInt32LE(vector) }, (_, i) => {
      const slot = vector + 4 + 4 * i;
      const offset = field(slot + b.readUInt32LE(slot), 1);
      return offset ? Number(b.readBigUInt64LE(offset)) : 0;
    }).filter((o) => o > 0);
    expect(outside).toEqual([]);
  });

  it('states the measured accuracy in its limits', () => {
    expect(HINT_LIMITS[0]).toContain(`${Math.round(HINT_ACCURACY.top1 * 100)}%`);
    expect(HINT_LIMITS[0]).toContain(`${Math.round(HINT_ACCURACY.top5 * 100)}%`);
    expect(HINT_LIMITS[2]).toContain(String(HINT_CLASSES.length));
  });

  it('crops the middle square at the model size', () => {
    const wide = squareCrop(4000, 3000);
    expect(wide.resize).toEqual({ width: 299, height: 224 });
    expect(wide.crop).toEqual({ originX: 37, originY: 0, width: HINT_SIZE, height: HINT_SIZE });
    const tall = squareCrop(100, 333);
    expect(tall.resize.width).toBe(HINT_SIZE);
    expect(tall.crop.originY + HINT_SIZE).toBeLessThanOrEqual(tall.resize.height);
  });

  it('refuses pixels or outputs of the wrong size', () => {
    expect(() => toInput(new Uint8Array(10))).toThrow();
    expect(() => toHint([[1, 2]])).toThrow();
    expect(() => toHint([])).toThrow();
  });

  it('averages the photos of one specimen', () => {
    const hint = toHint([logits({ quartz: 9 }), logits({ quartz: 4, calcite: 7 })]);
    expect(hint.slice(0, 2).map((h) => h.id)).toEqual(['quartz', 'calcite']);
    expect(hint.reduce((a, h) => a + h.p, 0)).toBeCloseTo(1, 1);
  });

  it('says so when nothing stands out', () => {
    expect(hintUnsure(toHint([logits({})]))).toBe(true);
    expect(hintUnsure(toHint([logits({ quartz: 9 })]))).toBe(false);
  });

  it('leaves out minerals the tests rule out', () => {
    const hint = toHint([logits({ calcite: 9, quartz: 8 })]);
    const before = hintedMinerals(hint, NO_ANSWERS);
    expect(before).toHaveLength(HINT_COUNT);
    expect(before[0].id).toBe('calcite');

    const hard = { ...EMPTY_OBSERVATIONS, hardness: HARDNESS_OPTIONS[HARDNESS_OPTIONS.length - 1] };
    const after = hintedMinerals(hint, fieldMatches(hard, EMPTY_LOOK)).map((m) => m.id);
    expect(after[0]).toBe('quartz');
    expect(after).not.toContain('calcite');
  });

  it('suggests no dust-making test when a leading guess is a dust hazard', () => {
    const risky = MINERALS.find((m) => isDustHazard(m) && HINT_CLASSES.includes(m.id))!;
    const minerals = hintedMinerals(toHint([logits({ [risky.id]: 9 })]), NO_ANSWERS);
    expect(hintHazards(minerals)).toContainEqual(risky);

    // Whatever is already answered, no scratch, streak or acid step comes up.
    const look = { ...EMPTY_LOOK, luster: 'Glassy' };
    const next = bestFieldTest(EMPTY_OBSERVATIONS, look, MINERALS, hintHazards(minerals));
    expect(['streak', 'hardness', 'acid']).not.toContain(next);
  });

  it('keeps a saved hint with the waiting specimen and drops a broken one', () => {
    const base = {
      v: 2, id: 'a', createdAt: 1, updatedAt: 1, thumbnails: [], observations: EMPTY_OBSERVATIONS, tests: [],
      photosOnlyTop: null, result: WAITING_RESULT, verdict: null, feedbackSent: false,
    };
    const hint = [{ id: 'quartz', p: 0.4 }];
    expect(migrateRecord({ ...base, pending: { ...newPending(), hint } })?.pending?.hint).toEqual(hint);
    expect(migrateRecord({ ...base, pending: { ...newPending(), hint: 'x' } })?.pending?.hint).toBeUndefined();
  });
});
