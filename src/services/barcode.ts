import { BarcodeDetector, prepareZXingModule } from 'barcode-detector/ponyfill';

prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) =>
      path.endsWith('.wasm') ? '/wasm/zxing_reader.wasm' : prefix + path,
  },
});

const detector = new BarcodeDetector({
  formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'qr_code'],
});

/** Moderne QR-Codes auf Verpackungen (GS1 Digital Link) enthalten die Nummer in der Adresse. */
export function extractProductCode(text: string): string | null {
  if (/^\d{8,14}$/.test(text)) return text;
  return text.match(/\/01\/(\d{8,14})(?:[/?#]|$)/)?.[1].replace(/^0(?=\d{13}$)/, '') ?? null;
}

export async function detectProductCode(source: ImageBitmapSource): Promise<string | null> {
  for (const { rawValue } of await detector.detect(source)) {
    const code = extractProductCode(rawValue);
    if (code) return code;
  }
  return null;
}
