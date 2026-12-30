/**
 * Berechnet Bildvektoren für einen Fotodatensatz (Parquet) und legt sie neben die Datei.
 * Aufruf: node scripts/erkennung/embed.mjs <modell> <genauigkeit> <gerät> <datei.parquet> [höchstzahl]
 * Gerät: cpu oder dml0, dml1 … für die Grafikkarten unter Windows.
 */
import { existsSync, readFileSync } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import {
  AutoModel,
  CLIPVisionModelWithProjection,
  SiglipVisionModel,
  Tensor,
} from '@huggingface/transformers';
import { asyncBufferFromFile, parquetMetadataAsync, parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';
import sharp from 'sharp';
import { MODELS } from './models.mjs';

const [, , modelName, dtype, device, file, limit = Infinity] = process.argv;
const config = MODELS[modelName];
/** Grössere Stapel dauern der Grafikkarte zu lange, dann bricht Windows sie ab. */
const BATCH = device === 'cpu' ? 8 : 16;
/** So oft wird gesichert, damit ein Abbruch nicht alles kostet. */
const SAVE_EVERY = 60;

async function toPixels(bytes) {
  const { size, mean, std } = config;
  // Wie in der App: ganzes Bild auf ein Quadrat, Mitte ausgeschnitten.
  const { data } = await sharp(bytes)
    .rotate()
    .resize(size, size, { fit: 'cover', kernel: 'cubic' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });
  const pixels = size * size;
  const out = new Float32Array(3 * pixels);
  for (let i = 0; i < pixels; i += 1) {
    for (let c = 0; c < 3; c += 1) out[c * pixels + i] = (data[i * 3 + c] / 255 - mean[c]) / std[c];
  }
  return out;
}

const Loader =
  { clip: CLIPVisionModelWithProjection, siglip: SiglipVisionModel }[config.kind] ?? AutoModel;
const execution = device.startsWith('dml')
  ? {
      device: 'dml',
      session_options: { executionProviders: [{ name: 'dml', deviceId: Number(device.slice(3)) }] },
    }
  : { device: 'cpu' };
/** Das 4-Bit-Modell läuft auf der Grafikkarte mit entpackten Gewichten, siehe entpacken.mjs. */
const weights =
  dtype === 'q4' && execution.device === 'dml'
    ? { dtype: 'fp16', model_file_name: 'vision_model_q4-entpackt' }
    : { dtype };
const model = await Loader.from_pretrained(config.id, { ...weights, ...execution });
const buffer = await asyncBufferFromFile(file);
const metadata = await parquetMetadataAsync(buffer);
const total = Math.min(Number(metadata.num_rows), Number(limit));
const out = join(dirname(file), `${basename(file, '.parquet')}.${modelName}-${dtype}`);

const vectors = [];
const rows = [];
if (existsSync(`${out}.teil.json`)) {
  rows.push(...JSON.parse(readFileSync(`${out}.teil.json`, 'utf8')));
  vectors.push(readFileSync(`${out}.teil.bin`));
}
const resumed = rows.length;

async function save(name) {
  await writeFile(`${name}.bin`, Buffer.concat(vectors));
  await writeFile(
    `${name}.json`,
    JSON.stringify(rows, (_, value) => (typeof value === 'bigint' ? Number(value) : value)),
  );
}
const started = Date.now();

/** Liest ganze Blöcke, sonst würde derselbe Block für jeden Stapel neu entpackt. */
async function* batches() {
  let start = 0;
  for (const group of metadata.row_groups) {
    const end = Math.min(total, start + Number(group.num_rows));
    if (start >= end) return;
    if (end <= resumed) {
      start = end;
      continue;
    }
    const entries = await parquetReadObjects({
      file: buffer,
      metadata,
      compressors,
      utf8: false,
      rowStart: Math.max(start, resumed),
      rowEnd: end,
    });
    for (let i = 0; i < entries.length; i += BATCH) {
      const batch = entries.slice(i, i + BATCH);
      const pixels = await Promise.all(batch.map(({ image }) => toPixels(image.bytes)));
      yield { pixels, labels: batch.map(({ image, ...rest }) => (void image, rest)) };
    }
    start = end;
  }
}

/** Hält den nächsten Stapel bereit, während die Grafikkarte noch am letzten rechnet. */
const iterator = batches();
let next = iterator.next();
for (;;) {
  const { value, done } = await next;
  if (done) break;
  next = iterator.next();
  const { pixels, labels } = value;
  const data = new Float32Array(pixels.length * pixels[0].length);
  pixels.forEach((input, i) => data.set(input, i * input.length));
  const output = await model({
    pixel_values: new Tensor('float32', data, [pixels.length, 3, config.size, config.size]),
  });
  vectors.push(
    Buffer.from(Float32Array.from((output.image_embeds ?? output.pooler_output).data).buffer),
  );
  rows.push(...labels);
  if (vectors.length % SAVE_EVERY === 0) {
    await save(`${out}.teil`);
    const speed = ((rows.length - resumed) * 1000) / (Date.now() - started);
    console.log(`${rows.length}/${total}, ${speed.toFixed(0)} Bilder/s`);
  }
}
await save(out);
await Promise.all(['bin', 'json'].map((type) => rm(`${out}.teil.${type}`, { force: true })));
console.log(`fertig: ${rows.length}`);
