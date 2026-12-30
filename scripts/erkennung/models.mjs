/** Bildmodelle, die verglichen werden. Alle laufen als ONNX im Browser. */
const HALF = [0.5, 0.5, 0.5];
const CLIP = {
  mean: [0.48145466, 0.4578275, 0.40821073],
  std: [0.26862954, 0.26130258, 0.27577711],
};
export const MODELS = {
  'clip-b32': { id: 'Xenova/clip-vit-base-patch32', kind: 'clip', size: 224, ...CLIP },
  'siglip2-b16': {
    id: 'onnx-community/siglip2-base-patch16-224-ONNX',
    kind: 'siglip',
    size: 224,
    mean: HALF,
    std: HALF,
  },
  'siglip2-b32': {
    id: 'onnx-community/siglip2-base-patch32-256-ONNX',
    kind: 'siglip',
    size: 256,
    mean: HALF,
    std: HALF,
  },
};
