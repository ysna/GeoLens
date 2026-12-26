import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { HistoryRecord } from '../src/lib/history-core';
import { HINT_CLASSES } from '../src/lib/photo-hint-core';

const mockLoad = jest.fn<(source: unknown, delegates: unknown[]) => Promise<unknown>>();
const mockDownload = jest.fn<() => Promise<{ localUri: string | null }>>();

jest.mock('react-native-fast-tflite', () => ({ loadTensorflowModel: (s: unknown, d: unknown[]) => mockLoad(s, d) }));
jest.mock('expo-asset', () => ({ Asset: { fromModule: () => ({ downloadAsync: () => mockDownload() }) } }));
jest.mock('../assets/model/photo-hint.tflite', () => 7, { virtual: true });
jest.mock('../src/lib/history', () => ({ fieldPhotoUris: () => ['file:///a.jpg'] }));
jest.mock('expo-file-system', () => ({ File: class { bytes = async () => new Uint8Array(1); delete() {} } }));
jest.mock('jpeg-js/lib/decoder', () => () => ({ data: new Uint8Array(224 * 224 * 3) }));
jest.mock('expo-image-manipulator', () => {
  const image = { width: 400, height: 300, saveAsync: async () => ({ uri: 'file:///s.jpg' }) };
  const ctx: Record<string, unknown> = { renderAsync: async () => image };
  ctx.resize = () => ctx;
  ctx.crop = () => ctx;
  return { SaveFormat: { JPEG: 'jpeg' }, ImageManipulator: { manipulate: () => ctx } };
});

const record = {} as HistoryRecord;
const run = () => (require('../src/lib/photo-hint') as typeof import('../src/lib/photo-hint')).photoHint(record);

describe('photo hint on the phone', () => {
  beforeEach(() => {
    jest.resetModules();
    mockLoad.mockReset();
    mockDownload.mockReset().mockResolvedValue({ localUri: 'file:///cache/model.tflite' });
  });

  it('opens the model from a file, not from an Android resource name', async () => {
    const scores = Float32Array.from(HINT_CLASSES, (id) => (id === 'quartz' ? 9 : 0));
    mockLoad.mockResolvedValue({ run: async () => [scores.buffer] });
    expect((await run())[0].id).toBe('quartz');
    expect(mockLoad).toHaveBeenCalledWith({ url: 'file:///cache/model.tflite' }, []);
  });

  it('names the step that failed', async () => {
    mockLoad.mockRejectedValue(new Error('no protocol'));
    await expect(run()).rejects.toThrow('Open model: no protocol');
  });
});
