import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import decodeJpeg from 'jpeg-js/lib/decoder';
import type { TfliteModel } from 'react-native-fast-tflite';

import { fieldPhotoUris, type HistoryRecord } from './history';
import { squareCrop, toHint, toInput, type PhotoHint } from './photo-hint-core';

export const PHOTO_HINT_AVAILABLE = true;

let model: Promise<TfliteModel> | null = null;

/**
 * Release builds on Android keep the model as an app resource, which has a name but no URL, and
 * fast-tflite only opens URLs. expo-asset copies it to a file first (no connection needed).
 */
async function openModel(): Promise<TfliteModel> {
  const { localUri } = await Asset.fromModule(require('../../assets/model/photo-hint.tflite')).downloadAsync();
  if (!localUri) throw new Error('Model file not found in the app');
  // Required here, not at the top: a problem with the native module must not stop the app from starting.
  const { loadTensorflowModel } = require('react-native-fast-tflite') as typeof import('react-native-fast-tflite');
  return loadTensorflowModel({ url: localUri }, []);
}

/** Loaded on first use and kept; the file ships with the app, so this works without signal. */
function loadModel(): Promise<TfliteModel> {
  model ??= openModel().catch((e) => {
    model = null;
    throw e;
  });
  return model;
}

async function readPixels(uri: string): Promise<Float32Array> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const { resize, crop } = squareCrop(original.width, original.height);
  const small = await ImageManipulator.manipulate(original).resize(resize).crop(crop).renderAsync();
  const saved = await small.saveAsync({ format: SaveFormat.JPEG, compress: 0.95 });
  const file = new File(saved.uri);
  try {
    const { data } = decodeJpeg(await file.bytes(), { useTArray: true, formatAsRGBA: false });
    return toInput(data);
  } finally {
    file.delete();
  }
}

/** Name the step that failed, so a screenshot is enough to find the cause. */
async function step<T>(name: string, work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (e) {
    throw new Error(`${name}: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** Look at the saved photos on the phone. Nothing is sent anywhere. */
export async function photoHint(rec: HistoryRecord): Promise<PhotoHint> {
  const uris = fieldPhotoUris(rec);
  if (!uris.length) throw new Error('No saved photos');
  const tflite = await step('Open model', loadModel());
  const outputs: Float32Array[] = [];
  for (const uri of uris) {
    const input = await step('Read photo', readPixels(uri));
    const [out] = await step('Run model', tflite.run([input.buffer as ArrayBuffer]));
    outputs.push(new Float32Array(out));
  }
  return toHint(outputs);
}
