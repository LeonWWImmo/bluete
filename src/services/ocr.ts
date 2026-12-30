import type { TextLine } from '../domain/recipeText';
import { assetUrl } from './assets';

/** Rezepte auf Pinterest sind oft englisch. */
const LANGUAGES = ['deu', 'eng'];
/** Kleine Schrift liest die Erkennung schlecht, sehr grosse Bilder dauern nur länger. */
const MIN_WIDTH = 1400;
const MAX_PIXELS = 9_000_000;

/** Bringt ein Bild auf eine gut lesbare Grösse und in Graustufen. */
async function prepare(source: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
  const wanted = Math.max(1, MIN_WIDTH / bitmap.width);
  const scale = Math.min(wanted, Math.sqrt(MAX_PIXELS / (bitmap.width * bitmap.height)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Bild konnte nicht gelesen werden');
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < image.data.length; i += 4) {
    const [red, green, blue] = image.data.subarray(i, i + 3);
    image.data.fill(0.299 * red + 0.587 * green + 0.114 * blue, i, i + 3);
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

/** Darunter ist es meist Muster aus einem Foto, kein Text. */
const MIN_CONFIDENCE = 45;

/**
 * Liest den Text aus Bildern, ganz auf dem Gerät. Beim ersten Mal lädt die Erkennung einmalig
 * rund 8 MB. `onProgress` erhält Werte von 0 bis 1.
 */
export async function readText(
  images: readonly Blob[],
  onProgress: (share: number) => void,
): Promise<TextLine[]> {
  const { createWorker, OEM } = await import('tesseract.js');
  let done = 0;
  const worker = await createWorker(LANGUAGES, OEM.LSTM_ONLY, {
    workerPath: assetUrl('ocr/worker.min.js'),
    corePath: assetUrl('ocr/tesseract-core-simd-lstm.wasm.js'),
    langPath: assetUrl('ocr'),
    // Eine eigene Adresse, damit der Service Worker die Dateien für später behält.
    workerBlobURL: false,
    logger: ({ status, progress }) => {
      if (status === 'recognizing text') onProgress((done + progress) / images.length);
    },
  });
  try {
    const lines: TextLine[] = [];
    for (const image of images) {
      const { data } = await worker.recognize(await prepare(image), {}, { blocks: true });
      for (const { paragraphs } of data.blocks ?? []) {
        for (const line of paragraphs.flatMap((paragraph) => paragraph.lines)) {
          if (line.confidence < MIN_CONFIDENCE) continue;
          lines.push({ text: line.text.trim(), height: line.bbox.y1 - line.bbox.y0 });
        }
      }
      done += 1;
    }
    return lines;
  } finally {
    await worker.terminate();
  }
}
