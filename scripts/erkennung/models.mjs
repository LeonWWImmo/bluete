/** Bildmodelle für die Erkennung. Sie laufen als ONNX im Browser. */
const HALF = [0.5, 0.5, 0.5];
export const MODELS = {
  'siglip2-b16': {
    id: 'onnx-community/siglip2-base-patch16-224-ONNX',
    kind: 'siglip',
    size: 224,
    mean: HALF,
    std: HALF,
  },
};
