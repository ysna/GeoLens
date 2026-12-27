# Offline photo hint: the on-device model

`app/assets/model/photo-hint.tflite` guesses a mineral from a photo on the phone, with no connection.
It is a hint, not an identification. The app states its measured accuracy before the first use and
next to every answer, and it leaves out minerals that the user's own tests rule out.

## How well it does

Measured on the shipped 8-bit model file with the app's own crop and size steps, one photo at a time:

| Photos the model had not seen | Number | First guess right | Right mineral in top five |
| --- | --- | --- | --- |
| **Smithsonian museum photos (another source)** | 2,935 | **42%** (95% CI 41–44%) | **67%** (66–69%) |
| Lavinsky photos held out of training (same source) | 2,174 | 68% (67–70%) | 89% (88–90%) |

- Averaged per mineral instead of per photo, the museum result is lower: 34% first guess, 58% top five.
  Common ore minerals such as galena make up a large part of the museum photos.
- If the user's shine and hardness answers are both correct, the museum result rises to 56% first guess and
  83% top five. This is a calculation from the app's own reference data, not a test with real users.
- When the model's top score is below 0.2, its first guess was right for 18% of museum photos. The app then
  says that nothing stood out.

The museum photos come from a different source than the training photos, so that row is the one the app
quotes. Neither set contains rough finds photographed in the field, where it will do worse.

## Limits

- It can answer 106 of the 146 minerals in GeoLens. The rest had fewer than 10 usable photos.
- It always answers with a mineral. It does not know ordinary rocks, glass, slag or concrete.
- Most asbestos and radioactive minerals had few photos or none. It can miss them, and it must never
  be used to decide that a specimen is safe.
- Rare classes were trained on as few as 8 photos.

## How it was made

- Base model: [DINOv2](https://github.com/facebookresearch/dinov2) ViT-S/14 by Meta AI, Apache License 2.0
  (weights through [timm](https://github.com/huggingface/pytorch-image-models)).
- Fine-tuned at 224 × 224 px on 8,531 photos, at most 350 per mineral. Photos of the same specimen stay on
  the same side of the training / test split.
- Converted to TensorFlow Lite with 8-bit weights and float math ("weight only"). Two settings matter on
  Android, where the app uses the LiteRT 1.4.0 C API without XNNPACK: the weights must be stored inside the
  flatbuffer (buffers with an outside offset fail with "Input tensor lacks data"), and "dynamic range"
  quantization gives wrong answers on ARM. Check a new model file against that Android library, not only
  against desktop Python.
  Input: 1 × 224 × 224 × 3 RGB floats, 0–255. Output: one
  score per mineral, in the order listed in `app/assets/model/photo-model.json`.

## Photos

- Training: mineral photos by **Rob Lavinsky, iRocks.com**, licensed
  [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) on
  [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Images_from_Robert_Lavinsky). The license and author of
  each file name were looked up on Commons in December 2026; 11 of the 10,705 training and held-out photos were
  no longer listed there under their file name. Photos were resized for training
  and are not in this repository, apart from the few credited in [PHOTO_CREDITS.md](PHOTO_CREDITS.md).
- Testing only: National Museum of Natural History mineral photos,
  [Smithsonian Open Access](https://www.si.edu/openaccess), CC0. Cut gems were left out.

The model file is shared under CC BY-SA 3.0, the license of the photos it learned from. The app's code
stays under the MIT license.
