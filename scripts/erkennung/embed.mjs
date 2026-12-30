/**
 * Berechnet Bildvektoren für einen Fotodatensatz (Parquet) und legt sie neben die Datei.
 * Aufruf: node scripts/erkennung/embed.mjs <modell> <genauigkeit> <gerät> <datei.parquet> [höchstzahl]
 * Gerät: cpu oder dml0, dml1 … für die Grafikkarten unter Windows.
 */
import { writeFile } from 'node:fs/promises';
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
const BATCH = device === 'cpu' ? 8 : 32;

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
const model = await Loader.from_pretrained(config.id, { dtype, ...execution });
const buffer = await asyncBufferFromFile(file);
const metadata = await parquetMetadataAsync(buffer);
const total = Math.min(Number(metadata.num_rows), Number(limit));
const vectors = [];
const rows = [];
const started = Date.now();

/** Liest ganze Blöcke, sonst würde derselbe Block für jeden Stapel neu entpackt. */
async function* batches() {
  let start = 0;
  for (const group of metadata.row_groups) {
    const end = Math.min(total, start + Number(group.num_rows));
    if (start >= end) return;
    const entries = await parquetReadObjects({
      file: buffer,
      metadata,
      compressors,
      utf8: false,
      rowStart: start,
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
  vectors.push(Float32Array.from((output.image_embeds ?? output.pooler_output).data));
  rows.push(...labels);
  if ((vectors.length - 1) % 40 === 0) {
    const speed = (rows.length * 1000) / (Date.now() - started);
    console.log(`${rows.length}/${total}, ${speed.toFixed(0)} Bilder/s`);
  }
}
const out = join(dirname(file), `${basename(file, '.parquet')}.${modelName}-${dtype}`);
await writeFile(`${out}.bin`, Buffer.concat(vectors.map((v) => Buffer.from(v.buffer))));
await writeFile(
  `${out}.json`,
  JSON.stringify(rows, (_, v) => (typeof v === 'bigint' ? Number(v) : v)),
);
console.log(`fertig: ${rows.length}`);
