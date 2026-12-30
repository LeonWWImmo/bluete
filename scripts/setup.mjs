/**
 * Einmalig nach `npm install` ausführen: lädt das Bildmodell der Fotoerkennung und legt die
 * WebAssembly-Dateien bereit. Beides ist zu gross für Git.
 */
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const MODEL = {
  url: 'https://huggingface.co/onnx-community/siglip2-base-patch16-224-ONNX/resolve/main/onnx/vision_model_q4.onnx',
  target: 'public/models/siglip2-b16.onnx',
  sha256: '03e61be280fb24114facd87a1e1e6b2b654aad49845686da2f930c72740914aa',
};

const WASM_FILES = [
  'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm',
  'node_modules/zxing-wasm/dist/reader/zxing_reader.wasm',
];

const checksum = (buffer) => createHash('sha256').update(buffer).digest('hex');

async function installModel() {
  const existing = await readFile(MODEL.target).catch(() => null);
  if (existing && checksum(existing) === MODEL.sha256) {
    console.log('Bildmodell ist schon da.');
    return;
  }
  console.log('Lade Bildmodell (63 MB) …');
  const response = await fetch(MODEL.url);
  if (!response.ok) throw new Error(`Download fehlgeschlagen: HTTP ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  const actual = checksum(buffer);
  if (actual !== MODEL.sha256) throw new Error(`Prüfsumme stimmt nicht: ${actual}`);
  await writeFile(MODEL.target, buffer);
}

await mkdir('public/models', { recursive: true });
await mkdir('public/wasm', { recursive: true });
for (const file of WASM_FILES) await copyFile(file, `public/wasm/${file.split('/').pop()}`);
await installModel();
console.log('Fertig. Starte die App mit: npm run dev');
