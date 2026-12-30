import { prepareZXingModule, readBarcodes, type ReaderOptions } from 'zxing-wasm/reader';
import { extractProductCode } from '../domain/productCode';
import { assetUrl } from './assets';
import { renderPass, SHARP_PASSES, type Pass } from './codeImage';

prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) =>
      path.endsWith('.wasm') ? assetUrl('wasm/zxing_reader.wasm') : prefix + path,
  },
});

const OPTIONS: ReaderOptions = {
  formats: ['EAN-13', 'EAN-8', 'UPC-A', 'UPC-E', 'QRCode', 'DataMatrix'],
  tryHarder: true,
  tryRotate: true,
  tryInvert: true,
};
const WHOLE: Pass = { share: 1, scale: 1, radius: 0, amount: 0 };

/** Diesen Lesungen darf man einzeln trauen, das Bild ist unverändert. */
const PHOTO_CLEAR: readonly Pass[] = [WHOLE, { ...WHOLE, share: 0.5, scale: 2 }];
/** Gedreht oder geschärft kann selten eine falsche Nummer entstehen, zwei müssen übereinstimmen. */
const PHOTO_ALTERED: readonly Pass[] = [
  ...[-20, -35, -50, -65, 20, 35, 50, 65].map((angle) => ({ ...WHOLE, angle })),
  ...[1, 0.6, 0.35].flatMap((share) => SHARP_PASSES.map((pass) => ({ ...pass, share }))),
];

/** Produktnummer oder, bei einem fremden QR-Code, dessen Inhalt. */
export type CodeResult = { state: 'product'; code: string } | { state: 'other'; text: string };

function toResult(texts: readonly string[]): CodeResult | null {
  for (const text of texts) {
    const code = extractProductCode(text);
    if (code) return { state: 'product', code };
  }
  const [text] = texts.filter((value) => !/^\d*$/.test(value));
  return text ? { state: 'other', text } : null;
}

/** Der eingebaute Leser von Chrome auf Android ist schneller und kommt mit Unschärfe gut zurecht. */
interface NativeDetector {
  detect(source: HTMLVideoElement | ImageBitmap): Promise<{ rawValue: string }[]>;
}
interface NativeDetectorClass {
  new (options: { formats: string[] }): NativeDetector;
  getSupportedFormats(): Promise<string[]>;
}
const NATIVE_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'qr_code', 'data_matrix'];

async function createNativeDetector(): Promise<NativeDetector | null> {
  const Detector = (globalThis as { BarcodeDetector?: NativeDetectorClass }).BarcodeDetector;
  if (!Detector) return null;
  try {
    const supported = await Detector.getSupportedFormats();
    const formats = NATIVE_FORMATS.filter((format) => supported.includes(format));
    return formats.includes('ean_13') ? new Detector({ formats }) : null;
  } catch {
    return null;
  }
}
let nativeDetector: Promise<NativeDetector | null> | undefined;

async function readNative(source: HTMLVideoElement | ImageBitmap): Promise<CodeResult | null> {
  nativeDetector ??= createNativeDetector();
  const detector = await nativeDetector;
  if (!detector) return null;
  const found = await detector.detect(source).catch(() => []);
  return toResult(found.map(({ rawValue }) => rawValue));
}

async function readPass(
  source: HTMLVideoElement | ImageBitmap,
  pass: Pass,
): Promise<CodeResult | null> {
  const image = renderPass(source, pass);
  if (!image) return null;
  return toResult((await readBarcodes(image, OPTIONS)).map(({ text }) => text));
}

const isSame = (a: CodeResult | null, b: CodeResult | null) =>
  a?.state === 'product' && b?.state === 'product' && a.code === b.code;

/** Leicht andere Fassungen eines Ausschnitts. Ein Lesefehler wiederholt sich darin nicht. */
const variantsOf = (pass: Pass): Pass[] =>
  [
    [0.87, 3],
    [1.12, -3],
    [0.94, -5],
  ].map(([factor, turn]) => ({
    ...pass,
    scale: pass.scale * factor,
    angle: (pass.angle ?? 0) + turn,
  }));

/**
 * Liest fortlaufend aus dem Livebild. Jeder Aufruf prüft das ganze Bild und abwechselnd einen
 * geschärften Ausschnitt. Schärfen kann selten eine falsche Nummer ergeben, darum zählt sie erst,
 * wenn eine andere Fassung sie bestätigt.
 */
export function createLiveReader() {
  let round = 0;
  return async (video: HTMLVideoElement): Promise<CodeResult | null> => {
    const clear = (await readNative(video)) ?? (await readPass(video, WHOLE));
    if (clear) return clear;
    const pass = SHARP_PASSES[round % SHARP_PASSES.length];
    round += 1;
    const sharpened = await readPass(video, pass);
    if (sharpened?.state !== 'product') return null;
    for (const variant of variantsOf(pass)) {
      if (isSame(sharpened, await readPass(video, variant))) return sharpened;
    }
    return null;
  };
}

/** Liest ein Foto. Das darf etwas länger dauern als ein Livebild. */
export async function readCodeFromPhoto(photo: Blob): Promise<CodeResult | null> {
  const bitmap = await createImageBitmap(photo, { imageOrientation: 'from-image' });
  try {
    const native = await readNative(bitmap);
    if (native) return native;
    for (const pass of PHOTO_CLEAR) {
      const clear = await readPass(bitmap, pass);
      if (clear) return clear;
    }
    const found: CodeResult[] = [];
    for (const pass of PHOTO_ALTERED) {
      const result = await readPass(bitmap, pass);
      if (result?.state !== 'product') continue;
      if (found.some((other) => isSame(other, result))) return result;
      found.push(result);
    }
    return null;
  } finally {
    bitmap.close();
  }
}
