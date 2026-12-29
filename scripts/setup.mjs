/**
 * Einmalig nach `npm install` ausführen: lädt das Offline-Modell und legt die
 * WebAssembly-Dateien bereit. Beides ist zu gross für Git.
 */
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const MODEL = {
  url: 'https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/onnx/vision_model_quantized.onnx',
  target: 'public/models/clip-vit-b32.onnx',
  sha256: '583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299',
};

const WASM_FILES = [
  'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm',
  'node_modules/zxing-wasm/dist/reader/zxing_reader.wasm',
];

const checksum = (buffer) => createHash('sha256').update(buffer).digest('hex');

async function installModel() {
  const existing = await readFile(MODEL.target).catch(() => null);
  if (existing && checksum(existing) === MODEL.sha256) {
    console.log('Offline-Modell ist schon da.');
    return;
  }
  console.log('Lade Offline-Modell (89 MB) …');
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
